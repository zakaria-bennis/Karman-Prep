// @vitest-environment jsdom
import { Suspense } from "react";
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { PortalData, SittingsRead } from "@/lib/portal/data";
import type { RealSitting } from "./mistakeLogData";
import {
  PortalDataProvider,
  useSittingsRead,
  useSittingsSoon,
  useStudentWithSittings,
} from "./portalData";
import { STUDENTS, type Student } from "./progressData";

const SITTING = { id: "s:1", asked: [] } as unknown as RealSitting;
const student: Student = { ...STUDENTS[Object.keys(STUDENTS)[0] as keyof typeof STUDENTS] };

/** The portal's data with only what these hooks read. */
const dataWith = (later?: Promise<SittingsRead>, own: Student = student) =>
  ({ student: own, ...(later ? { sittingsLater: later } : {}) }) as unknown as PortalData;

function Waits({ of }: { of: Student }) {
  const read = useSittingsRead();
  const whole = useStudentWithSittings(of);
  return (
    <p>
      {read?.failed ? "failed" : "read"} {whole.sittings ? whole.sittings.length : "none"}
    </p>
  );
}

function Soon() {
  const soon = useSittingsSoon();
  if (soon === "failed") return <p>did not load</p>;
  return (
    <p>{soon ? `soon ${soon.sittings.length}` : soon === null ? "on their way" : "no student"}</p>
  );
}

const show = (data: PortalData | null, child: React.ReactNode) =>
  render(
    <PortalDataProvider data={data}>
      <Suspense fallback={<p>waiting</p>}>{child}</Suspense>
    </PortalDataProvider>
  );

describe("the student's past sittings, which follow the first screen", () => {
  afterEach(cleanup);

  it("the Mistake Log waits under its fallback, then has them", async () => {
    let arrive!: (read: SittingsRead) => void;
    const later = new Promise<SittingsRead>((r) => (arrive = r));
    await act(async () => void show(dataWith(later), <Waits of={student} />));
    expect(screen.getByText("waiting")).toBeTruthy();
    await act(async () => arrive({ sittings: [SITTING, SITTING], failed: false }));
    expect(screen.getByText("read 2")).toBeTruthy();
  });

  it("a read that failed is told", async () => {
    const later = Promise.resolve({ sittings: [], failed: true });
    await act(async () => void show(dataWith(later), <Waits of={student} />));
    expect(await screen.findByText("failed 0")).toBeTruthy();
  });

  it("a page cut off before they came is told too, not thrown at the whole portal", async () => {
    const later = Promise.reject<SittingsRead>(new Error("Connection closed."));
    await act(async () => void show(dataWith(later), <Waits of={student} />));
    expect(await screen.findByText("failed 0")).toBeTruthy();
  });

  it("what the server streams is React's own promise, whose `then` returns nothing: the log still opens", async () => {
    const streamed = (from: Promise<SittingsRead>) =>
      ({
        then(done: (read: SittingsRead) => void, fail: (e: unknown) => void) {
          void from.then(done, fail);
        },
      }) as unknown as Promise<SittingsRead>;
    const came = streamed(Promise.resolve({ sittings: [SITTING], failed: false }));
    await act(async () => void show(dataWith(came), <Waits of={student} />));
    expect(await screen.findByText("read 1")).toBeTruthy();
    cleanup();
    const cut = streamed(Promise.reject(new Error("Connection closed.")));
    await act(async () => void show(dataWith(cut), <Waits of={student} />));
    expect(await screen.findByText("failed 0")).toBeTruthy();
  });

  it("a student who came with their sittings (a parent's or tutor's view) waits for nothing", async () => {
    const own = { ...student, sittings: [SITTING] };
    await act(async () => void show(dataWith(undefined, own), <Waits of={own} />));
    expect(screen.getByText("read 1")).toBeTruthy();
  });

  it("the design page's made-up student is left as it is", async () => {
    await act(async () => void show(null, <Waits of={student} />));
    expect(screen.getByText("read none")).toBeTruthy();
  });

  it("a screen with no fallback is told they are on their way, never that there are none", async () => {
    let arrive!: (read: SittingsRead) => void;
    const later = new Promise<SittingsRead>((r) => (arrive = r));
    await act(async () => void show(dataWith(later), <Soon />));
    expect(screen.getByText("on their way")).toBeTruthy();
    await act(async () => arrive({ sittings: [SITTING], failed: false }));
    expect(screen.getByText("soon 1")).toBeTruthy();
  });

  it("and stops waiting when they never come (the page was cut off)", async () => {
    await act(async () => void show(dataWith(Promise.reject(new Error("cut off"))), <Soon />));
    expect(await screen.findByText("did not load")).toBeTruthy();
  });

  it("and is told when the read failed, never that there are none", async () => {
    const later = Promise.resolve({ sittings: [], failed: true });
    await act(async () => void show(dataWith(later), <Soon />));
    expect(await screen.findByText("did not load")).toBeTruthy();
  });

  it("and has nothing to say on the design page", async () => {
    await act(async () => void show(null, <Soon />));
    expect(screen.getByText("no student")).toBeTruthy();
  });
});
