// @vitest-environment jsdom

// What a parent saves in Account is still there when Account is opened again, disconnecting one child leaves the
// open one open, and a message in Chat is never drawn twice or lost.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const actions = vi.hoisted(() => ({
  chooseMailAction: vi.fn(),
  openBillingAction: vi.fn(),
  saveAlertsAction: vi.fn(),
  saveDailyEmailAction: vi.fn(),
  sendMessageAction: vi.fn(),
  markReadAction: vi.fn(async () => ({ ok: false })),
}));
const disconnect = vi.hoisted(() => vi.fn());
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: () => {}, refresh: () => {} }),
}));
vi.mock("@clerk/nextjs", () => ({
  useAuth: () => ({ isLoaded: true, isSignedIn: false, userId: null }),
  useUser: () => ({ isLoaded: true, isSignedIn: false, user: null }),
  useClerk: () => ({ signOut: async () => {} }),
}));
vi.mock("next/font/local", () => ({
  default: () => ({ className: "", variable: "", style: { fontFamily: "" } }),
}));
vi.mock("../actions", () => actions);
vi.mock("../invite-actions", () => ({
  cancelStudentInviteAction: vi.fn(),
  makeStudentInviteAction: vi.fn(),
  disconnectStudentAction: disconnect,
}));
vi.mock("@/app/dashboard/student/_portal/billing/OwnBilling", () => ({ OwnBilling: () => null }));
vi.mock("@/components/portal-kit/You", () => ({ You: () => null }));

import { sampleView } from "@/app/dev/parent/samples";
import type { ChildView } from "@/lib/parent/view";
import { Account } from "./Account";
import { Chat } from "./Chat";
import { Ctx, type ParentPortal } from "./context";

beforeAll(() => {
  Element.prototype.scrollTo = () => {};
});
beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

const base = sampleView("private", undefined);
const portal = (over: Partial<ParentPortal> = {}): ParentPortal => ({
  ...{ data: base, child: base.child, rail: true, still: true, dark: true },
  ...{ setDark: () => {}, go: () => {}, ask: () => {}, say: () => {}, refresh: () => {} },
  ...over,
});
const settled = () => act(async () => void (await Promise.resolve()));

describe("Account", () => {
  it("reads the page again after each choice is saved, and not when it was not", async () => {
    const refresh = vi.fn();
    render(
      <Ctx.Provider value={portal({ refresh })}>
        <Account />
      </Ctx.Provider>
    );
    const press = async (name: string | RegExp) => {
      fireEvent.click(screen.getAllByRole("switch", { name })[0]);
      await settled();
    };
    actions.saveAlertsAction.mockResolvedValueOnce({ ok: false, text: "No" });
    await press("Alert when homework is late");
    expect(refresh).toHaveBeenCalledTimes(0);
    for (const save of [
      actions.saveAlertsAction,
      actions.saveDailyEmailAction,
      actions.chooseMailAction,
    ])
      save.mockResolvedValue({ ok: true, text: "Saved" });
    await press("Alert when homework is late");
    expect(refresh).toHaveBeenCalledTimes(1);
    await press("Daily email");
    expect(refresh).toHaveBeenCalledTimes(2);
    await press(/^Email: /);
    expect(refresh).toHaveBeenCalledTimes(3);
  });

  it("keeps the open child open when another is disconnected", async () => {
    disconnect.mockResolvedValue({ ok: true, text: "Disconnected" });
    const kid = (id: string, name: string) => ({
      ...{ id, name, firstName: name, hours: "closed" as const },
    });
    const children = [kid("nora", "Nora"), kid("theo", "Theo"), kid("omar", "Omar")];
    const child = { ...base.child!, id: "theo" };
    window.history.replaceState(null, "", "/dashboard/parent?child=theo&page=account");
    render(
      <Ctx.Provider value={portal({ data: { ...base, children, child }, child })}>
        <Account />
      </Ctx.Provider>
    );
    const cut = async (nth: number) => {
      fireEvent.click(screen.getAllByRole("button", { name: /^Disconnect / })[nth]);
      // Keep, then the Disconnect that does it
      const keep = screen.getByRole("button", { name: "Keep" });
      expect(document.activeElement).toBe(keep);
      fireEvent.click(keep.nextElementSibling!);
      await settled();
    };
    await cut(2);
    expect(disconnect).toHaveBeenLastCalledWith("omar");
    expect(window.location.search).toBe("?child=theo&page=account");
    await cut(1);
    expect(window.location.search).toBe("?page=account");
  });
});

describe("Chat", () => {
  const page = (child: ChildView) => (
    <Ctx.Provider value={portal({ child })}>
      <Chat />
    </Ctx.Provider>
  );
  const box = () => screen.getByRole<HTMLTextAreaElement>("textbox");
  const write = (value: string) => fireEvent.change(box(), { target: { value } });

  it("takes its own copy away once the page is read again, also when nothing new was kept", async () => {
    actions.sendMessageAction.mockResolvedValue({ ok: true, text: "Sent" });
    const child = { ...base.child!, letters: [], thread: [] };
    const { rerender } = render(page(child));
    write("Same words");
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    await settled();
    expect(screen.getByText("Same words")).toBeTruthy();
    rerender(page({ ...child }));
    expect(screen.queryByText("Same words")).toBeNull();
  });

  it("never cuts a long message: the whole of it is tried, and the answer says it is too long", async () => {
    const long = "word ".repeat(1000).trim();
    actions.sendMessageAction.mockResolvedValue({
      ok: false,
      text: "Keep it under 4,000 characters.",
    });
    render(
      <Ctx.Provider value={portal()}>
        <Chat />
      </Ctx.Provider>
    );
    const box = () => screen.getByPlaceholderText<HTMLTextAreaElement>(/^Write to/);
    // a box with a limit drops the end of pasted words without a sign
    expect(box().maxLength).toBe(-1);
    fireEvent.change(box(), { target: { value: long } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    await settled();
    expect(actions.sendMessageAction.mock.calls[0][0]).toMatchObject({ body: long });
    expect(screen.getByRole("alert").textContent).toBe("Keep it under 4,000 characters.");
    expect(box().value).toBe(long);
  });

  it("keeps an unsent message while another child is looked at, and shows it under no other", () => {
    const at = (id: string) => page({ ...base.child!, id, letters: [], thread: [] });
    const first = render(at("one"));
    write("About the first");
    first.unmount();
    const second = render(at("two"));
    expect(box().value).toBe("");
    second.unmount();
    render(at("one"));
    expect(box().value).toBe("About the first");
  });

  it("keeps what was typed while a message failed to send", async () => {
    let answer = (_: unknown) => {};
    actions.sendMessageAction.mockReturnValue(new Promise((r) => (answer = r)));
    render(page({ ...base.child!, letters: [], thread: [] }));
    write("First");
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    write("Second");
    await act(async () => answer({ ok: false, text: "No" }));
    expect(box().value).toBe("First\nSecond");
  });
});
