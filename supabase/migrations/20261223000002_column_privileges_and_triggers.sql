-- Column-level privileges, defense-in-depth triggers, and admin review RPC
-- Prevents users from setting profiles.role, pins.status, pins.image_path (on update),
-- or verification_requests review fields on insert or update.

-- ============================================================================
-- 1. Role & Privilege Helpers
-- ============================================================================

create or replace function public.is_trusted_server_role()
returns boolean
language sql
stable
set search_path = ''
as $$
  select current_user in ('service_role', 'postgres', 'supabase_admin');
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated, service_role;

-- ============================================================================
-- 2. Explicit Table & Column Privileges (Defense Layer 1)
-- ============================================================================

-- profiles: users cannot pass `role` on insert or update, nor `id` on update
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to anon, authenticated;
grant insert (id, username, display_name, avatar_url, bio, human_only)
  on public.profiles to authenticated;
grant update (username, display_name, avatar_url, bio, human_only)
  on public.profiles to authenticated;

-- pins: users cannot pass `status` or `search_vector` on insert/update,
-- and cannot change `image_path`, `owner_id`, or `declaration` on update (HOM-9, HOM-10)
revoke all on public.pins from anon, authenticated;
grant select on public.pins to anon, authenticated;
grant insert (
  owner_id,
  image_path,
  width,
  height,
  title,
  description,
  source_url,
  declaration
) on public.pins to authenticated;
grant update (title, description, source_url)
  on public.pins to authenticated;
grant delete on public.pins to authenticated;

-- tags: public read, authenticated insert normalized tag names only
revoke all on public.tags from anon, authenticated;
grant select on public.tags to anon, authenticated;
grant insert (name) on public.tags to authenticated;

-- pin_tags: public read, authenticated insert/delete (RLS scopes to pin owner)
revoke all on public.pin_tags from anon, authenticated;
grant select on public.pin_tags to anon, authenticated;
grant insert (pin_id, tag_id), delete on public.pin_tags to authenticated;

-- boards: public/owner read via RLS, authenticated write own boards
revoke all on public.boards from anon, authenticated;
grant select on public.boards to anon, authenticated;
grant insert (owner_id, name, slug, is_private)
  on public.boards to authenticated;
grant update (name, slug, is_private)
  on public.boards to authenticated;
grant delete on public.boards to authenticated;

-- board_pins: read via parent board RLS, authenticated insert/delete own board
revoke all on public.board_pins from anon, authenticated;
grant select on public.board_pins to anon, authenticated;
grant insert (board_id, pin_id), delete on public.board_pins to authenticated;

-- verification_requests: anon has zero access; authenticated can only read (RLS)
-- and insert (pin_id, proof_path, note) — never state, reviewer_id, reason, or updates
revoke all on public.verification_requests from anon, authenticated;
grant select on public.verification_requests to authenticated;
grant insert (pin_id, proof_path, note)
  on public.verification_requests to authenticated;

-- Ensure trusted server role retains full table privileges
grant all on
  public.profiles,
  public.pins,
  public.tags,
  public.pin_tags,
  public.boards,
  public.board_pins,
  public.verification_requests
to service_role;

-- ============================================================================
-- 3. Defense-in-Depth Triggers (Defense Layer 2)
-- ============================================================================

create or replace function public.enforce_profile_protected_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if public.is_trusted_server_role() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.role is distinct from 'member' then
      raise exception 'Users cannot set profile role'
        using errcode = '42501';
    end if;
    return new;
  end if;

  if tg_op = 'UPDATE' then
    if new.role is distinct from old.role then
      raise exception 'Users cannot modify profile role'
        using errcode = '42501';
    end if;
    if new.id is distinct from old.id then
      raise exception 'Users cannot modify profile id'
        using errcode = '42501';
    end if;
    return new;
  end if;

  return new;
end;
$$;

create trigger profiles_enforce_protected_columns
  before insert or update on public.profiles
  for each row
  execute function public.enforce_profile_protected_columns();

create or replace function public.enforce_pin_protected_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if public.is_trusted_server_role() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.status is distinct from 'unverified' then
      raise exception 'Users cannot set pin status directly'
        using errcode = '42501';
    end if;

    -- HOM-6 & HOM-8: declared AI becomes 'ai'; all other user inserts stay 'unverified'
    if new.declaration = 'ai' then
      new.status := 'ai';
    else
      new.status := 'unverified';
    end if;

    return new;
  end if;

  if tg_op = 'UPDATE' then
    if new.status is distinct from old.status then
      raise exception 'Users cannot modify pin status'
        using errcode = '42501';
    end if;
    if new.image_path is distinct from old.image_path then
      raise exception 'Replacing a pin image is not allowed'
        using errcode = '42501';
    end if;
    if new.owner_id is distinct from old.owner_id then
      raise exception 'Users cannot transfer pin ownership'
        using errcode = '42501';
    end if;
    if new.declaration is distinct from old.declaration then
      raise exception 'Users cannot modify pin declaration'
        using errcode = '42501';
    end if;
    return new;
  end if;

  return new;
end;
$$;

create trigger pins_enforce_protected_columns
  before insert or update on public.pins
  for each row
  execute function public.enforce_pin_protected_columns();

create or replace function public.enforce_verification_request_protected_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if public.is_trusted_server_role() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.state is distinct from 'pending'
      or new.reviewer_id is not null
      or new.reason is not null
      or new.reviewed_at is not null
    then
      raise exception 'Users cannot set verification review fields'
        using errcode = '42501';
    end if;
    return new;
  end if;

  if tg_op = 'UPDATE' then
    raise exception 'Users cannot modify verification requests directly'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

create trigger verification_requests_enforce_protected_columns
  before insert or update on public.verification_requests
  for each row
  execute function public.enforce_verification_request_protected_columns();

-- ============================================================================
-- 4. Admin Verification Review RPC (HOM-9 & Section 5.3)
-- ============================================================================

create or replace function public.review_verification_request(
  p_request_id uuid,
  p_decision text,
  p_reason text default null
)
returns public.verification_requests
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_request public.verification_requests;
begin
  if coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role'
    and not public.is_admin()
  then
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
    reviewer_id = auth.uid(),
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

revoke all on function public.review_verification_request(uuid, text, text) from public, anon;
grant execute on function public.review_verification_request(uuid, text, text)
  to authenticated, service_role;
