# Missed classes: one number (2026-12-02)

The founder, 2026-12-02: "You can't miss more than two, so the three is wrong."

- The number lives in `src/lib/marketing/offer.ts` as `CLASSES_MAY_MISS` (the 18 classes less the 16
  the guarantee asks for). It is 2.
- The admin class page, the tutor's class page and slipping rule, and the parent's guarantee card all
  read it. The admin portal no longer adds the one make-up on top, which is how it reached 3.
- The public text was not changed and already agrees: "Attend at least 16 of the 18 live classes."
  and "One class can be made up at a workshop". A class made up at a workshop counts as attended.
- `src/lib/marketing/classes-may-miss.test.ts` fails if any file other than `offer.ts` works the number
  out, or if the admin and tutor rules stop agreeing.

Not found anywhere else: the student portal, the emails and the Terms page do not state a number of
classes that may be missed.
