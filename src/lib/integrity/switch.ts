// The one switch for "Possible academic dishonesty detected" (the card on a tutor's student page and
// the note on the roster, verdict.ts). OFF: to be turned on after the first real students, once
// there are real answers to check its rules against. It is read on the server only
// (src/app/tutor/_portal/dishonesty-actions.ts), so nothing a browser sends can turn it on. Students
// and parents never reach it, on or off.
export const DISHONESTY_CHECK_ON = false;
