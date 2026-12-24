-- Row Level Security policies for every table in Section 7.3

-- ============================================================================
-- Enable RLS on every table
-- ============================================================================

alter table public.profiles enable row level security;
alter table public.pins enable row level security;
alter table public.tags enable row level security;
alter table public.pin_tags enable row level security;
alter table public.boards enable row level security;
alter table public.board_pins enable row level security;
alter table public.verification_requests enable row level security;

-- ============================================================================
-- 1. profiles
-- ============================================================================

create policy "profiles_select_public"
  on public.profiles
  for select
  to anon, authenticated
  using (true);

create policy "profiles_insert_own"
  on public.profiles
  for insert
  to authenticated
  with check ((select auth.uid()) = id);

create policy "profiles_update_own"
  on public.profiles
  for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- ============================================================================
-- 2. pins
-- ============================================================================

create policy "pins_select_public"
  on public.pins
  for select
  to anon, authenticated
  using (true);

create policy "pins_insert_own"
  on public.pins
  for insert
  to authenticated
  with check ((select auth.uid()) = owner_id);

create policy "pins_update_own"
  on public.pins
  for update
  to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

create policy "pins_delete_own_or_admin"
  on public.pins
  for delete
  to authenticated
  using ((select auth.uid()) = owner_id or public.is_admin());

-- ============================================================================
-- 3. tags
-- ============================================================================

create policy "tags_select_public"
  on public.tags
  for select
  to anon, authenticated
  using (true);

create policy "tags_insert_authenticated"
  on public.tags
  for insert
  to authenticated
  with check ((select auth.uid()) is not null);

-- ============================================================================
-- 4. pin_tags
-- ============================================================================

create policy "pin_tags_select_public"
  on public.pin_tags
  for select
  to anon, authenticated
  using (true);

create policy "pin_tags_insert_pin_owner"
  on public.pin_tags
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.pins p
      where p.id = pin_id
        and p.owner_id = (select auth.uid())
    )
  );

create policy "pin_tags_delete_pin_owner"
  on public.pin_tags
  for delete
  to authenticated
  using (
    exists (
      select 1
      from public.pins p
      where p.id = pin_id
        and p.owner_id = (select auth.uid())
    )
  );

-- ============================================================================
-- 5. boards (BRD-3: private boards visible only to owner)
-- ============================================================================

create policy "boards_select_public_or_owner"
  on public.boards
  for select
  to anon, authenticated
  using (not is_private or (select auth.uid()) = owner_id);

create policy "boards_insert_own"
  on public.boards
  for insert
  to authenticated
  with check ((select auth.uid()) = owner_id);

create policy "boards_update_own"
  on public.boards
  for update
  to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

create policy "boards_delete_own"
  on public.boards
  for delete
  to authenticated
  using ((select auth.uid()) = owner_id);

-- ============================================================================
-- 6. board_pins (inherits parent board visibility)
-- ============================================================================

create policy "board_pins_select_visible_board"
  on public.board_pins
  for select
  to anon, authenticated
  using (
    exists (
      select 1
      from public.boards b
      where b.id = board_id
        and (not b.is_private or b.owner_id = (select auth.uid()))
    )
  );

create policy "board_pins_insert_board_owner"
  on public.board_pins
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.boards b
      where b.id = board_id
        and b.owner_id = (select auth.uid())
    )
  );

create policy "board_pins_delete_board_owner"
  on public.board_pins
  for delete
  to authenticated
  using (
    exists (
      select 1
      from public.boards b
      where b.id = board_id
        and b.owner_id = (select auth.uid())
    )
  );

-- ============================================================================
-- 7. verification_requests (owner and admins only; one request per unverified pin)
-- ============================================================================

create policy "verification_requests_select_owner_or_admin"
  on public.verification_requests
  for select
  to authenticated
  using (
    public.is_admin()
    or exists (
      select 1
      from public.pins p
      where p.id = pin_id
        and p.owner_id = (select auth.uid())
    )
  );

create policy "verification_requests_insert_unverified_pin_owner"
  on public.verification_requests
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.pins p
      where p.id = pin_id
        and p.owner_id = (select auth.uid())
        and p.status = 'unverified'
    )
  );
