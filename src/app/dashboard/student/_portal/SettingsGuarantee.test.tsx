// @vitest-environment jsdom
// A Cohort seat that opens before the Pro guarantee's days are up: the student is not asked for a score to start it.
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: () => {} }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/lib/pro-guarantee/actions", () => ({ actionSendProClaim: vi.fn() }));
vi.mock("@/components/score-report/ScoreReportUpload", () => ({ default: () => <p>Upload</p> }));
vi.mock("./GuaranteeAds", () => ({ GuaranteeAd: () => null }));
const data = vi.hoisted(() => ({ now: {} as object }));
vi.mock("./portalData", () => ({ usePortalData: () => data.now }));

import { PRO_WORDS } from "@/lib/pro-guarantee/words";
import { Guarantee } from "./SettingsGuarantee";

afterEach(cleanup);
const inDays = (n: number) => new Date(Date.now() + n * 864e5).toISOString();
const on = (days: number | null) => ({
  planId: "practice",
  proGuarantee: { covered: true, standing: { phase: "no-start" } },
  ...(days === null ? {} : { cohortOpens: { at: inDays(days) } }),
});

it("asks for the score report only where the guarantee can be reached", () => {
  data.now = on(null);
  render(<Guarantee plan="practice" />);
  expect(screen.getByText("Upload")).toBeInTheDocument();
  cleanup();
  data.now = on(30);
  render(<Guarantee plan="practice" />);
  expect(screen.queryByText("Upload")).toBeNull();
  expect(screen.getByText(PRO_WORDS.cohortFirst)).toBeInTheDocument();
});
