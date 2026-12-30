-- workout_template_exercise had no delete policy, so removing an exercise from a
-- template deleted no rows and gave no error. Users can now delete the exercises
-- of templates they own, as admins can.

drop policy if exists "Users can delete exercises for their templates" on public.workout_template_exercise;

create policy "Users can delete exercises for their templates"
  on public.workout_template_exercise
  for delete
  using (
    exists (
      select 1 from public.workout_template wt
      where wt.id = template_id
        and (auth.uid() = wt.user_id or public.user_has_role(auth.uid(), 'admin'))
    )
  );
