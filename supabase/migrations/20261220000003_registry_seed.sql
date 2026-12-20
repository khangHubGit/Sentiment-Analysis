-- Service-wide settings and the four thesis model versions.

create table public.app_settings (
  key        text primary key,
  value      jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.app_settings enable row level security;
create policy "settings readable by signed-in users" on public.app_settings
  for select using (auth.uid() is not null);

insert into public.app_settings (key, value) values
  ('global_daily_cap', '20000'::jsonb),        -- reviews per day across all users (free-tier guard)
  ('default_daily_quota', '2000'::jsonb),
  ('low_confidence_threshold', '0.6'::jsonb);

-- Reference numbers come from the thesis test sets (y_test / y_pred saved by the notebooks).
-- Training label mix of the original cleaned data: 143,040 reviews.
insert into public.model_versions
  (id, display_name, family, training_data, status, ref_accuracy, ref_macro_f1, ref_f1, ref_label_dist, size_mb, notes, promoted_at)
values
  ('phobert-imb-v1', 'PhoBERT', 'transformer', 'Original Tiki reviews (imbalanced)', 'production',
   0.9083, 0.6639, '{"neg":0.7228,"neu":0.3075,"pos":0.9614}',
   '{"neg":0.0935,"neu":0.0566,"pos":0.8499}', 515.0,
   'Fine-tuned vinai/phobert-base. Strong on positive and negative, weak on neutral (F1 0.31).', now()),
  ('logreg-imb-v1', 'TF-IDF + Logistic Regression', 'classical', 'Original Tiki reviews (imbalanced)', 'shadow',
   0.8945, 0.6072, null,
   '{"neg":0.0935,"neu":0.0566,"pos":0.8499}', 1.0,
   'Fast baseline. Runs in shadow to show how often a 1 MB model agrees with PhoBERT.', null),
  ('linearsvc-imb-v1', 'TF-IDF + LinearSVC', 'classical', 'Original Tiki reviews (imbalanced)', 'staging',
   0.8951, 0.5967, null,
   '{"neg":0.0935,"neu":0.0566,"pos":0.8499}', 1.0,
   'Fast baseline. Probabilities are a softmax over SVM margins, so confidence is less calibrated.', null),
  ('phobert-bal-v1', 'PhoBERT (balanced data)', 'transformer', 'Augmented balanced data', 'archived',
   0.9172, 0.9170, '{"neg":0.9277,"neu":0.8983,"pos":0.9249}',
   '{"neg":0.3333,"neu":0.3333,"pos":0.3334}', 515.0,
   'Do not promote: data was augmented before the train/test split, so the 91.7% test score is inflated by leakage.', null);

-- Promotion keeps the one-production rule inside a single transaction and writes the audit log.
create or replace function public.set_model_status(p_model text, p_status text)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  old_status text;
begin
  if not public.is_admin() then
    raise exception 'admin only';
  end if;
  if p_status not in ('production', 'shadow', 'staging', 'archived') then
    raise exception 'unknown status %', p_status;
  end if;
  select status into old_status from model_versions where id = p_model for update;
  if old_status is null then
    raise exception 'unknown model %', p_model;
  end if;
  if old_status = 'production' and p_status <> 'production' then
    raise exception 'promote another version first: there must always be a production model';
  end if;

  if p_status = 'production' then
    update model_versions set status = 'archived' where status = 'production' and id <> p_model;
  elsif p_status = 'shadow' then
    update model_versions set status = 'staging' where status = 'shadow' and id <> p_model;
  end if;

  update model_versions
     set status = p_status,
         promoted_at = case when p_status = 'production' then now() else promoted_at end
   where id = p_model;

  insert into audit_log (actor_id, action, target, details)
  values (auth.uid(), 'model.' || p_status, p_model, jsonb_build_object('from', old_status));
end;
$$;

-- Admin user management in one audited call.
create or replace function public.admin_update_user(p_user uuid, p_role text, p_status text, p_quota integer)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  before jsonb;
begin
  if not public.is_admin() then
    raise exception 'admin only';
  end if;
  if p_user = auth.uid() and (p_role <> 'admin' or p_status <> 'active') then
    raise exception 'you cannot demote or suspend yourself';
  end if;
  select jsonb_build_object('role', role, 'status', status, 'daily_quota', daily_quota)
    into before from profiles where id = p_user;
  update profiles set role = p_role, status = p_status, daily_quota = p_quota where id = p_user;
  insert into audit_log (actor_id, action, target, details)
  values (auth.uid(), 'user.update', p_user::text,
          jsonb_build_object('before', before,
                             'after', jsonb_build_object('role', p_role, 'status', p_status, 'daily_quota', p_quota)));
end;
$$;

-- Admin decision on a feedback flag.
create or replace function public.review_feedback(p_id bigint, p_status text)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'admin only';
  end if;
  if p_status not in ('accepted', 'rejected', 'open') then
    raise exception 'unknown status %', p_status;
  end if;
  update feedback set status = p_status, reviewed_by = auth.uid(), reviewed_at = now() where id = p_id;
  insert into audit_log (actor_id, action, target, details)
  values (auth.uid(), 'feedback.' || p_status, p_id::text, null);
end;
$$;

-- BR-14: keep the free database under 500 MB.
create extension if not exists pg_cron;
select cron.schedule('purge-old-predictions', '15 3 * * *',
  $$delete from public.predictions where created_at < now() - interval '180 days'$$);

-- Counts are added per chunk by the server (service role) as predictions are saved.
create or replace function public.add_to_analysis(p_id uuid, p_neg int, p_neu int, p_pos int, p_model text)
returns void
language sql security definer set search_path = public
as $$
  update analyses
     set n_neg = n_neg + p_neg, n_neu = n_neu + p_neu, n_pos = n_pos + p_pos,
         total = total + p_neg + p_neu + p_pos, model_version = p_model
   where id = p_id;
$$;
revoke execute on function public.add_to_analysis(uuid, int, int, int, text) from public, anon, authenticated;
