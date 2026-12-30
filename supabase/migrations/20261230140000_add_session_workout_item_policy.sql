-- gym_pilot_user_session_workout_item had row level security turned on but no
-- policy in these migrations, so a database built from them let nobody read or
-- save session exercises. Users can now manage their own rows.
--
-- Policies made by hand in an existing database stay in place. Postgres allows
-- access if any policy does, so this can add access but never remove it.

alter table public.gym_pilot_user_session_workout_item enable row level security;

drop policy if exists "Users can manage their own session exercises" on public.gym_pilot_user_session_workout_item;

create policy "Users can manage their own session exercises"
  on public.gym_pilot_user_session_workout_item
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
