// Who teaches a workshop, as its students see them (founder, 2026-12-27: "what the workshop is about, what
// time it is, and who is teaching it"): a first name, and the photo of that tutor on the public site when
// there is one (lib/marketing/tutors.ts). Never an email address, and never a made-up face.
import { TUTOR_PHOTOS } from "@/lib/marketing/tutors";
import type { Teacher } from "@/lib/student/calendar";

export function teacherOf(
  person: { first_name: string | null; last_name: string | null } | null | undefined
): Teacher | null {
  const first = person?.first_name?.trim();
  if (!first) return null;
  const last = person?.last_name?.trim();
  // the photos are kept under a first name and a last initial, "Zakaria B."
  const shown = last ? `${first} ${last[0]}.`.toLowerCase() : null;
  return {
    name: first,
    photo: TUTOR_PHOTOS.find((t) => t.name.toLowerCase() === shown)?.src ?? null,
  };
}
