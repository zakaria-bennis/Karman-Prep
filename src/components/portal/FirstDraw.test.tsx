// @vitest-environment jsdom
import { act } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { FirstDraw, useDrawable, useOwnClock } from "./FirstDraw";

const AT = "2027-01-06T02:30:00Z";

function Page({ anyScreen }: { anyScreen?: boolean }) {
  const drawn = useDrawable(anyScreen);
  const clock = useOwnClock();
  return <p>{drawn ? clock.at(AT).toLocaleTimeString("en-US", { hour: "numeric" }) : "waits"}</p>;
}
const server = (phone: boolean, zone: string | null, anyScreen?: boolean) => {
  // a server has no window, and the page asks
  vi.stubGlobal("window", undefined);
  try {
    return renderToString(
      <FirstDraw phone={phone} zone={zone}>
        <Page anyScreen={anyScreen} />
      </FirstDraw>
    );
  } finally {
    vi.unstubAllGlobals();
  }
};

describe("what the server draws of a page with the owner's times on it", () => {
  it("is the whole page on a phone, on the owner's own clock", () => {
    expect(server(true, "Asia/Kolkata")).toContain("8 AM");
  });
  it("waits on a computer, whose form it cannot know, unless the page is the same on both", () => {
    expect(server(false, "Asia/Kolkata")).toContain("waits");
    expect(server(false, "Asia/Kolkata", true)).toContain("8 AM");
  });
  it("waits where no time zone is known, and where nothing says what screen it is", () => {
    expect(server(true, null)).toContain("waits");
    expect(renderToString(<Page anyScreen />)).toContain("waits");
  });
  it("is taken over word for word, and then follows the device's clock", async () => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    const box = document.createElement("div");
    box.innerHTML = server(true, "Asia/Kolkata");
    const wrong = vi.fn();
    await act(async () => {
      hydrateRoot(
        box,
        <FirstDraw phone zone="Asia/Kolkata">
          <Page />
        </FirstDraw>,
        { onRecoverableError: wrong }
      );
    });
    expect(wrong).not.toHaveBeenCalled();
    expect(box.textContent).toBe(new Date(AT).toLocaleTimeString("en-US", { hour: "numeric" }));
  });
  it("hides its words on a device in another zone, until they are that device's own", async () => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    const waits = () => document.getElementById("kp-other-zone");
    const visit = (kept: string) => {
      const box = document.createElement("div");
      box.innerHTML = server(true, kept);
      new Function(box.querySelector("script")!.textContent!)();
      return box;
    };
    visit(Intl.DateTimeFormat().resolvedOptions().timeZone);
    expect(waits()).toBeNull();

    const box = visit("Pacific/Kiritimati");
    expect(waits()?.textContent).toContain("main[data-hours]{visibility:hidden}");
    await act(async () => {
      hydrateRoot(
        box,
        <FirstDraw phone zone="Pacific/Kiritimati">
          <Page />
        </FirstDraw>
      );
    });
    expect(waits()).toBeNull();
    expect(box.querySelector("p")?.textContent).toBe(
      new Date(AT).toLocaleTimeString("en-US", { hour: "numeric" })
    );
  });
});
