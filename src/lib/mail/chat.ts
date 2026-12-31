/* The two emails about chat (founder, 2026-12-30): messages nobody has read, once a day at most, and a class
 * announcement, always on its own. Pure. */
import type { Mail } from "./mail";

const list = (names: readonly string[]) =>
  names.length < 2
    ? (names[0] ?? "Someone")
    : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;

/** Never what was written: a chat is read in Karman. */
export const chatWaiting = (p: {
  /** First names, the latest writer first. */
  from: readonly string[];
  count: number;
  url: string;
}): Mail => {
  const who = p.from.length > 2 ? `${p.from.length} people` : list(p.from);
  const waiting = p.count === 1 ? "A message is" : `${p.count} messages are`;
  return {
    subject: `${who} wrote to you`,
    peek: `${waiting} waiting in Chat.`,
    picture: "river-day",
    title: `${who} wrote to you`,
    body: [`${waiting} waiting in Chat.`, { button: "Open Chat", href: p.url }],
    foot: "You get one of these a day at most, and none when you've read everything.",
  };
};

export const announcement = (p: { tutor: string; words: string; url: string }): Mail => ({
  subject: `${p.tutor} posted to your class`,
  peek: p.words.slice(0, 90),
  picture: "lake-day",
  title: "News for your class",
  body: [
    { quote: p.words, from: p.tutor },
    { button: "Open Chat", href: p.url },
  ],
});
