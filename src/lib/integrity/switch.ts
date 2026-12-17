// The one switch for "Worth a look" (the tutor's view of answer patterns, signals.ts). OFF: to be
// turned on after the first real students, once there are real answers to tune its rules against.
// It is read on the server only (actionWorthALook in src/app/tutor/_portal/actions.ts), so nothing a
// browser sends can turn it on. Students and parents never reach it, on or off.
export const WORTH_A_LOOK_ON = false;
