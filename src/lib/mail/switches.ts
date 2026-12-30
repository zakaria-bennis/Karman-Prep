/*
 * The emails with an on and off switch in Admin, Emails. Every one starts off. `stop`: the reader may turn it off
 * for themselves; one about their money, their sessions or their own request cannot be.
 */
export const SWITCHED = {
  "student/welcome-free": { stop: false },
  "student/level-check-waiting": { stop: true },
  "student/level-check-done": { stop: false },
  "student/first-class": { stop: false },
  "student/homework": { stop: true },
  "student/skill-up": { stop: true },
  "student/exam-done": { stop: true },
  "student/week": { stop: true },
  "student/come-back": { stop: true },
  "student/missed-session": { stop: false },
  "student/sat-week": { stop: true },
  "student/sat-eve": { stop: true },
  "student/sat-done": { stop: true },
  "student/scores-out": { stop: true },
  "student/parent-asked": { stop: false },
  "student/card-failed": { stop: false },
  "student/plan-ended": { stop: false },
  "parent/call-booked": { stop: false },
  "parent/connected": { stop: false },
  "parent/guarantee-on": { stop: false },
  "parent/week": { stop: true },
  "parent/exam-done": { stop: true },
  "parent/hours-low": { stop: true },
  "parent/sat-week": { stop: true },
  "parent/scores-out": { stop: true },
  "parent/payment-coming": { stop: false },
  "parent/card-failed": { stop: false },
  "parent/refunded": { stop: false },
  "tutor/welcome-tutor": { stop: false },
  "tutor/student-joined": { stop: true },
  "tutor/tutor-card-failed": { stop: false },
  "tutor/tutor-plan-ended": { stop: false },
  "tutor/welcome-team": { stop: false },
  "tutor/new-student": { stop: false },
  "tutor/tutor-booked": { stop: false },
  "tutor/tutor-moved": { stop: false },
  "tutor/tutor-canceled": { stop: false },
  "tutor/week-ahead": { stop: true },
  "tutor/status-due": { stop: true },
  "tutor/student-slipping": { stop: true },
} as const satisfies Record<string, { stop: boolean }>;

export type MailId = keyof typeof SWITCHED;
export const MAIL_IDS = Object.keys(SWITCHED) as MailId[];
export const isMailId = (id: string): id is MailId => id in SWITCHED;
