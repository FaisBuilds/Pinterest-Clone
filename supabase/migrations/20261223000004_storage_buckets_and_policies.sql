-- Storage buckets and Storage RLS policies
-- Section 7.2 (signed-URL private upload staging -> public re-encoded pins)
-- Section 5.3 & Section 8 (private proofs visible only to owner and admins)

-- ============================================================================
-- 1. Buckets
-- ============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  (
    'pins-public',
    'pins-public',
    true,
    10485760,
    array['image/jpeg', 'image/png', 'image/webp']
  ),
  (
    'pin-uploads',
    'pin-uploads',
    false,
    10485760,
    array['image/jpeg', 'image/png', 'image/webp']
  ),
  (
    'proofs',
    'proofs',
    false,
    10485760,
    array['image/jpeg', 'image/png', 'image/webp']
  ),
  (
    'avatars',
    'avatars',
    true,
    2097152,
    array['image/jpeg', 'image/png', 'image/webp']
  )
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- ============================================================================
-- 2. pins-public policies (public read; writes restricted to service_role)
-- ============================================================================

create policy "pins_public_select_all"
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'pins-public');

-- ============================================================================
-- 3. pin-uploads policies (private staging: owner-only under <user_id>/*)
-- ============================================================================

create policy "pin_uploads_select_own"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'pin-uploads'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "pin_uploads_insert_own"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'pin-uploads'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "pin_uploads_delete_own"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'pin-uploads'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- ============================================================================
-- 4. proofs policies (private: readable only by owner and admins)
-- ============================================================================

create policy "proofs_select_owner_or_admin"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'proofs'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or public.is_admin()
    )
  );

create policy "proofs_insert_own"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'proofs'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "proofs_delete_owner_or_admin"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'proofs'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or public.is_admin()
    )
  );

-- ============================================================================
-- 5. avatars policies (public read; owner-only write under <user_id>/*)
-- ============================================================================

create policy "avatars_select_all"
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'avatars');

create policy "avatars_insert_own"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "avatars_update_own"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "avatars_delete_own"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
