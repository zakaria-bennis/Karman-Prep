// Every word a student or family sees about score reports and the way into the portal (the upload,
// the placement exam and its due day). {your} is "your" or "Maya's"; {you} is "you" or "Maya".
// The verdict and the check's reasons are never shown to them (src/lib/score-reports).
import { CONTACT, GUARANTEE } from "@/lib/marketing/offer";

export const SCORE_REPORT = {
  upload: {
    drop: "Drop the PDF here",
    pick: "Choose the PDF",
    hint: "The score report PDF from {your} College Board account. Up to 10 MB.",
    sending: "Uploading",
    reading: "Reading the scores",
    received: "Received.",
    read: "We read a {total}: Reading and Writing {rw}, Math {math}.",
    readTotal: "We read a {total}.",
    date: "Test date: {date}.",
    unread: "We couldn't read the scores. Type them in so we have them.",
    fix: "Not right? Change it",
    locked: `We've checked this score, so it can't be changed here. If it's wrong, write to ${CONTACT.support}.`,
    /** By a seat's link, once the student has an account: the final report is theirs. */
    signIn: {
      send: "Sign in as the student and upload it in Settings.",
      change: "Sign in as the student and change it in Settings.",
    },
    fields: {
      total: "Total",
      rw: "Reading and Writing",
      math: "Math",
      date: "Test date",
    },
    save: "Save",
    saving: "Saving",
    errors: {
      type: "That isn't a PDF. Upload the PDF from College Board.",
      size: "That file is over 10 MB. Upload the PDF itself.",
      server: "That didn't upload. Try again in a moment.",
      fields: "Enter each section as a score from 200 to 800, and the test date.",
    },
  },
  entry: {
    reportTitle: "Score report",
    reportText: `Upload the PDF of {your} latest SAT, taken in the last ${GUARANTEE.baselineMonths} months. It sets {your} starting score.`,
    placementTitle: "Placement exam",
    placementText:
      "A full-length practice SAT, timed, in the portal. It sets {your} starting score.",
    placementTextSeat: "{you} takes it in the portal, any day. It sets {your} starting score.",
    due: "Due {date}.",
    start: "Start the placement exam",
    resume: "Back to the placement exam",
    toPlacement: "No SAT score yet? Take the placement exam instead.",
    toReport: "Already took the SAT? Upload the score report instead.",
    later: "Later",
    done: "Continue",
    /** What Karman says above the step on the seat's page, right after the questions. */
    sayReport: "Last step: {your} SAT score report.",
    sayPlacement: "{you} starts with the placement exam.",
  },
  /** Settings: the final score report, once the new SAT scores come back. */
  after: {
    title: "New scores",
    text: "When {your} new SAT scores come back, upload that score report here.",
    before: "Starting score",
    final: "New score",
  },
} as const;
