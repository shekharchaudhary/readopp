-- Provision one verified Google account separately. No row means no access.
create schema if not exists readopp_private;
revoke all on schema readopp_private from public, anon, authenticated;
create table readopp_private.owner (
  singleton boolean primary key default true check (singleton),
  user_id uuid not null unique references auth.users(id)
);
revoke all on readopp_private.owner from public, anon, authenticated;

create function public.is_readopp_owner() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from readopp_private.owner
    where user_id = auth.uid()
      and auth.jwt()->'app_metadata'->>'provider' = 'google'
      and (auth.jwt()->'amr' @> '[{"method":"oauth"}]'::jsonb
           or auth.jwt()->'amr' @> '["oauth"]'::jsonb)
  );
$$;
revoke all on function public.is_readopp_owner() from public;
grant execute on function public.is_readopp_owner() to anon, authenticated;

-- Keep all per-row ownership checks and require workspace access in addition.
drop policy if exists explainers_public_select on public.explainers;
create policy explainers_owner_select on public.explainers for select
  to authenticated using ((select auth.uid()) = user_id);

do $$
declare
  relation text;
begin
  foreach relation in array array['explainers', 'jobs', 'job_events', 'panel_scenes',
                                   'brand_kits', 'user_entitlements', 'product_events']
  loop
    execute format('create policy workspace_access on public.%I as restrictive
      for all to public using ((select public.is_readopp_owner()))
      with check ((select public.is_readopp_owner()))', relation);
  end loop;
end $$;
