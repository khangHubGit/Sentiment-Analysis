-- Monitoring: one call returns everything the admin dashboard draws.
-- Runs as the caller (security invoker), so RLS keeps it admin-only in practice:
-- a normal user would only ever see their own rows.

create or replace function public.label_from_rating(r smallint)
returns text language sql immutable as $$
  select case when r is null then null when r <= 2 then 'neg' when r = 3 then 'neu' else 'pos' end;
$$;

create or replace function public.monitoring_snapshot(p_hours integer default 168)
returns jsonb
language plpgsql stable
set search_path = public
as $$
declare
  since       timestamptz := now() - make_interval(hours => greatest(p_hours, 1));
  bucket      text := case when p_hours <= 48 then 'hour' else 'day' end;
  prod_model  text;
  shadow_model text;
  ref_dist    jsonb;
  result      jsonb;
begin
  if not public.is_admin() then
    raise exception 'admin only';
  end if;

  select id, ref_label_dist into prod_model, ref_dist
  from model_versions where status = 'production';
  select id into shadow_model from model_versions where status = 'shadow';

  with
  req as (select * from request_logs where created_at >= since),
  pred as (select * from predictions where created_at >= since and not is_shadow),
  live_dist as (
    select label, count(*)::numeric as n from pred where model_version = prod_model group by label
  ),
  dist as (
    select l.label,
           coalesce((select n from live_dist d where d.label = l.label), 0) as n,
           coalesce((ref_dist ->> l.label)::numeric, 0) as ref_share
    from (values ('neg'), ('neu'), ('pos')) as l(label)
  ),
  dist_share as (
    select label, n, ref_share,
           case when sum(n) over () > 0 then n / sum(n) over () else 0 end as live_share
    from dist
  ),
  rated as (
    select label, public.label_from_rating(rating) as rating_label from pred where rating is not null
  ),
  shadow_pairs as (
    select p.label as prod_label, s.label as shadow_label
    from predictions s join predictions p on p.id = s.shadow_of
    where s.is_shadow and s.created_at >= since and s.model_version = shadow_model
  ),
  fb as (select * from feedback where created_at >= since)
  select jsonb_build_object(
    'window_hours', p_hours,
    'bucket', bucket,
    'production_model', prod_model,
    'shadow_model', shadow_model,
    'kpis', jsonb_build_object(
      'requests',        (select count(*) from req),
      'errors',          (select count(*) from req where status_code >= 500),
      'client_errors',   (select count(*) from req where status_code between 400 and 499),
      'items',           (select count(*) from pred),
      'active_users',    (select count(distinct user_id) from pred),
      'p50_latency_ms',  (select round(percentile_cont(0.5)  within group (order by latency_ms)::numeric, 1) from req where status_code < 400),
      'p95_latency_ms',  (select round(percentile_cont(0.95) within group (order by latency_ms)::numeric, 1) from req where status_code < 400),
      'p95_model_ms_per_item', (select round(percentile_cont(0.95) within group (order by latency_ms)::numeric, 2) from pred where latency_ms is not null),
      'avg_confidence',  (select round(avg(confidence)::numeric, 4) from pred),
      'low_conf_share',  (select round(avg(case when confidence < 0.6 then 1 else 0 end)::numeric, 4) from pred),
      'feedback_total',  (select count(*) from fb),
      'feedback_open',   (select count(*) from feedback where status = 'open'),
      'feedback_accepted', (select count(*) from fb where status = 'accepted'),
      'reported_error_rate', (select case when count(*) > 0 then round((select count(*) from fb where status <> 'rejected')::numeric / count(*), 4) end from pred),
      'rated_items',     (select count(*) from rated),
      'rating_agreement',(select round(avg(case when label = rating_label then 1 else 0 end)::numeric, 4) from rated),
      'shadow_pairs',    (select count(*) from shadow_pairs),
      'shadow_agreement',(select round(avg(case when prod_label = shadow_label then 1 else 0 end)::numeric, 4) from shadow_pairs)
    ),
    'label_drift', jsonb_build_object(
      'classes', (select jsonb_agg(jsonb_build_object(
                    'label', label, 'count', n,
                    'live_share', round(live_share, 4), 'ref_share', round(ref_share, 4))
                  order by label) from dist_share),
      -- Population Stability Index against the training label mix.
      -- < 0.1 stable · 0.1–0.25 watch · > 0.25 investigate.
      'psi', (select case when sum(n) > 0 then round(sum(
                (greatest(live_share, 0.0001) - greatest(ref_share, 0.0001))
                * ln(greatest(live_share, 0.0001) / greatest(ref_share, 0.0001))), 4) end
              from dist_share)
    ),
    'rating_matrix', (
      select coalesce(jsonb_agg(jsonb_build_object('rating_label', rating_label, 'label', label, 'n', n)), '[]'::jsonb)
      from (select rating_label, label, count(*) as n from rated group by 1, 2) m
    ),
    'confidence_hist', (
      select coalesce(jsonb_agg(jsonb_build_object('bin', b, 'n', n) order by b), '[]'::jsonb)
      from (select least(floor(confidence * 10)::int, 9) as b, count(*) as n from pred group by 1) h
    ),
    'timeseries', (
      select coalesce(jsonb_agg(row_to_json(t) order by t.ts), '[]'::jsonb)
      from (
        select g.ts,
          (select count(*) from req r where date_trunc(bucket, r.created_at) = g.ts) as requests,
          (select count(*) from req r where date_trunc(bucket, r.created_at) = g.ts and r.status_code >= 500) as errors,
          (select round(percentile_cont(0.95) within group (order by r.latency_ms)::numeric, 1)
             from req r where date_trunc(bucket, r.created_at) = g.ts and r.status_code < 400) as p95_latency_ms,
          (select count(*) from pred p where date_trunc(bucket, p.created_at) = g.ts) as items,
          (select count(*) from pred p where date_trunc(bucket, p.created_at) = g.ts and p.label = 'neg') as neg,
          (select count(*) from pred p where date_trunc(bucket, p.created_at) = g.ts and p.label = 'neu') as neu,
          (select count(*) from pred p where date_trunc(bucket, p.created_at) = g.ts and p.label = 'pos') as pos,
          (select round(avg(p.confidence)::numeric, 4) from pred p where date_trunc(bucket, p.created_at) = g.ts) as avg_confidence
        from generate_series(date_trunc(bucket, since), date_trunc(bucket, now()), ('1 ' || bucket)::interval) as g(ts)
      ) t
    ),
    'recent_errors', (
      select coalesce(jsonb_agg(row_to_json(e) order by e.created_at desc), '[]'::jsonb)
      from (select created_at, endpoint, status_code, error from req
            where status_code >= 500 order by created_at desc limit 10) e
    )
  ) into result;

  return result;
end;
$$;

-- What a signed-in user has used today, for the quota meter.
create or replace function public.my_usage_today()
returns jsonb
language sql stable
set search_path = public
as $$
  select jsonb_build_object(
    'used', (select count(*) from predictions
             where user_id = auth.uid() and not is_shadow
               and created_at >= date_trunc('day', now())),
    'quota', (select daily_quota from profiles where id = auth.uid())
  );
$$;
