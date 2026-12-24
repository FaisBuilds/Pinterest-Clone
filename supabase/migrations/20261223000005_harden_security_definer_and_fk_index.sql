-- Harden SECURITY DEFINER functions (move internal helpers to non-exposed `private` schema,
-- revoke anon/authenticated execute privileges) and add covering index on verification_requests.reviewer_id

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to authenticated, service_role;

-- 1. Move internal is_admin() helper into non-exposed `private` schema
create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and role = 'admin'
  );
$$;

revoke all on function private.is_admin() from public, anon, authenticated;
grant execute on function private.is_admin() to authenticated, service_role;

-- Update RLS policies and storage policies to reference private.is_admin()
drop policy if exists "pins_delete_own_or_admin" on public.pins;
create policy "pins_delete_own_or_admin"
  on public.pins
  for delete
  to authenticated
  using ((select auth.uid()) = owner_id or private.is_admin());

drop policy if exists "verification_requests_select_owner_or_admin" on public.verification_requests;
create policy "verification_requests_select_owner_or_admin"
  on public.verification_requests
  for select
  to authenticated
  using (
    private.is_admin()
    or exists (
      select 1
      from public.pins p
      where p.id = pin_id
        and p.owner_id = (select auth.uid())
    )
  );

drop policy if exists "proofs_select_owner_or_admin" on storage.objects;
create policy "proofs_select_owner_or_admin"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'proofs'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or private.is_admin()
    )
  );

drop policy if exists "proofs_delete_owner_or_admin" on storage.objects;
create policy "proofs_delete_owner_or_admin"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'proofs'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or private.is_admin()
    )
  );

drop function if exists public.is_admin();

-- 2. Move SECURITY DEFINER trigger function into non-exposed `private` schema
create or replace function private.pin_tags_refresh_pin_search_vector()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pin_id uuid;
begin
  v_pin_id := coalesce(new.pin_id, old.pin_id);

  update public.pins
  set search_vector = public.compute_pin_search_vector(id, title, description)
  where id = v_pin_id;

  return null;
end;
$$;

revoke all on function private.pin_tags_refresh_pin_search_vector()
  from public, anon, authenticated;

drop trigger if exists pin_tags_after_write_search_vector on public.pin_tags;
create trigger pin_tags_after_write_search_vector
  after insert or delete on public.pin_tags
  for each row
  execute function private.pin_tags_refresh_pin_search_vector();

drop function if exists public.pin_tags_refresh_pin_search_vector();

-- 3. Restrict review_verification_request RPC to trusted service_role (Server Actions)
--    and verify p_reviewer_id belongs to an admin profile
drop function if exists public.review_verification_request(uuid, text, text);

create or replace function public.review_verification_request(
  p_request_id uuid,
  p_decision text,
  p_reviewer_id uuid,
  p_reason text default null
)
returns public.verification_requests
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_request public.verification_requests;
  v_is_reviewer_admin boolean;
begin
  select exists (
    select 1
    from public.profiles
    where id = p_reviewer_id
      and role = 'admin'
  )
  into v_is_reviewer_admin;

  if not v_is_reviewer_admin then
    raise exception 'Only admins can review verification requests'
      using errcode = '42501';
  end if;

  if p_decision not in ('approved', 'rejected') then
    raise exception 'Decision must be approved or rejected'
      using errcode = '22023';
  end if;

  if p_decision = 'rejected' and (p_reason is null or char_length(trim(p_reason)) = 0) then
    raise exception 'A reason is required when rejecting a verification request'
      using errcode = '22023';
  end if;

  select *
  into v_request
  from public.verification_requests
  where id = p_request_id
  for update;

  if not found then
    raise exception 'Verification request not found'
      using errcode = 'P0002';
  end if;

  if v_request.state <> 'pending' then
    raise exception 'Verification request has already been reviewed'
      using errcode = '22023';
  end if;

  update public.verification_requests
  set
    state = p_decision,
    reviewer_id = p_reviewer_id,
    reason = case when p_decision = 'rejected' then trim(p_reason) else null end,
    reviewed_at = now()
  where id = p_request_id
  returning * into v_request;

  if p_decision = 'approved' then
    update public.pins
    set status = 'human_verified'
    where id = v_request.pin_id;
  end if;

  return v_request;
end;
$$;

revoke all on function public.review_verification_request(uuid, text, uuid, text)
  from public, anon, authenticated;
grant execute on function public.review_verification_request(uuid, text, uuid, text)
  to service_role;

-- 4. Add covering index for verification_requests.reviewer_id foreign key
create index verification_requests_reviewer_id_idx
  on public.verification_requests (reviewer_id)
  where reviewer_id is not null;
