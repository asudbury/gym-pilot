# Gym Pilot user guide

A short, non-technical overview for trainers, managers and gym staff.

## What Gym Pilot is for

Gym Pilot helps trainers build repeatable workouts, give them to members, and see what members actually did. Members use it to record sessions, follow their progress and book classes.

## Core ideas

| Term             | Meaning                                                                                                                                                                   |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Workout template | A saved list of exercises: the basic building block. Templates keep a copy of each exercise's name, so they still read correctly if the exercise catalogue changes later. |
| Plan             | A set of sessions (for example "Monday", "Wednesday"), each with its own exercises, targets and notes.                                                                    |
| Assignment       | A copy of a plan given to one member, which you can then adjust for them.                                                                                                 |
| Session          | A workout someone actually did: the exercises, sets, reps and weights they recorded.                                                                                      |

## Common tasks

1. **Create a template.** Open **Workout Templates**, choose **Create**, add exercises and save. You can reuse a template in any number of plans.
2. **Build a plan.** Open **Workout Plans**, create a plan, add sessions, then fill each one with exercises or templates. Reorder as needed and save.
3. **Assign a plan.** Open **Assignments**, create an assignment, then choose the member and the plan to base it on.
4. **Record a session.** Members open **Record Session** and enter what they did. Each exercise shows last time's numbers, with a button to copy them in. A rest timer runs between sets. What they enter is kept on the device until it's saved, so a reload or a locked phone doesn't lose it. Recording works offline: sessions are kept on the device and upload automatically when the connection returns, and a bar under the header shows when the device is offline.
5. **Repeat a session.** **Repeat** on a solo or PT session in **Session History**, or **Repeat last session** on the dashboard, starts a new session with the same exercises and numbers.
6. **Find past sessions.** **Session History** can be searched by name, instructor, notes or exercise, and filtered by type and dates. Deleting a session can be undone for a few seconds.
7. **Check progress.** **Personal Bests** shows each exercise's best lift and a progress chart. The dashboard shows weekly workout streaks.
8. **Book classes.** **Timetable** lists upcoming classes for the selected club. The app remembers which club you picked. **Add to calendar** puts a class in the device's calendar with a reminder 30 minutes before.

## Accounts and access

- New users see a welcome step and must accept the terms and conditions before they can use the app.
- Admins can create users, edit profiles and roles, change app settings and read the error, audit and activity logs under **Admin**.
- Some features depend on a member's subscription tier.

## Tips

- Use templates for sessions you repeat often, for example "Full body, Monday".
- Name templates and plans consistently so members and colleagues can find them.
- Use **Favourites** to keep shortcuts to the exercises and pages you use most.
- Editing pages warn before you leave with unsaved changes, so it's safe to tap around.

## Getting help

- Product questions: contact your product owner or operations lead.
- Technical or database questions: contact your engineering lead. Database changes are recorded in the `supabase/migrations` folder of the code repository.
