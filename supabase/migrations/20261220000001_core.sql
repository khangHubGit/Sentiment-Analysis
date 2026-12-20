-- Sentiment Analysis Platform: core schema
-- Users, roles, model registry, analyses, prediction log, feedback, API keys,
-- request log and admin audit trail. Everything a small ML SaaS needs to
-- serve a model, watch it, and improve it.

create extension if not exists pgcrypto;

-- ─── Profiles & roles ────────────────────────────────────────────────────────
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  email       text not null,
  full_name   text,
  company     text,
  role        text not null default 'user' check (role in ('user', 'admin')),
  status      text not null default 'active' check (status in ('active', 'suspended')),
  daily_quota integer not null default 2000 check (daily_quota >= 0),
  created_at  timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and status = 'active'
  );
$$;

-- New sign-ups get a profile. The very first account becomes the admin,
-- so the owner never has to touch SQL to bootstrap the console.
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, company, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    coalesce(new.raw_user_meta_data ->> 'company', ''),
    case when exists (select 1 from public.profiles) then 'user' else 'admin' end
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Users may edit their own name/company, never their role, status or quota.
create or replace function public.guard_profile_update()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    if new.role is distinct from old.role
       or new.status is distinct from old.status
       or new.daily_quota is distinct from old.daily_quota
       or new.email is distinct from old.email then
      raise exception 'Only an admin can change role, status, quota or email';
    end if;
  end if;
  return new;
end;
$$;

create trigger guard_profile_update
  before update on public.profiles
  for each row execute function public.guard_profile_update();

-- ─── Model registry ──────────────────────────────────────────────────────────
-- One row per servable model version. Exactly one is 'production'; at most one
-- is 'shadow' (runs silently beside production so we can compare before a swap).
create table public.model_versions (
  id              text primary key,             -- e.g. 'phobert-imb-v1'
  display_name    text not null,
  family          text not null check (family in ('transformer', 'classical')),
  training_data   text not null,
  status          text not null default 'staging'
                    check (status in ('production', 'shadow', 'staging', 'archived')),
  ref_accuracy    numeric(5, 4),
  ref_macro_f1    numeric(5, 4),
  ref_f1          jsonb,                        -- {"neg":..,"neu":..,"pos":..}
  ref_label_dist  jsonb not null,               -- training label mix, the drift baseline
  size_mb         numeric(8, 1),
  notes           text,
  created_at      timestamptz not null default now(),
  promoted_at     timestamptz
);

create unique index one_production_model on public.model_versions (status) where status = 'production';
create unique index one_shadow_model     on public.model_versions (status) where status = 'shadow';

-- ─── Analyses (a single check, a CSV batch, or an API call) ─────────────────
create table public.analyses (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references public.profiles (id) on delete cascade,
  kind             text not null check (kind in ('single', 'batch', 'api')),
  name             text not null,
  source_filename  text,
  status           text not null default 'processing' check (status in ('processing', 'done', 'failed')),
  total_expected   integer not null default 0,
  total            integer not null default 0,
  n_neg            integer not null default 0,
  n_neu            integer not null default 0,
  n_pos            integer not null default 0,
  model_version    text references public.model_versions (id),
  created_at       timestamptz not null default now(),
  finished_at      timestamptz
);
create index analyses_user_created on public.analyses (user_id, created_at desc);

-- ─── Prediction log: every served prediction, the raw material of monitoring ─
create table public.predictions (
  id             bigint generated always as identity primary key,
  analysis_id    uuid references public.analyses (id) on delete cascade,
  user_id        uuid references public.profiles (id) on delete set null,
  row_index      integer,
  text           text not null,
  rating         smallint check (rating between 1 and 5),   -- star rating if the CSV had one
  label          text not null check (label in ('neg', 'neu', 'pos')),
  p_neg          real not null,
  p_neu          real not null,
  p_pos          real not null,
  confidence     real not null,
  model_version  text not null references public.model_versions (id),
  is_shadow      boolean not null default false,
  shadow_of      bigint references public.predictions (id) on delete cascade,
  latency_ms     real,
  text_len       integer generated always as (char_length(text)) stored,
  created_at     timestamptz not null default now()
);
create index predictions_analysis on public.predictions (analysis_id, row_index) where not is_shadow;
create index predictions_created  on public.predictions (created_at desc);
create index predictions_model_created on public.predictions (model_version, created_at desc);

