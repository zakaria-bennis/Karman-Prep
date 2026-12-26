# School portal: state (2026-12-22)

Rebuilt on the student portal's own pieces: its glass, springs, level squares and gem, homework colors and
day squares. Every page answers one question first. The plan from November is `school-PLAN.md`.

## The pages (`src/app/school/`)

- **Today** `/school`: who needs me, and what is due. The week's ring and days, what to assign next,
  students who are stuck or quiet (each opens in place), the homework that is out.
- **Classes** `/school/classes`: each class as its students, lit when they practiced this week.
- **A class** `/school/classes/[classId]`: students by group, the class on the 72 skills, its homework.
  Settings has the join code, name, teacher, report, a new code and closing it.
- **Homework** `/school/homework`: out now, and past.
- **An assignment** `/school/homework/[assignmentId]`: who is done, the questions the class missed with who
  picked what, and who is not done. A full-length test shows the class by Domain and scores, never its
  questions.
- **School** `/school/overview`, **Teachers** `/school/teachers`, **Billing** `/school/billing`: admins only.
- **Board** `/school/board/[classId]`, for a projector: the code with a square to scan, homework and tests
  filling with names. Nobody is named for what they have not done, and no score is shown.
- **Report** `/school/report/[classId]`: one sheet to print.

## How it is put together (`src/app/school/_portal/`)

- `load.ts` reads what pages share; `src/lib/school/` has the sums (`insights.ts`), the missed questions
  (`review.ts`), a piece of homework in its student's words (`piece.ts`) and the QR code (`qr.ts`).
- `AssignRoom.tsx` holds a page's one Assign sheet; any button opens it on its own choice.
- `Ask.tsx` is "are you sure?". `act.tsx` runs an action and says what went wrong beside the button.
- Homework can go to some of a class: `school_assignments.student_user_ids` (null is everyone).
- Who may open a class is `visibleClasses` and `classForMember` in `src/lib/school/access.ts`, held by
  `src/lib/school/walls.test.ts`.

## To look at it

`node scripts/dev/seed-school.mjs` fills a local database with made-up schools (the people to sign in as are
at the top of that file). Then `/dev/as?who=dev_seed_riverton_teacher&to=/school`, or
`dev_seed_riverton_admin` for the admin.

## Left

- CSV roster import, Clever or ClassLink, parent letters: not built.
- A school's call request shows in the admin's Schools page. Nothing emails anyone about it.
