// The one switch for "Possible academic dishonesty detected" (the card on a tutor's student page and
// the note on the roster, verdict.ts). ON since 2026-12-17 (the founder's decision), before the first
// real students, so its rules have only met made-up answers: check the first real alerts by hand.
// Set it to false to stop it all: nothing is then read, saved or shown. It is read on the server only
// (src/app/tutor/_portal/dishonesty-actions.ts), so nothing a browser sends can change it. Students
// and parents never reach it, on or off.
export const DISHONESTY_CHECK_ON = true;
