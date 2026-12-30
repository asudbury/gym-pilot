-- workout_template_exercise had policies for select and insert only, so changing
-- the order of a template's exercises updated no rows and gave no error.
-- Users can now update the exercises of templates they own, as admins can.

drop policy if exists "Users can update exercises for their templates" on public.workout_template_exercise;

create policy "Users can update exercises for their templates"
  on public.workout_template_exercise
  for update
  using (
    exists (
      select 1 from public.workout_template wt
      where wt.id = template_id
        and (auth.uid() = wt.user_id or public.user_has_role(auth.uid(), 'admin'))
    )
  )
  with check (
    exists (
      select 1 from public.workout_template wt
      where wt.id = template_id
        and (auth.uid() = wt.user_id or public.user_has_role(auth.uid(), 'admin'))
    )
  );
