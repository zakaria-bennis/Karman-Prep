// @vitest-environment jsdom
// The portal's today: the signed-in student's day as the server read it for this request, else
// today in Central at the moment asked; never a constant fixed when the module loaded.
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import type { PortalData } from "@/lib/portal/data";
import { PortalDataProvider, useToday } from "./portalData";

const withDay = (today: string) =>
  function Wrap({ children }: { children: ReactNode }) {
    const data = { student: { today } } as unknown as PortalData;
    return <PortalDataProvider data={data}>{children}</PortalDataProvider>;
  };
const day = (d: Date) => d.toDateString();

afterEach(() => vi.useRealTimers());

describe("useToday", () => {
  it("is the student's own day from the server, from midnight", () => {
    vi.useFakeTimers({ toFake: ["Date"], now: Date.parse("2026-12-09T05:59:00Z") });
    const { result } = renderHook(useToday, { wrapper: withDay("2026-12-09") });
    expect(day(result.current)).toBe(new Date(2026, 11, 9).toDateString());
    expect(result.current.getHours()).toBe(0);
  });

  it("on the design page, today in Central at the moment asked, either side of midnight", () => {
    vi.useFakeTimers({ toFake: ["Date"], now: Date.parse("2026-12-09T05:59:00Z") }); // Dec 8, 23:59 CST
    expect(day(renderHook(useToday).result.current)).toBe(new Date(2026, 11, 8).toDateString());
    vi.setSystemTime(Date.parse("2026-12-09T06:01:00Z")); // Dec 9, 00:01 CST
    expect(day(renderHook(useToday).result.current)).toBe(new Date(2026, 11, 9).toDateString());
  });

  it("does not throw where the data has no student (the tutor chat passes an empty object)", () => {
    vi.useFakeTimers({ toFake: ["Date"], now: Date.parse("2026-12-09T18:00:00Z") });
    const Wrap = ({ children }: { children: ReactNode }) => (
      <PortalDataProvider data={{} as PortalData}>{children}</PortalDataProvider>
    );
    expect(day(renderHook(useToday, { wrapper: Wrap }).result.current)).toBe(
      new Date(2026, 11, 9).toDateString()
    );
  });
});
