/** The student's details for the quiz flows: first name, email and the portal's streak. */
export type ShellUser = {
  name: string | null;
  email: string | null;
  streak: number;
  /** On the Free plan: the level check's result offers the free trial. */
  free?: boolean;
};
