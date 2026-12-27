-- Lets a group use any color from the color wheel, not only the five ready-made ones.
-- Run this once in Supabase, after 0001_init.sql. It does not change any saved data.

begin;

alter table public.habit_groups drop constraint if exists habit_groups_color_check;
alter table public.habit_groups add constraint habit_groups_color_check
  check (color in ('blue', 'ink', 'green', 'orange', 'pink') or color ~ '^#[0-9a-f]{6}$');

commit;
