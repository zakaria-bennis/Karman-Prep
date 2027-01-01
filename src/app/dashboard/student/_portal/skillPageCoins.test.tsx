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

it.each([
  [
    "reads as Not started, as after a time trial that paid its first try",
    { level: 0, tried: false },
  ],
  ["is In progress", { level: 0, tried: true }],
  ["has a level", { level: 2, tried: true }],
])("promises only the set's own coins for a skill that %s", (_, standing) => {
  expect(upTo(standing)).toBe("120");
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
