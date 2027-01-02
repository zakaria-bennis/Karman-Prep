// The skill page's "Up to" coins are what a set itself can earn. The 25 of a first try are not promised there: the page
// does not hold what decides them (the award keys and every older try, time trials included), and a skill it reads as
// Not started may have been paid for already (play/server/first-tries.ts).
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/dashboard/student",
  useRouter: () => ({ push: () => {}, replace: () => {}, refresh: () => {}, prefetch: () => {} }),
}));
vi.mock("@clerk/nextjs", () => ({
  useAuth: () => ({ isLoaded: true, isSignedIn: false, userId: null }),
  useUser: () => ({ isLoaded: true, isSignedIn: false, user: null }),
}));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {} }));

import { PortalDataProvider } from "./portalData";
import SkillPage, { type OpenSkill } from "./SkillPage";
import { buildSkills } from "./skills72";
import { SKILLS72 } from "@/lib/skills/ids72";

const { name: domain, skills } = buildSkills({})["Math"][0];
const skill: OpenSkill = { ...skills[0], domain };
const upTo = (standing: Partial<OpenSkill>) =>
  /Up to<\/small><b>.*?(\d+)</.exec(
    renderToStaticMarkup(<SkillPage skill={{ ...skill, ...standing }} drawn />)
  )?.[1];

it("promises the most a set can pay: eight hard right answers, the finish and the level up", () => {
  expect(upTo({ level: 0, tried: false })).toBe("154");
  expect(upTo({ level: 0, tried: true })).toBe("154");
  // stronger skills pay less an answer, and Platinum has no level to gain
  expect(upTo({ level: 2, tried: true })).toBe("140");
  expect(upTo({ level: 4, tried: true })).toBe("66");
});

it("counts the multiplier in: a set at the top once paid 414 under a promise of 120", () => {
  const html = renderToStaticMarkup(
    <PortalDataProvider
      data={
        {
          planId: "pro",
          skills: {},
          reinforce: [],
          student: { sittings: [] },
          rewards: { multiplier: { now: 3, top: 3, held: 1 } },
        } as never
      }
    >
      <SkillPage skill={{ ...skill, level: 0 }} drawn />
    </PortalDataProvider>
  );
  expect(html).toMatch(/Up to<\/small><b>.*?462</);
});

it("a set half done says Keep going on the skill's page too", () => {
  const draw = (begun: object) =>
    renderToStaticMarkup(
      <PortalDataProvider
        data={
          { planId: "pro", skills: {}, reinforce: [], begun, student: { sittings: [] } } as never
        }
      >
        <SkillPage skill={skill} drawn />
      </PortalDataProvider>
    );
  const id = SKILLS72.find((s) => s.name === skill.name)!.id;
  expect(draw({})).toContain("Start skill set");
  const half = draw({ [`set:${id}`]: { answered: 1, total: 8 } });
  expect(half).toContain("Keep going");
  expect(half).not.toContain("Start skill set");
});
