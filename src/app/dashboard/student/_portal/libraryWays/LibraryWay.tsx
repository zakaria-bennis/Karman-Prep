"use client";
// Three test versions of the Library's first screen (founder, 2026-12-23: "three mockups"), on the design page
// only: /dev/shell?real=0&page=library&library=1, 2 or 3. The one he picks replaces LibraryHero; the rest go.
import { useEffect, type ComponentType } from "react";
import dynamic from "next/dynamic";
import { usePlay } from "../play/usePlay";
import type { OpenSkill } from "../SkillPage";
import type { Skill } from "../skills72";
import { questionsFor } from "./data";

export interface WayProps {
  start: (skill: Skill, from: Element) => void;
  open: (skill: Skill, domain: string) => void;
}
const WAYS: Record<string, ComponentType<WayProps>> = {
  "1": dynamic(() => import("./Halves"), { ssr: false }),
  "2": dynamic(() => import("./Trail"), { ssr: false }),
  "3": dynamic(() => import("./Stars"), { ssr: false }),
};

export function LibraryWay({
  way,
  onSkill,
  onReady,
}: {
  way: string;
  onSkill: (skill: OpenSkill) => void;
  onReady: () => void;
}) {
  const { layer, play } = usePlay();
  useEffect(() => {
    const t = window.setTimeout(onReady, 500);
    return () => window.clearTimeout(t);
  }, [onReady]);
  const Way = WAYS[way];
  return (
    <>
      <Way
        start={(skill, from) =>
          play({ kind: "demo", title: skill.name, questions: questionsFor(skill.name) }, from)
        }
        open={(skill, domain) => onSkill({ ...skill, domain })}
      />
      {layer}
    </>
  );
}
