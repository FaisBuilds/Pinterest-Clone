-- Milestone M1/M2/M4/M5 Schema: core tables, constraints, search_vector triggers, and indexes
-- Derived from docs/PRD.md Section 7.3

-- ============================================================================
-- 1. Tables
-- ============================================================================

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique
    constraint profiles_username_format_check
      check (username ~ '^[a-z0-9][a-z0-9_-]{2,29}$')
    constraint profiles_username_reserved_check
      check (
        username not in (
          'admin',
          'login',
          'signup',
          'create',
          'pin',
          'search',
          'settings',
          'api',
          'auth'
        )
      ),
  display_name text not null default ''
    constraint profiles_display_name_length_check
      check (char_length(display_name) <= 80),
  avatar_url text,
  bio text not null default ''
    constraint profiles_bio_length_check
      check (char_length(bio) <= 300),
  role text not null default 'member'
    constraint profiles_role_check
      check (role in ('member', 'admin')),
  human_only boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.pins (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  image_path text not null
    constraint pins_image_path_not_empty_check
      check (char_length(trim(image_path)) > 0),
  width integer not null
    constraint pins_width_positive_check
      check (width > 0),
  height integer not null
    constraint pins_height_positive_check
      check (height > 0),
  title text not null
    constraint pins_title_length_check
      check (char_length(trim(title)) between 1 and 100),
  description text not null default ''
    constraint pins_description_length_check
      check (char_length(description) <= 500),
  source_url text
    constraint pins_source_url_scheme_check
      check (source_url is null or source_url ~* '^https?://'),
  declaration text not null
    constraint pins_declaration_check
      check (declaration in ('human_made', 'ai', 'not_sure')),
  status text not null default 'unverified'
    constraint pins_status_check
      check (status in ('human_verified', 'unverified', 'ai')),
  search_vector tsvector not null default ''::tsvector,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.tags (
  id uuid primary key default gen_random_uuid(),
  name text not null unique
    constraint tags_name_format_check
      check (name = lower(trim(name)) and char_length(name) between 1 and 40)
);

create table public.pin_tags (
  pin_id uuid not null references public.pins (id) on delete cascade,
  tag_id uuid not null references public.tags (id) on delete cascade,
  primary key (pin_id, tag_id)
);

create table public.boards (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  name text not null
    constraint boards_name_length_check
      check (char_length(trim(name)) between 1 and 80),
  slug text not null
    constraint boards_slug_format_check
      check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  is_private boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint boards_owner_slug_unique unique (owner_id, slug)
);

create table public.board_pins (
  board_id uuid not null references public.boards (id) on delete cascade,
  pin_id uuid not null references public.pins (id) on delete cascade,
  saved_at timestamptz not null default now(),
  primary key (board_id, pin_id)
);

create table public.verification_requests (
  id uuid primary key default gen_random_uuid(),
  pin_id uuid not null unique references public.pins (id) on delete cascade,
  proof_path text not null
    constraint verification_requests_proof_path_not_empty_check
      check (char_length(trim(proof_path)) > 0),
  note text not null default ''
    constraint verification_requests_note_length_check
      check (char_length(note) <= 500),
  state text not null default 'pending'
    constraint verification_requests_state_check
      check (state in ('pending', 'approved', 'rejected')),
  reviewer_id uuid references public.profiles (id) on delete set null,
  reason text
    constraint verification_requests_reason_length_check
      check (reason is null or char_length(reason) <= 500),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);

-- ============================================================================
-- 2. Utility & Search Maintenance Triggers
-- ============================================================================

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row
  execute function public.set_updated_at();

create trigger pins_set_updated_at
  before update on public.pins
  for each row
  execute function public.set_updated_at();

create trigger boards_set_updated_at
  before update on public.boards
  for each row
  execute function public.set_updated_at();

create or replace function public.enforce_max_tags_per_pin()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_tag_count integer;
begin
  select count(*)
  into v_tag_count
  from public.pin_tags
  where pin_id = new.pin_id;

  if v_tag_count >= 5 then
    raise exception 'A pin can have at most 5 tags'
      using errcode = '23514';
  end if;

  return new;
end;
$$;

create trigger pin_tags_enforce_max_five
  before insert on public.pin_tags
  for each row
  execute function public.enforce_max_tags_per_pin();

create or replace function public.compute_pin_search_vector(
  p_pin_id uuid,
  p_title text,
  p_description text
)
returns tsvector
language sql
stable
set search_path = ''
as $$
  select
    setweight(to_tsvector('english', coalesce(p_title, '')), 'A')
    || setweight(
      to_tsvector(
        'english',
        coalesce(
          (
            select string_agg(t.name, ' ')
            from public.pin_tags pt
            join public.tags t on t.id = pt.tag_id
            where pt.pin_id = p_pin_id
          ),
          ''
        )
      ),
      'B'
    )
    || setweight(to_tsvector('english', coalesce(p_description, '')), 'C');
$$;

create or replace function public.pins_sync_search_vector()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.search_vector := public.compute_pin_search_vector(
    new.id,
    new.title,
    new.description
  );
  return new;
end;
$$;

create trigger pins_before_write_search_vector
  before insert or update of title, description on public.pins
  for each row
  execute function public.pins_sync_search_vector();

create or replace function public.pin_tags_refresh_pin_search_vector()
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

create trigger pin_tags_after_write_search_vector
  after insert or delete on public.pin_tags
  for each row
  execute function public.pin_tags_refresh_pin_search_vector();

revoke all on function public.pin_tags_refresh_pin_search_vector() from public;

-- ============================================================================
-- 3. Indexes
-- ============================================================================

-- Feed cursor pagination (Human-Only Mode and general feed)
create index pins_status_created_at_id_idx
  on public.pins (status, created_at desc, id desc);

create index pins_created_at_id_idx
  on public.pins (created_at desc, id desc);

create index pins_owner_id_created_at_id_idx
  on public.pins (owner_id, created_at desc, id desc);

-- Full-text search over title, description, and tags
create index pins_search_vector_gin_idx
  on public.pins using gin (search_vector);

-- Related pins by shared tags
create index pin_tags_tag_id_pin_id_idx
  on public.pin_tags (tag_id, pin_id);

-- Profile boards & saved pin lookups
create index boards_owner_id_idx
  on public.boards (owner_id);

create index board_pins_pin_id_idx
  on public.board_pins (pin_id);

-- Admin verification review queue
create index verification_requests_state_created_at_idx
  on public.verification_requests (state, created_at asc);