-- ─── Feedback: users flag wrong predictions; admins review them ─────────────
create table public.feedback (
  id              bigint generated always as identity primary key,
  prediction_id   bigint not null references public.predictions (id) on delete cascade,
  user_id         uuid not null references public.profiles (id) on delete cascade,
  predicted_label text not null check (predicted_label in ('neg', 'neu', 'pos')),
  correct_label   text not null check (correct_label in ('neg', 'neu', 'pos')),
  comment         text,
  status          text not null default 'open' check (status in ('open', 'accepted', 'rejected')),
  reviewed_by     uuid references public.profiles (id),
  reviewed_at     timestamptz,
  created_at      timestamptz not null default now(),
  unique (prediction_id, user_id)
);
create index feedback_status on public.feedback (status, created_at desc);

-- ─── API keys (hash only; the plain key is shown once) ──────────────────────
create table public.api_keys (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles (id) on delete cascade,
  name          text not null,
  prefix        text not null,
  key_hash      text not null unique,
  last_used_at  timestamptz,
  revoked_at    timestamptz,
  created_at    timestamptz not null default now()
);

-- ─── Request log: latency, errors and volume per call ───────────────────────
create table public.request_logs (
  id             bigint generated always as identity primary key,
  user_id        uuid references public.profiles (id) on delete set null,
  endpoint       text not null,
  channel        text not null default 'web' check (channel in ('web', 'api')),
  status_code    integer not null,
  n_items        integer not null default 0,
  latency_ms     real not null,
  model_latency_ms real,
  model_version  text,
  error          text,
  created_at     timestamptz not null default now()
);
create index request_logs_created on public.request_logs (created_at desc);

-- ─── Admin audit trail ───────────────────────────────────────────────────────
create table public.audit_log (
  id          bigint generated always as identity primary key,
  actor_id    uuid references public.profiles (id) on delete set null,
  action      text not null,
  target      text,
  details     jsonb,
  created_at  timestamptz not null default now()
);

-- ─── Row level security ──────────────────────────────────────────────────────
alter table public.profiles       enable row level security;
alter table public.model_versions enable row level security;
alter table public.analyses       enable row level security;
alter table public.predictions    enable row level security;
alter table public.feedback       enable row level security;
alter table public.api_keys       enable row level security;
alter table public.request_logs   enable row level security;
alter table public.audit_log      enable row level security;

create policy "own profile or admin" on public.profiles
  for select using (id = auth.uid() or public.is_admin());
create policy "update own profile or admin" on public.profiles
  for update using (id = auth.uid() or public.is_admin());

create policy "models readable by signed-in users" on public.model_versions
  for select using (auth.uid() is not null);

create policy "own analyses or admin" on public.analyses
  for select using (user_id = auth.uid() or public.is_admin());
create policy "delete own analyses" on public.analyses
  for delete using (user_id = auth.uid());

create policy "own predictions or admin" on public.predictions
  for select using (user_id = auth.uid() or public.is_admin());

create policy "own feedback or admin" on public.feedback
  for select using (user_id = auth.uid() or public.is_admin());

create policy "own keys" on public.api_keys
  for select using (user_id = auth.uid());

create policy "admin reads request logs" on public.request_logs
  for select using (public.is_admin());

create policy "admin reads audit log" on public.audit_log
  for select using (public.is_admin());

-- Writes to predictions, analyses, feedback, keys and logs go through the
-- server (service role), which checks the session, quota and inputs first.
