-- One Stripe customer per user. Only the service role may write entitlements.
create unique index if not exists user_entitlements_customer
  on public.user_entitlements (provider_customer_id) where provider_customer_id is not null;
create unique index if not exists user_entitlements_subscription
  on public.user_entitlements (provider_subscription_id) where provider_subscription_id is not null;

-- A non-null limit marks a new generation, never a cache hit or a pre-launch job.
-- Keep usage on the job so removing a library card cannot reset the counter.

create or replace function public.check_story_limit()
returns trigger language plpgsql set search_path = '' as $$
declare
  month_start timestamptz := date_trunc('month', now() at time zone 'UTC') at time zone 'UTC';
begin
  perform pg_advisory_xact_lock(hashtextextended(new.user_id::text, 0));
  if (select count(*) from public.jobs
      where user_id = new.user_id and created_at >= month_start
        and pipeline_state->>'storyLimit' is not null and status <> 'failed') >= (new.pipeline_state->>'storyLimit')::integer then
    raise exception 'Monthly story limit reached' using errcode = 'RP402';
  end if;
  return new;
end;
$$;

drop trigger if exists check_story_limit on public.jobs;
create trigger check_story_limit before insert on public.jobs
  for each row when (new.pipeline_state->>'storyLimit' is not null) execute function public.check_story_limit();
