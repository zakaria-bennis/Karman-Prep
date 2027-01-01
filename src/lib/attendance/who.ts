// Whose name Zoom gave: the student's, the tutor's, or one we don't know. Pure, tested. A name fits only
// when it fits exactly one person of the session, so nobody is ever counted as someone else.

export interface Person {
  id: string;
  first_name: string | null;
  last_name: string | null;
  /** Every address they are known by. */
  emails: readonly (string | null)[];
  /** Their own Zoom account's id, when they connected it. */
  zoomId?: string | null;
}
export interface Guest {
  id?: string;
  email?: string;
  user_name?: string;
}

const plain = (s: string | null) =>
  (s ?? "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\s]/gu, "")
    .replace(/\s+/g, " ")
    .trim();

/** The one person this guest is, or null. With one student there at a time a first name alone is enough. */
export function personOf(guest: Guest, people: readonly Person[], oneStudent: boolean) {
  const email = guest.email?.trim().toLowerCase();
  const sure = people.filter(
    (p) =>
      (!!guest.id && p.zoomId === guest.id) ||
      (!!email && p.emails.some((e) => e?.trim().toLowerCase() === email))
  );
  if (sure.length) return sure.length === 1 ? sure[0] : null;
  const name = plain(guest.user_name ?? "");
  if (!name) return null;
  const whole = people.filter((p) => {
    const [first, last] = [plain(p.first_name), plain(p.last_name)];
    const both = [first, last].filter(Boolean);
    return both.length > 0 && (name === both.join(" ") || name === both.reverse().join(" "));
  });
  if (whole.length) return whole.length === 1 ? whole[0] : null;
  const byFirst = oneStudent ? people.filter((p) => plain(p.first_name) === name) : [];
  return byFirst.length === 1 ? byFirst[0] : null;
}
