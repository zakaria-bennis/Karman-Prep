// What a student, and their tutor, are told of a chat warning and of a pause. A tutor is named only where one
// will really see it (tutorReviews in pause.ts): with no tutor now, it is Karman's team that looks.
export type PauseReason = "integrity" | "content";

/** The student's first warning. */
export const warningWords = (tutor: boolean): string =>
  tutor
    ? "It looked like passing answers. Your tutor has been told. Next time, your chats with other students pause until your tutor reviews them."
    : "It looked like passing answers. Next time, your chats with other students pause until Karman's team reviews them.";

/** What a paused student reads when they write to other students. */
export const pausedWords = (tutor: boolean): string =>
  tutor
    ? "Your chats with other students are paused until your tutor has reviewed them. You can still write to your tutor."
    : "Your chats with other students are paused until Karman's team has reviewed them.";

/** The line at the foot of a paused chat. */
export const pausedLine = (tutor: boolean): string =>
  tutor
    ? "Paused until your tutor reviews your chats. You can still write to your tutor."
    : "Paused until Karman's team reviews your chats.";

/** Why a pause began, for the tutor. */
export const PAUSE_WHY: Record<PauseReason, string> = {
  integrity: "More than one message looked like passing answers.",
  content: "A message looked sexual.",
};
