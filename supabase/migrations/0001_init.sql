-- LockedIn database setup.
-- Run this whole file once in Supabase: SQL Editor > New query > paste > Run.
-- It runs as one transaction, so if anything fails, nothing is half-created.

begin;

-- ---------------------------------------------------------------- tables

-- A group is one colored line on the combined chart (Deen, Health, ...).
create table public.habit_groups (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name       text not null check (char_length(btrim(name)) between 1 and 40),
  color      text not null check (color in ('blue', 'ink', 'green', 'orange', 'pink')),
  position   integer not null default 0,
  created_at timestamptz not null default now(),
  -- Lets habits point at (group, owner) together. See the foreign key below.
  unique (id, user_id)
);

-- kind: 'check'     = done or not done
--       'count'     = a number, such as pages or minutes
--       'checklist' = named parts, such as the five prayers
create table public.habits (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  group_id   uuid not null,
  name       text not null check (char_length(btrim(name)) between 1 and 60),
  kind       text not null check (kind in ('check', 'count', 'checklist')),
  goal       numeric(8, 2) not null check (goal > 0),
  unit       text not null check (char_length(btrim(unit)) between 1 and 20),
  items      text[] not null default '{}' check (cardinality(items) <= 12),
  position   integer not null default 0,
  archived   boolean not null default false,
  created_at timestamptz not null default now(),
  unique (id, user_id),
  check (kind <> 'check' or goal = 1),
  check (kind <> 'checklist' or (cardinality(items) > 0 and goal = cardinality(items))),
  -- The owner is part of the key, so a habit can only join its owner's group.
  foreign key (group_id, user_id) references public.habit_groups (id, user_id) on delete cascade
);

-- One row per habit per day. No row means nothing was done that day.
create table public.entries (
  habit_id   uuid not null,
  day        date not null,
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  value      numeric(8, 2) not null check (value > 0),
  -- The goal on that day. Raising a goal later must not shrink past days.
  goal       numeric(8, 2) not null check (goal > 0),
  items      text[] not null default '{}' check (cardinality(items) <= 12),
  updated_at timestamptz not null default now(),
  primary key (habit_id, day),
  foreign key (habit_id, user_id) references public.habits (id, user_id) on delete cascade
);

create index habit_groups_user_idx on public.habit_groups (user_id);
create index habits_user_idx on public.habits (user_id);
create index habits_group_idx on public.habits (group_id, user_id);
create index entries_user_day_idx on public.entries (user_id, day);

-- -------------------------------------------------------------- security

-- Row level security: every query only ever touches the signed-in user's rows.
alter table public.habit_groups enable row level security;
alter table public.habits enable row level security;
alter table public.entries enable row level security;

create policy "own groups" on public.habit_groups for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own habits" on public.habits for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own entries" on public.entries for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Signed-out visitors get no access to these tables at all.
revoke all on public.habit_groups, public.habits, public.entries from anon;
grant select, insert, update, delete
  on public.habit_groups, public.habits, public.entries to authenticated;

-- --------------------------------------------------------------- account

-- Lets a user delete their own account. All their rows go with it.
create function public.delete_my_account()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from auth.users where id = (select auth.uid());
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

commit;
