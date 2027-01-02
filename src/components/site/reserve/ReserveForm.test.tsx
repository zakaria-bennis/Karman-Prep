// @vitest-environment jsdom
// Where Reserve opens for a signed-in student whose answers are all known but the SAT: the saved SAT
// picks the cohort only when it is that very SAT (year and day), never by month name alone; a passed
// saved date picks nothing, so the date question is asked.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderToString } from "react-dom/server";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const m = vi.hoisted(() => ({ track: vi.fn() }));
vi.mock("@/app/(site)/reserve/actions", () => ({
  payForSeat: vi.fn(),
  saveEmail: vi.fn(),
  saveNames: vi.fn(),
}));
vi.mock("@/lib/analytics/client", () => ({ track: m.track }));
vi.mock("./RolePictures", () => ({ ParentPicture: () => null, StudentPicture: () => null }));

import ReserveForm, { type ReserveOpen } from "./ReserveForm";
import { payForSeat, saveEmail, saveNames } from "@/app/(site)/reserve/actions";
import { RESERVE } from "@/lib/marketing/reserve-copy";
import { openPrograms } from "@/lib/reserve/programs";

const NOW = new Date("2026-12-10T18:00:00Z"); // the May 2027 cohort is open
const open = {
  id: "11111111-1111-4111-8111-111111111111",
  who: "student" as const,
  email: "dad@example.com",
  name: "Sam Doe",
  student: "Maya",
  phone: "5551234567",
  program: "",
};
/** The step the form opened on (its first form_step view). */
const firstStep = (satDate: string) => {
  render(
    <ReserveForm
      programs={openPrograms(NOW)}
      me={{ who: "student", firstName: "Maya", fullName: "Maya Doe", satDate }}
      open={open}
    />
  );
  return m.track.mock.calls.find(([, e]) => e.kind === "view")?.[1].step;
};

