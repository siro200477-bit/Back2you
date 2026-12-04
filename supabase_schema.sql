-- Back2you database schema for Supabase.
-- User passwords are managed by Supabase Auth and are never stored in public.users.

begin;

create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

create table if not exists public.users (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null,
  email text not null unique,
  username text unique,
  role text not null default 'student'
    check (role in ('student', 'leader')),
  created_at timestamptz not null default now()
);

create table if not exists public.invite_settings (
  id boolean primary key default true check (id),
  code_hash text not null,
  updated_at timestamptz not null default now()
);

insert into public.invite_settings (id, code_hash)
values (true, encode(extensions.digest('B2Y-2025', 'sha256'), 'hex'))
on conflict (id) do nothing;

create table if not exists public.items (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text not null,
  location text not null,
  date date not null,
  contact text not null,
  category text not null
    check (category in ('أجهزة', 'فلوس', 'ملازم وكتب', 'أشياء ثانية')),
  image text,
  "userName" text not null,
  "userEmail" text not null,
  user_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  "createdAt" timestamptz not null default now()
);

create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  text text not null,
  "userEmail" text not null,
  user_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  "createdAt" timestamptz not null default now()
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  subject text not null,
  text text not null,
  "userName" text not null,
  email text not null,
  user_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  "createdAt" timestamptz not null default now()
);

create index if not exists items_created_at_idx
  on public.items ("createdAt" desc);
create index if not exists items_category_idx
  on public.items (category);
create index if not exists notes_user_created_at_idx
  on public.notes (user_id, "createdAt" desc);
create index if not exists messages_created_at_idx
  on public.messages ("createdAt" desc);

create or replace function public.is_leader()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.users
    where id = (select auth.uid())
      and role = 'leader'
  );
$$;

revoke all on function public.is_leader() from public;
grant execute on function public.is_leader() to authenticated;

create or replace function public.create_user_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1
    from public.invite_settings
    where id
      and code_hash = encode(
        extensions.digest(
          coalesce(new.raw_user_meta_data ->> 'invitation_code', ''),
          'sha256'
        ),
        'hex'
      )
  ) then
    raise exception 'Invalid invitation code';
  end if;

  insert into public.users (id, name, email, username)
  values (
    new.id,
    coalesce(
      nullif(new.raw_user_meta_data ->> 'name', ''),
      split_part(new.email, '@', 1)
    ),
    new.email,
    nullif(new.raw_user_meta_data ->> 'username', '')
  );

  return new;
end;
$$;

create or replace function public.update_invite_code(new_code text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_leader() then
    raise exception 'Only a leader can update the invitation code';
  end if;

  if length(trim(new_code)) < 4 then
    raise exception 'Invitation code must contain at least 4 characters';
  end if;

  update public.invite_settings
  set code_hash = encode(extensions.digest(trim(new_code), 'sha256'), 'hex'),
      updated_at = now()
  where id;
end;
$$;

revoke all on function public.update_invite_code(text) from public;
grant execute on function public.update_invite_code(text) to authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.create_user_profile();

create or replace function public.protect_user_role()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.role is distinct from new.role
     and (select auth.uid()) is not null
     and not public.is_leader() then
    raise exception 'Only a leader can change user roles';
  end if;

  return new;
end;
$$;

drop trigger if exists protect_user_role on public.users;
create trigger protect_user_role
  before update on public.users
  for each row execute function public.protect_user_role();

create or replace function public.delete_user(target_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_leader() then
    raise exception 'Only a leader can delete users';
  end if;

  if target_id = (select auth.uid()) then
    raise exception 'You cannot delete your own account';
  end if;

  if exists (
    select 1
    from public.users
    where id = target_id
      and role = 'leader'
  ) then
    raise exception 'Leader accounts cannot be deleted here';
  end if;

  delete from auth.users where id = target_id;
end;
$$;

revoke all on function public.delete_user(uuid) from public;
grant execute on function public.delete_user(uuid) to authenticated;

alter table public.users enable row level security;
alter table public.items enable row level security;
alter table public.notes enable row level security;
alter table public.messages enable row level security;
alter table public.invite_settings enable row level security;

drop policy if exists "Users can read own profile or leaders can read all"
  on public.users;
create policy "Users can read own profile or leaders can read all"
  on public.users for select to authenticated
  using (id = (select auth.uid()) or (select public.is_leader()));

drop policy if exists "Users can update own profile or leaders can update all"
  on public.users;
create policy "Users can update own profile or leaders can update all"
  on public.users for update to authenticated
  using (id = (select auth.uid()) or (select public.is_leader()))
  with check (id = (select auth.uid()) or (select public.is_leader()));

drop policy if exists "Authenticated users can read items"
  on public.items;
create policy "Authenticated users can read items"
  on public.items for select to authenticated
  using (true);

drop policy if exists "Users can create their own items"
  on public.items;
create policy "Users can create their own items"
  on public.items for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and lower("userEmail") = lower((select auth.jwt() ->> 'email'))
  );

drop policy if exists "Owners or leaders can update items"
  on public.items;
create policy "Owners or leaders can update items"
  on public.items for update to authenticated
  using (user_id = (select auth.uid()) or (select public.is_leader()))
  with check (user_id = (select auth.uid()) or (select public.is_leader()));

drop policy if exists "Owners or leaders can delete items"
  on public.items;
create policy "Owners or leaders can delete items"
  on public.items for delete to authenticated
  using (user_id = (select auth.uid()) or (select public.is_leader()));

drop policy if exists "Users can manage their own notes"
  on public.notes;
create policy "Users can manage their own notes"
  on public.notes for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and lower("userEmail") = lower((select auth.jwt() ->> 'email'))
  );

drop policy if exists "Leaders can read messages"
  on public.messages;
create policy "Leaders can read messages"
  on public.messages for select to authenticated
  using ((select public.is_leader()));

drop policy if exists "Users can send messages"
  on public.messages;
create policy "Users can send messages"
  on public.messages for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and lower(email) = lower((select auth.jwt() ->> 'email'))
  );

drop policy if exists "Leaders can delete messages"
  on public.messages;
create policy "Leaders can delete messages"
  on public.messages for delete to authenticated
  using ((select public.is_leader()));

grant usage on schema public to authenticated;
grant select on public.users to authenticated;
grant update (name, username, role) on public.users to authenticated;
grant select, insert, update, delete on public.items to authenticated;
grant select, insert, update, delete on public.notes to authenticated;
grant select, insert, delete on public.messages to authenticated;

-- The first account must sign up with the initial invitation code above.
-- Then promote it from the SQL Editor:
-- update public.users set role = 'leader' where email = 'your-admin-email@example.com';

commit;
