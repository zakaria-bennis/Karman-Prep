# What the old admin did (inventory, 2026-11-29 night)

Every capability of the old admin pages, and where it lives in the rebuilt portal.

| Old page | What it did | Now |
|---|---|---|
| /admin | waiting counts, links | Today |
| /admin/users | roles, parent links, diagnostic retake, view as a user | People, a person's page |
| /admin/students, /students/[clerkId] | roster; a student as the tutor sees them, homework | People, a person's page |
| /admin/tutors | students per tutor | People (tutors filter), Private (tutors) |
| /admin/affiliates | affiliate tutors, codes, seats, redemptions | People (tutor's page) |
| /admin/plans | effective plan; comp, end comp, change plan (Stripe) | a person's page: Plan |
| /admin/revenue | MRR, ledger, KPIs, plan ladder, cohort payments, snapshot | Money (logic moved to src/lib/admin/money) |
| /admin/analytics | funnel, daily active, time by feature, pages | Money: Growth |
| /admin/cohorts, /cohorts/[id] | create, unarchive, members add/remove, setup done, notes, homework | Classes |
| /admin/schools | school call requests, create school, pilots | Schools |
| /admin/score-reports | review uploaded score reports real/fake | Claims |
| /admin/scholarship, /[id] | claims queue, check, approve/reject/reopen/pay/bonus | Claims |
| /admin/generated | hide switch, origin counts, admin reports | Questions (counts), Review queue, Settings (switch) |
| /admin/bank, /bank/[id] | counts, search, import flags, flag a question | Questions |
| /admin/crm, /crm/[id] | contacts by stage, notes, tasks, tags | Leads |
| /admin/messages, thread | family inbox, assistant drafts, send, handled | Leads: Messages |
| /admin/moderation | chat flags, paused students | kept as a workshop tool (Settings) |
| /admin/questions/*, /curriculum, /pdf-pipeline, /jobs | the question pipeline's editors and import tools | kept as workshop tools (Questions, Settings) |

Guards found: the layout checks the real role; server actions use requireAdmin (real role),
fetchUserRole (real role), or requireRole (follows "view as", so an admin viewing as someone else is
refused by those older actions).
