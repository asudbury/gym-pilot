-- Users could insert or change their own rows in gym_pilot_user_role, including
-- role = 'admin', because "Users can manage their own roles" allowed any write
-- where auth.uid() = user_id. Roles are only ever written from the admin pages,
-- so writes are now limited to admins. Users can still read their own roles.

drop policy if exists "Users can manage their own roles" on public.gym_pilot_user_role;
drop policy if exists "Admins can read all roles" on public.gym_pilot_user_role;
drop policy if exists "Users can read their own roles" on public.gym_pilot_user_role;
drop policy if exists "Admins can insert roles" on public.gym_pilot_user_role;
drop policy if exists "Admins can update roles" on public.gym_pilot_user_role;
drop policy if exists "Admins can delete roles" on public.gym_pilot_user_role;

create policy "Users can read their own roles"
  on public.gym_pilot_user_role
  for select
  to authenticated
  using (
    auth.uid() = user_id
    or public.user_has_role(auth.uid(), 'admin')
  );

create policy "Admins can insert roles"
  on public.gym_pilot_user_role
  for insert
  to authenticated
  with check (public.user_has_role(auth.uid(), 'admin'));

create policy "Admins can update roles"
  on public.gym_pilot_user_role
  for update
  to authenticated
  using (public.user_has_role(auth.uid(), 'admin'))
  with check (public.user_has_role(auth.uid(), 'admin'));

create policy "Admins can delete roles"
  on public.gym_pilot_user_role
  for delete
  to authenticated
  using (public.user_has_role(auth.uid(), 'admin'));
