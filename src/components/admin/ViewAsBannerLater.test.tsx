// @vitest-environment jsdom

// The admin's "view as" notice off the portals: asked for in the browser, only once someone is signed in,
// and never where the portal's own layout draws it on the server.
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const page = vi.hoisted(() => ({ path: "/pricing", signedIn: true as boolean | undefined }));
vi.mock("next/navigation", () => ({ usePathname: () => page.path }));
vi.mock("@clerk/nextjs", () => ({ useAuth: () => ({ isSignedIn: page.signedIn }) }));
vi.mock("./ImpersonationBanner", () => ({
  default: ({ role, userName }: { role: string; userName?: string | null }) => (
    <div role="status">
      Admin viewing as {userName} {role}
    </div>
  ),
}));

import ViewAsBannerLater from "./ViewAsBannerLater";

const fetchMock = vi.fn();

async function draw() {
  render(<ViewAsBannerLater />);
  await act(async () => {});
  await act(async () => {});
}

beforeEach(() => {
  page.path = "/pricing";
  page.signedIn = true;
  fetchMock.mockReset();
  fetchMock.mockResolvedValue({
    ok: true,
    json: async () => ({ viewAs: { role: "student", userName: "Mid Student" } }),
  });
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("ViewAsBannerLater", () => {
  it("shows a real admin's notice on a public page", async () => {
    await draw();
    expect(fetchMock).toHaveBeenCalledWith("/api/view-as", expect.anything());
    expect(screen.getByRole("status").textContent).toContain("Mid Student");
  });

  it("asks nothing for a signed-out visitor", async () => {
    page.signedIn = false;
    await draw();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("asks nothing while sign-in is still loading", async () => {
    page.signedIn = undefined;
    await draw();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("leaves the portals to the notice their layouts draw", async () => {
    for (const path of ["/dashboard/student", "/learn/practice", "/admin/people", "/school"]) {
      page.path = path;
      await draw();
      cleanup();
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("shows nothing when the server says there is no notice", async () => {
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ viewAs: null }) });
    await draw();
    expect(screen.queryByRole("status")).toBeNull();
  });
});
