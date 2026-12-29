"use client";
// A subject's skills, a page of its own from the Library's opening (founder's pick, 2026-12-27): its four domains on top,
// one press apart, then the skill to do next and the ones after it (folders/UpNext.tsx), whatever the domain, and under
// them the chosen domain's skills on shelves (folders/SkillShelves.tsx), each skill with its
// card, whose metal is its level, and its own Start. The cards in full are in Rewards. A skill's page leads back to its
// place here (folders/left-open.ts). It is drawn once the screen is known (ShellPage.tsx), so it never changes its shape.
import { useEffect, useRef, useState, type RefObject } from "react";
import { useStill } from "@/lib/painting/useStill";
import { buzz } from "./buzz";
import { DomainPick } from "./DomainPick";
import { cameBack, keepOpen, leftOpen, openedAt, settled } from "./folders/left-open";
import { SkillShelves } from "./folders/SkillShelves";
import { UpNext } from "./folders/UpNext";
import { useWide } from "./folders/useWide";
import lib from "./library.module.css";
import { useSkills } from "./portalData";
import type { OpenSkill } from "./SkillPage";
import type { Domain, Section, Skill } from "./skills72";
import { useNextSets } from "./useNextSets";

/** Back from a skill's page, at that skill: it is in view and holds the keyboard. */
export function useCameBack(box: RefObject<HTMLElement | null>) {
  const [from] = useState(cameBack);
  useEffect(() => {
    settled();
    const at = [...(box.current?.querySelectorAll<HTMLElement>("[data-skill]") ?? [])].find(
      (x) => x.dataset.skill === from && !x.closest("[inert]")
    );
    at?.scrollIntoView({ block: "center" });
    at?.focus({ preventScroll: true });
  }, [box, from]);
}

export function LibrarySkills({
  section,
  onSkill,
}: {
  section: Section;
  onSkill: (skill: OpenSkill) => void;
}) {
  const still = useStill();
  const domains = useSkills()[section];
  const { next, start, layer } = useNextSets();
  const wide = useWide();
  const box = useRef<HTMLDivElement>(null);
  // a fresh arrival finds the domain of the set to do next
  const [open, setOpen] = useState(
    () =>
      leftOpen(section)?.[0] ??
      domains.find((d) => d.skills.some((s) => s.name === next[section].name))?.name
  );
  const domain = domains.find((d) => d.name === open) ?? domains[0];
  useCameBack(box);
  const openSkill = (within: Domain, skill: Skill) => {
    openedAt(section, within, skill.name);
    onSkill({ ...skill, domain: within.name });
  };

  return (
    <>
      <div ref={box} className={lib.library}>
        <DomainPick
          domains={domains}
          open={domain.name}
          wide={wide}
          onPick={(name) => {
            buzz(8);
            setOpen(name);
            keepOpen(section, [name]);
          }}
        />
        <UpNext
          section={section}
          domains={domains}
          next={next[section]}
          wide={wide}
          onStart={start}
          onSkill={openSkill}
        />
        <SkillShelves
          key={domain.name}
          domain={domain}
          still={still}
          onStart={start}
          onSkill={(skill) => openSkill(domain, skill)}
        />
      </div>
      {/* outside the page's own pieces: the quiz a Start opens */}
      {layer}
    </>
  );
}
