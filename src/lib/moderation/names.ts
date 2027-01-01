/*
 * Server only: the words a name may not hold (founder, 2026-12-29). Classmates read a student's first name in
 * the chat, so a clear swear word or slur is refused when a name is saved. The list is a short part of the
 * chat's own (blocklist.ts), and only whole words count: a word that is also someone's real name in any
 * country is left out, so when in doubt a name is allowed. Never import this into a page.
 */
import { cleanName, namesLink, okName, plainName } from "@/lib/marketing/lead-rules";

export const REFUSED_IN_NAMES: ReadonlySet<string> = new Set([
  "fuck",
  "fucker",
  "fuckers",
  "fucking",
  "fucked",
  "motherfucker",
  "motherfuckers",
  "motherfucking",
  "bitch",
  "bitches",
  "asshole",
  "assholes",
  "dickhead",
  "shit",
  "shitty",
  "bullshit",
  "cunt",
  "whore",
  "whores",
  "slut",
  "sluts",
  "pussy",
  "nigger",
  "niggers",
  "nigga",
  "niggas",
  "faggot",
  "faggots",
  "retard",
  "retarded",
  "wetback",
  "raghead",
  "towelhead",
]);

/** What a student is told when their name is refused. */
export const REAL_NAME = "Please use your real first name.";
export const REAL_LAST_NAME = "Please use your real last name.";

/** Whether a name holds one of those words, in any case, with invisible characters taken out. */
export function refusedName(name: string): boolean {
  return name
    .normalize("NFKC")
    .replace(/\p{Cf}/gu, "")
    .toLowerCase()
    .split(/[^\p{L}\p{M}]+/u)
    .some((word) => REFUSED_IN_NAMES.has(word));
}

/** A name that came with the sign-in account, ready to keep: without the signs no name holds (a heart, a digit),
 *  and null when there is none, it is refused, or it holds a web address, which others would read. */
export function accountName(name: string | null | undefined): string | null {
  const plain = plainName(name ?? "");
  if (!plain.trim() || refusedName(plain) || namesLink(plain)) return null;
  return okName(plain) ? plain : cleanName(plain).trim() || null;
}
