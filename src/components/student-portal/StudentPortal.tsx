/*
 * The student portal's addresses, for links from outside it (the quiz flows, the review board).
 * The portal itself lives in src/app/dashboard/student/_portal/.
 */
export const STUDENT_HOME = "/dashboard/student";
export const STUDENT_ROUTES = {
  today: "/dashboard/student",
  homework: "/dashboard/student?page=homework",
  library: "/dashboard/student?page=library",
  calendar: "/dashboard/student?page=schedule",
  progress: "/dashboard/student?page=progress",
  rewards: "/dashboard/student?page=rewards",
  settings: "/dashboard/student?page=settings",
} as const;
