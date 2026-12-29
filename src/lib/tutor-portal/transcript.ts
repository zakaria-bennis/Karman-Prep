// A session's transcript, word for word, with who said what and when (founder, 2026-11-30: "I need
// the full word-to-word transcript with each person and what they said").
//
// Reads what tutors bring: Zoom's audio transcript (.vtt, each cue "Name: words"), any WebVTT with
// voice tags ("<v Name>words"), .srt, and plain notes ("Name: words" lines, or just text). Kept as
// one line per turn: "[0:12:05] Maya: I picked B because...". Nothing is summarized or dropped
// here; consecutive cues from the same speaker are joined into one turn. Pure, so it is unit-tested.

export interface Turn {
  /** Time into the recording, "h:mm:ss", when the file gives one. */
  at: string | null;
  speaker: string | null;
  text: string;
}

export interface Transcript {
  turns: Turn[];
  speakers: string[];
}

const CUE_TIME = /^(\d{1,2}:)?\d{1,2}:\d{2}[.,]\d{1,3}\s*-->\s*/;
const SPEAKER = /^([A-Z][\p{L}'.-]*(?:\s(?:[A-Z][\p{L}'.-]*|\d+)){0,3}):\s+(.+)$/u;
const VOICE = /^<v(?:\.[^\s>]+)?\s+([^>]+)>(.*?)(?:<\/v>)?$/;

function clock(stamp: string): string {
  const parts = stamp.replace(",", ".").split(".")[0].split(":").map(Number);
  const [h, m, s] = parts.length === 3 ? parts : [0, ...parts];
  return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

/** A name on the recording that is not written like one ("mom's iPad", "maya chen"): known by heading
 *  more than one line. */
const HEADING = /^([^:.?!<>]{1,40}):\s+(?=\S)/;
function headings(lines: readonly string[]): Set<string> {
  const seen = new Map<string, number>();
  for (const line of lines) {
    const name = HEADING.exec(line.trim())?.[1];
    if (name && /\p{L}/u.test(name)) seen.set(name, (seen.get(name) ?? 0) + 1);
  }
  return new Set([...seen].filter(([, n]) => n > 1).map(([name]) => name));
}

function split(line: string, names: ReadonlySet<string>): { speaker: string | null; text: string } {
  const voice = VOICE.exec(line);
  if (voice) return { speaker: voice[1].trim(), text: voice[2].trim() };
  const heads = HEADING.exec(line);
  if (heads && names.has(heads[1])) return { speaker: heads[1], text: line.slice(heads[0].length) };
  const named = SPEAKER.exec(line);
  return named ? { speaker: named[1], text: named[2].trim() } : { speaker: null, text: line };
}

export function parseTranscript(raw: string): Transcript {
  const lines = raw.replace(/^﻿/, "").split(/\r?\n/);
  const turns: Turn[] = [];
  const names = headings(lines);
  let at: string | null = null;
  /** Lines so far in the cue being read; null outside one, as in plain notes. */
  let inCue: number | null = null;
  const push = (t: Turn) => {
    const prev = turns.at(-1);
    if (prev && t.speaker && prev.speaker === t.speaker) prev.text = `${prev.text} ${t.text}`;
    else turns.push(t);
  };
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || /^WEBVTT/.test(line) || /^NOTE\b/.test(line)) continue;
    if (CUE_TIME.test(line)) {
      at = clock(line.split("-->")[0].trim());
      inCue = 0;
      continue;
    }
    // a cue's number, alone on its line, before its time
    if (/^\d+$/.test(line)) continue;
    // styling tags go; a voice tag names the speaker
    const bare = line.replace(/<\/?[^>]+>/g, (tag) => (/^<v[\s.]/.test(tag) ? tag : ""));
    const { speaker, text } = split(bare, names);
    if (!text) continue;
    const prev = turns.at(-1);
    // a cue's second line goes on with its first
    if (inCue && !speaker && prev) {
      prev.text = `${prev.text} ${text}`;
      continue;
    }
    if (inCue !== null) inCue++;
    push({ at, speaker, text });
    at = null;
  }
  const speakers = [...new Set(turns.flatMap((t) => (t.speaker ? [t.speaker] : [])))];
  return { turns, speakers };
}

/** The transcript as kept: one turn a line, "[h:mm:ss] Name: words". */
export function transcriptText(t: Transcript): string {
  return t.turns
    .map((turn) =>
      [turn.at ? `[${turn.at}]` : null, turn.speaker ? `${turn.speaker}:` : null, turn.text]
        .filter(Boolean)
        .join(" ")
    )
    .join("\n");
}

/** A kept transcript with only who said what. */
export const withoutTimes = (kept: string) => kept.replace(/^\[\d+:\d{2}:\d{2}\]\s/gm, "");

/** What a kept transcript holds, for the line over it on the status page. */
export function transcriptGlance(kept: string): { lines: number; speakers: string[] } {
  const t = parseTranscript(withoutTimes(kept));
  return { lines: t.turns.length, speakers: t.speakers };
}
