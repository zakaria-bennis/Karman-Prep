/*
 * The link a student sends their parent to pay for Pro (/join/pay/<token>). It names the student and is
 * signed with the server's own secret, so nobody can make one for another student. It opens the offer and
 * nothing of the student's work, and paying through it can only give that student a plan, so it does not
 * expire. Pure but for the secret, which callers pass.
 */
import { readSignedId, signId } from "./signed-id";

/** The token for one student (users.id), or null without a secret or for a made-up id. */
export const payToken = (studentId: string, secret: string | undefined): string | null =>
  signId("pay-for-student", studentId, secret);

export const payPath = (token: string) => `/join/pay/${token}`;

/** Whose plan the link pays for (users.id), or null when it is not one of ours. */
export const readPayToken = (token: string, secret: string | undefined): string | null =>
  readSignedId("pay-for-student", token, secret);
