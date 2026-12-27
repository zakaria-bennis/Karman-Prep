/** The student's details for the quiz flows: first name and email. */
export type ShellUser = {
  name: string | null;
  email: string | null;
  /** On the Free plan: the level check's result offers the free trial. */
  free?: boolean;
};
