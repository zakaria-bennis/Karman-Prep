// @vitest-environment jsdom
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PortalData } from "@/lib/portal/data";

const marks = vi.hoisted(() => vi.fn());
vi.mock("@/app/admin/generated/actions", () => ({ generatedMarks: marks }));

const { PortalDataProvider } = await import("../portalData");
const { takeNew, useGenerated } = await import("./useGenerated");

const inPortal = (data: Partial<PortalData>) =>
  function Wrapper({ children }: { children: ReactNode }) {
    return <PortalDataProvider data={data as PortalData}>{children}</PortalDataProvider>;
  };

beforeEach(() => {
  vi.clearAllMocks();
  marks.mockResolvedValue([]);
});

describe("the admin's Generated mark", () => {
  it("is never asked for in a student's portal", () => {
    renderHook(() => useGenerated("a,b"), { wrapper: inPortal({ generatedAdmin: null }) });
    expect(marks).not.toHaveBeenCalled();
  });
  it("asks about each question once, as an endless run adds them", async () => {
    marks.mockImplementation(async ({ questionIds }: { questionIds: string[] }) =>
      questionIds.filter((id) => id === "b")
    );
    const { result, rerender } = renderHook(({ ids }) => useGenerated(ids), {
      initialProps: { ids: "a" },
      wrapper: inPortal({ generatedAdmin: { counts: {} } as PortalData["generatedAdmin"] }),
    });
    rerender({ ids: "a,b" });
    rerender({ ids: "a,b" });
    await waitFor(() => expect(result.current).toEqual({ b: true }));
    expect(marks.mock.calls.map(([input]) => input.questionIds)).toEqual([["a"], ["b"]]);
  });
  it("still asks outside the portal, where nothing says who is looking", () => {
    renderHook(() => useGenerated("a"));
    expect(marks).toHaveBeenCalledOnce();
  });
  it("takes only ids not asked about yet", () => {
    const asked = new Set(["a"]);
    expect(takeNew(asked, "a,b,b,,c")).toEqual(["b", "c"]);
    expect([...asked]).toEqual(["a", "b", "c"]);
    expect(takeNew(asked, "")).toEqual([]);
  });
});
