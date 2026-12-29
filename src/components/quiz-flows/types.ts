/** The student's details for the quiz flows: first name and email. */
export type ShellUser = {
  name: string | null;
  email: string | null;
  /** On the Free plan with its free trial still to come: the level check's result offers it. */
  free?: boolean;
};
