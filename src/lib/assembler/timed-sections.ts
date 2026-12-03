/*
 * A timed run's sections (the diagnostic): one Module 1 per section, and a Module 2 routed from it
 * when easier and harder versions are given. Pure; split out of runs.ts.
 */
import type { Section } from "./forms";
import type { RunSectionForm } from "./run-types";

const title: Record<Section, string> = { reading: "Reading and Writing", math: "Math" };

export function timedSections(
  parts: {
    section: Section;
    first: string[];
    easier?: string[];
    harder?: string[];
    minutes: number;
  }[],
  moduleTitles: boolean
): RunSectionForm[] {
  return parts.flatMap((part, index) => {
    const prefix = part.section === "reading" ? "rw" : "m";
    const first: RunSectionForm = {
      key: `${prefix}1`,
      title: moduleTitles ? `${title[part.section]}, Module 1` : title[part.section],
      subject: part.section,
      seconds: part.minutes * 60,
      questionIds: part.first,
      breakBefore: index > 0,
    };
    if (!part.easier || !part.harder) return [first];
    return [
      first,
      {
        key: `${prefix}2`,
        title: `${title[part.section]}, Module 2`,
        subject: part.section,
        seconds: part.minutes * 60,
        questionIds: [],
        variants: { easier: part.easier, harder: part.harder, routeFrom: `${prefix}1` },
      },
    ];
  });
}