beforeEach(() => {
  window.sessionStorage.clear();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  window.localStorage.clear();
  m.track.mockClear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("the SAT already saved on the account", () => {
  it("the May 2027 SAT itself places the student in the May 2027 cohort: no date question", () => {
    expect(openPrograms(NOW).map((p) => p.satDate)).toContain("2027-05-01");
    expect(firstStep("2027-05-01")).toBe("pay");
  });

  it("a passed March 2026 SAT places no one: the date question is asked", () => {
    expect(firstStep("2026-03-14")).toBe("date");
  });

  it("a different day in the same month places no one either", () => {
    expect(firstStep("2027-03-13")).toBe("date");
  });
});

describe("the cohort above the ways to pay", () => {
  it("is named by its SAT and its start week, as on Pricing", () => {
    // the May SAT's cohort starts in March, so "the May cohort" would read as a May start
    const { container } = render(
      <ReserveForm
        programs={openPrograms(NOW)}
        me={{ who: "student", firstName: "Maya", fullName: "Maya Doe", satDate: "2027-05-01" }}
        open={open}
      />
    );
    expect(container.querySelector(".rs-chosen")?.textContent).toContain(
      "The May 1 SAT. Classes start the week of March 1."
    );
  });
});

describe("a save that never reaches the server", () => {
  it("shows the form's own line and keeps the form, where it used to put up the error screen", async () => {
    // a dropped connection: the server action's request rejects instead of answering
    vi.mocked(payForSeat).mockRejectedValueOnce(new TypeError("Failed to fetch"));
    render(
      <ReserveForm
        programs={openPrograms(NOW)}
        me={{ who: "student", firstName: "Maya", fullName: "Maya Doe", satDate: "2027-05-01" }}
        open={open}
      />
    );
    const choice = document.querySelector<HTMLInputElement>('input[name="pay"]');
    expect(choice).not.toBeNull();
    fireEvent.click(choice!);
    await waitFor(() => expect(screen.getByRole("alert").textContent).toBe(RESERVE.errors.server));
    expect(payForSeat).toHaveBeenCalledTimes(1);
    // still on the form: the payment choices are there to try again
    expect(document.querySelector('input[name="pay"]')).not.toBeNull();
  });
});

describe("the choices from a keyboard", () => {
  const program = () => [...document.querySelectorAll<HTMLInputElement>('input[name="program"]')];
  const pay = () => [...document.querySelectorAll<HTMLInputElement>('input[name="pay"]')];
  /** An arrow key on a set of radio buttons: the browser picks the next one while the key is down. */
  const arrowTo = (from: HTMLInputElement, to: HTMLInputElement) => {
    fireEvent.keyDown(from, { key: "ArrowDown" });
    fireEvent.click(to);
    fireEvent.keyUp(to, { key: "ArrowDown" });
  };
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

  it("walks the SATs with the arrows, and goes on only when one is confirmed", async () => {
    firstStep("");
    arrowTo(program()[0], program()[1]);
    await wait(350);
    expect(program()[1].checked).toBe(true); // still the same question
    fireEvent.keyDown(program()[1], { key: "Enter" });
    await wait(350);
    expect(screen.getByRole("heading").textContent).toBe(RESERVE.pay.headline);
    expect(screen.getByText(/The June 5 SAT\. Classes start the week of April 5\./)).toBeTruthy();
  });

  it("keeps the class picked here in the address, which Back from the payment page opens again", () => {
    window.history.replaceState(null, "", `/reserve?sat=${openPrograms(NOW)[0].id}`);
    firstStep("");
    fireEvent.keyDown(program()[1], { key: "Enter" });
    expect(new URLSearchParams(window.location.search).get("sat")).toBe(openPrograms(NOW)[1].id);
    fireEvent.click(program().at(-1)!);
    expect(new URLSearchParams(window.location.search).get("sat")).toBeNull();
  });

  it("takes Enter on a choice not picked yet, as a tap", async () => {
    vi.mocked(payForSeat).mockClear();
    vi.mocked(payForSeat).mockResolvedValue({ ok: false, error: "server" });
    firstStep("2027-05-01");
    fireEvent.keyDown(pay()[0], { key: "Enter" });
    await waitFor(() => expect(payForSeat).toHaveBeenCalledTimes(1));
    expect(vi.mocked(payForSeat).mock.calls[0][0]).toMatchObject({ payment: "full" });
  });

  it("never opens the payment page from an arrow key", async () => {
    vi.mocked(payForSeat).mockClear();
    vi.mocked(payForSeat).mockResolvedValue({ ok: false, error: "server" });
    firstStep("2027-05-01");
    arrowTo(pay()[0], pay()[1]);
    await wait(300);
    expect(payForSeat).not.toHaveBeenCalled();
    // Space on the one already picked: a browser sends the key and no click
    fireEvent.keyDown(pay()[1], { key: " " });
    await waitFor(() => expect(payForSeat).toHaveBeenCalledTimes(1));
    expect(vi.mocked(payForSeat).mock.calls[0][0]).toMatchObject({ payment: "installments" });
  });
});

describe("a student's name the server would not save", () => {
  it("goes back to that question with a kind line, by who is filling it in", async () => {
    vi.mocked(saveEmail).mockResolvedValue({ ok: true, id: open.id });
    for (const [me, line] of [
      // the account's own name, never asked for until now
      [{ who: "student", firstName: "Maya", fullName: "Maya Doe", satDate: "" }, "student"],
      [{ who: "parent", firstName: "", fullName: "", satDate: "" }, "parent"],
    ] as const) {
      vi.mocked(saveNames).mockResolvedValueOnce({ ok: false, error: "name" });
      render(<ReserveForm programs={openPrograms(NOW)} me={me} open={null} />);
      const type = (label: RegExp, value: string) =>
        fireEvent.change(screen.getByLabelText(label), { target: { value } });
      const go = () => fireEvent.click(screen.getByRole("button", { name: RESERVE.next }));
      if (line === "student") type(/parent's email/i, "dad@example.com");
      else type(/first name/i, "Rude");
      go();
      await waitFor(() => screen.getByLabelText(/mobile phone/i));
      type(/full name/i, "Sam Doe");
      type(/mobile phone/i, "5551234567");
      go();
      await waitFor(() =>
        expect(screen.getByRole("alert").textContent).toBe(RESERVE.errors.realName[line])
      );
      expect(screen.getByLabelText(/first name/i)).toBeTruthy();
      cleanup();
      window.localStorage.clear();
    }
  });
});

describe("the step count", () => {
  const fresh = { who: null, firstName: "", fullName: "", satDate: "" };
  const count = () => document.querySelector(".rs-count")?.textContent;
  const type = (label: RegExp, value: string) =>
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  const go = () => fireEvent.click(screen.getByRole("button", { name: RESERVE.next }));

  it("opens on the cohort picked on Pricing, over the date the student gave", () => {
    const [first, second] = openPrograms(NOW);
    const seat = { ...open, program: first.id };
    render(
      <ReserveForm
        programs={openPrograms(NOW)}
        me={fresh}
        open={seat}
        picked={second.id}
        note="On its way."
      />
    );
    expect(document.body.textContent).toContain(`The ${second.sat} SAT`);
    expect(document.body.textContent).toContain("On its way.");
  });

  it("keeps one total from the first number to the payment, and after coming back from it", async () => {
    vi.mocked(saveEmail).mockResolvedValue({ ok: true, id: open.id });
    vi.mocked(saveNames).mockResolvedValue({ ok: true });
    render(<ReserveForm programs={openPrograms(NOW)} me={fresh} open={null} />);
    expect(count()).toBe(""); // how many there are depends on this answer
    fireEvent.click(screen.getByRole("button", { name: RESERVE.who.student }));
    expect(count()).toBe("Step 1 of 5");
    type(/parent's email/i, "dad@example.com");
    go();
    await waitFor(() => expect(count()).toBe("Step 2 of 5"));
    type(/your first name/i, "Maya");
    go();
    await waitFor(() => expect(count()).toBe("Step 3 of 5"));
    type(/full name/i, "Sam Doe");
    type(/mobile phone/i, "5551234567");
    go();
    await waitFor(() => expect(count()).toBe("Step 4 of 5"));
    fireEvent.click(document.querySelector('input[name="program"]')!);
    await waitFor(() => expect(count()).toBe("Step 5 of 5"));
    cleanup();
    // Back from the payment page: the same screen, with everything now answered
    const seat = { ...open, program: openPrograms(NOW)[0].id };
    render(<ReserveForm programs={openPrograms(NOW)} me={fresh} open={seat} />);
    expect(screen.getByRole("heading").textContent).toBe(RESERVE.pay.headline);
    expect(count()).toBe("Step 5 of 5");
  });

  it("is on the server's own drawing already, with the step the form opens on", () => {
    const html = renderToString(
      <ReserveForm
        programs={openPrograms(NOW)}
        me={{ who: "student", firstName: "Maya", fullName: "Maya Doe", satDate: "" }}
        open={null}
      />
    );
    expect(html).toContain(RESERVE.email.student.headline.replace("'", "&#x27;"));
    expect(html).not.toContain(RESERVE.who.headline.replace("'", "&#x27;"));
    expect(html).toContain("Step 1 of 4");
  });
});

describe("a name", () => {
  const atName = () =>
    render(
      <ReserveForm
        programs={openPrograms(NOW)}
        me={{ who: "parent", firstName: "", fullName: "", satDate: "" }}
        open={null}
      />
    );
  const first = () => screen.getByLabelText(RESERVE.names.parent.student) as HTMLInputElement;

  it("left empty is said to be missing, not mistyped", () => {
    atName();
    fireEvent.click(screen.getByRole("button", { name: RESERVE.next }));
    expect(screen.getByRole("alert").textContent).toBe(RESERVE.errors.noName);
  });

  it("keeps an iPhone's apostrophe, and the cursor where it was", () => {
    atName();
    first().focus();
    first().setRangeText("O\u2019Neil", 0, 0, "start");
    first().setSelectionRange(2, 2);
    fireEvent.input(first());
    expect(first().value).toBe("O'Neil");
    expect(first().selectionStart).toBe(2);
  });

  it("is left alone while an accent is being made, and tidied after", () => {
    atName();
    first().setRangeText("Jos\u00B4", 0, 0, "end");
    fireEvent.input(first(), { isComposing: true });
    expect(first().value).toBe("Jos\u00B4");
    first().setRangeText("Jos\u00E9", 0, 4, "end");
    fireEvent.compositionEnd(first());
    expect(first().value).toBe("Jos\u00E9");
  });
});

describe("a student account whose first name a seat cannot hold", () => {
  const nameField = (firstName: string) => {
    render(
      <ReserveForm
        programs={openPrograms(NOW)}
        me={{ who: "student", firstName, fullName: firstName, satDate: "" }}
        open={{ ...open, student: "" }}
      />
    );
    return document.querySelector('input[name="student"]');
  };

  it("is asked for the name, where every step used to be refused", () => {
    expect(nameField("Maya2")).not.toBeNull();
  });

  it("is not asked when only the apostrophe is an iPhone's", () => {
    expect(nameField("D\u2019Andre")).toBeNull();
  });
});

it("a parent coming back for a student with hours to use opens on the student, with the reason", () => {
  render(
    <ReserveForm
      programs={openPrograms(NOW)}
      me={{ who: "parent", firstName: "Sam", fullName: "Sam Doe", satDate: "2027-05-01" }}
      open={{ ...open, who: "parent", wait: "Maya has 4 left." }}
    />
  );
  expect(m.track.mock.calls.find(([, e]) => e.kind === "view")?.[1].step).toBe("student");
  expect(screen.getByRole("alert")).toHaveTextContent("Maya has 4 left.");
});

describe("when the payment page cannot open", () => {
  it("brings the reason into view: under the ways to pay it is past a phone's screen", async () => {
    vi.mocked(payForSeat).mockResolvedValueOnce({ ok: false, error: "server" });
    const shown: string[] = [];
    Element.prototype.scrollIntoView = function (this: Element) {
      shown.push(this.textContent ?? "");
    };
    firstStep("2027-05-01");
    fireEvent.click(screen.getByText(RESERVE.pay.full));
    expect(await screen.findByText(RESERVE.errors.server)).toBeInTheDocument();
    await waitFor(() => expect(shown).toContain(RESERVE.errors.server));
  });
});

it("says whose seat is being paid for, to a parent coming back to it, with a way to change it", () => {
  render(
    <ReserveForm
      programs={openPrograms(NOW)}
      me={{ who: "parent", firstName: "Sam", fullName: "Sam Doe", satDate: "2027-05-01" }}
      open={{ ...open, who: "parent" }}
    />
  );
  expect(screen.getByText("Maya's seat.")).toBeInTheDocument();
  fireEvent.click(screen.getAllByRole("button", { name: RESERVE.pay.change })[0]);
  expect(screen.getByRole("heading").textContent).toBe(RESERVE.names.parent.headline);
});

/** A parent's form on the student's name, as one account. */
const parentForm = (account = "user_a", program = "") =>
  render(
    <ReserveForm
      programs={openPrograms(NOW)}
      me={{ who: "parent", firstName: "", fullName: "", satDate: "", account }}
      open={{ ...open, who: "parent", name: "", student: "", phone: "", program }}
    />
  );
const nameField = () => document.getElementById("rs-student") as HTMLInputElement;

it("keeps a name typed and not saved yet through a reload, and never shows it to another account", () => {
  parentForm();
  fireEvent.change(nameField(), { target: { value: "Maya" } });
  cleanup();
  parentForm();
  expect(nameField()).toHaveValue("Maya");
  cleanup();
  parentForm("user_b");
  expect(nameField()).toHaveValue("");
});

it("opens on the class picked last, over the one the reservation still has", () => {
  const [first, second] = openPrograms(NOW);
  const seat = { ...open, program: first.id };
  const me = { who: "student" as const, firstName: "Maya", fullName: "Maya Doe", satDate: "" };
  const shown = () =>
    document.querySelector(".rs-card, .rs")?.textContent ?? document.body.textContent;
  render(<ReserveForm programs={openPrograms(NOW)} me={{ ...me, account: "a" }} open={seat} />);
  const before = shown();
  cleanup();
  localStorage.setItem("karman-class:a", JSON.stringify({ program: second.id }));
  render(<ReserveForm programs={openPrograms(NOW)} me={{ ...me, account: "a" }} open={seat} />);
  expect(shown()).not.toBe(before);
});

it("the second half of a double tap on the first question is not a press of Back", () => {
  render(
    <ReserveForm
      programs={openPrograms(NOW)}
      me={{ who: null, firstName: "", fullName: "", satDate: "" }}
      open={null}
    />
  );
  fireEvent.click(screen.getByText(RESERVE.who.parent));
  fireEvent.click(screen.getByText(RESERVE.back));
  expect(nameField()).toBeInTheDocument();
  vi.setSystemTime(new Date(NOW.getTime() + 1000));
  fireEvent.click(screen.getByText(RESERVE.back));
  expect(nameField()).toBeNull();
});

it('a slip on "who is this" can be put right after a reload: Back leads to the question', () => {
  localStorage.setItem("karman:known", JSON.stringify({ role: "parent" }));
  render(
    <ReserveForm
      programs={openPrograms(NOW)}
      me={{ who: null, firstName: "", fullName: "", satDate: "" }}
      open={null}
    />
  );
  vi.setSystemTime(new Date(Date.now() + 1000));
  fireEvent.click(screen.getByText(RESERVE.back));
  expect(screen.getByText(RESERVE.who.student)).toBeInTheDocument();
});

it("a student's account that said \"I'm a parent\" can still say otherwise after a reload", async () => {
  localStorage.setItem("karman:known", JSON.stringify({ role: "parent" }));
  vi.mocked(saveEmail).mockResolvedValue({ ok: false, error: "role" } as never);
  render(
    <ReserveForm
      programs={openPrograms(NOW)}
      me={{ who: null, firstName: "", fullName: "", satDate: "" }}
      open={null}
    />
  );
  fireEvent.change(nameField(), { target: { value: "Maya" } });
  fireEvent.submit(nameField().form!);
  expect(await screen.findByText(RESERVE.errors.role)).toBeInTheDocument();
  expect(screen.getByText(RESERVE.who.student)).toBeInTheDocument();
});

it("a sign-in that ran out leads to sign in, and never blames the connection", async () => {
  vi.mocked(saveEmail).mockResolvedValue({ ok: false, error: "signedOut" } as never);
  const assign = vi.fn();
  vi.stubGlobal("location", { ...window.location, pathname: "/reserve", search: "?sat=x", assign });
  render(
    <ReserveForm
      programs={openPrograms(NOW)}
      me={{ who: "parent", firstName: "", fullName: "", satDate: "" }}
      open={null}
    />
  );
  fireEvent.change(nameField(), { target: { value: "Maya" } });
  fireEvent.submit(nameField().form!);
  await waitFor(() =>
    expect(assign).toHaveBeenCalledWith("/auth/sign-in?redirect_url=%2Freserve%3Fsat%3Dx")
  );
  expect(screen.queryByText(RESERVE.errors.server)).toBeNull();
  vi.unstubAllGlobals();
});

describe("whose name is where", () => {
  const form = (me: object, o: ReserveOpen | null) =>
    render(
      <ReserveForm
        programs={openPrograms(NOW)}
        me={{ who: null, firstName: "", fullName: "", satDate: "2027-05-01", ...me }}
        open={o}
      />
    );

  it("another child typed and not saved yet is asked about again after a reload, never the one before", () => {
    window.sessionStorage.setItem("karman-reserve:", JSON.stringify({ student: "Bo" }));
    form({ who: "parent", fullName: "Rosa Doe" }, { ...open, who: "parent" });
    expect(m.track.mock.calls.filter(([, e]) => e.kind === "view").at(-1)?.[1].step).toBe(
      "student"
    );
    expect(document.querySelector<HTMLInputElement>("#rs-student")?.value).toBe("Bo");
  });

  it("the account's own name leaves the box when the answer to who changes", () => {
    form({ firstName: "Sam", fullName: "Sam Doe" }, null);
    fireEvent.click(screen.getByRole("button", { name: RESERVE.who.student }));
    // past the moment in which Back takes a press for the second half of a double tap
    vi.setSystemTime(NOW.getTime() + 1000);
    fireEvent.click(screen.getByRole("button", { name: RESERVE.back }));
    fireEvent.click(screen.getByRole("button", { name: RESERVE.who.parent }));
    expect(document.querySelector<HTMLInputElement>("#rs-student")?.value).toBe("");
  });

  it("a name longer than a seat holds is asked for, not sent and refused", () => {
    const long = `${"Maximiliana".repeat(9)} Kons`;
    form({ who: "parent", fullName: long }, { ...open, who: "parent", name: "", phone: "" });
    expect(document.querySelector<HTMLInputElement>("#rs-name")?.value).toBe("");
  });
});
