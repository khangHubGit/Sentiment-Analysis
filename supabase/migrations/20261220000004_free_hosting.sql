-- Free hosting (Render, 512 MB) cannot hold PhoBERT, and Hugging Face Docker Spaces
-- now need a paid plan. The 1 MB TF-IDF models serve; PhoBERT waits for a paid host.

alter table public.model_versions add column if not exists servable boolean not null default true;

update public.model_versions set ref_f1 = '{"neg":0.66,"neu":0.21,"pos":0.95}' where id = 'logreg-imb-v1';
update public.model_versions set ref_f1 = '{"neg":0.65,"neu":0.18,"pos":0.95}' where id = 'linearsvc-imb-v1';

update public.model_versions
   set status = 'archived', servable = false,
       notes = 'Best model (90.8%, macro-F1 0.66) but needs about 1.5 GB of memory, more than any free host gives. Set servable = true and promote it once it runs on a paid host.'
 where id = 'phobert-imb-v1';
update public.model_versions
   set status = 'production', promoted_at = now(),
       notes = 'Serves on the free plan: 1 MB, fast on a small CPU. 1.3 points below PhoBERT on accuracy, weaker on neutral (F1 0.21).'
 where id = 'logreg-imb-v1';
update public.model_versions
   set status = 'shadow',
       notes = 'Runs in shadow to show how often two cheap models agree. Probabilities are a softmax over SVM margins, so confidence is less calibrated.'
 where id = 'linearsvc-imb-v1';
update public.model_versions set servable = false where id = 'phobert-bal-v1';

insert into public.audit_log (actor_id, action, target, details)
values (null, 'model.production', 'logreg-imb-v1', '{"from":"shadow","reason":"free hosting"}');

create or replace function public.set_model_status(p_model text, p_status text)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  old_status text;
  can_serve boolean;
begin
  if not public.is_admin() then
    raise exception 'admin only';
  end if;
  if p_status not in ('production', 'shadow', 'staging', 'archived') then
    raise exception 'unknown status %', p_status;
  end if;
  select status, servable into old_status, can_serve from model_versions where id = p_model for update;
  if old_status is null then
    raise exception 'unknown model %', p_model;
  end if;
  if p_status in ('production', 'shadow') and not can_serve then
    raise exception 'this model is not deployed on the model server';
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
