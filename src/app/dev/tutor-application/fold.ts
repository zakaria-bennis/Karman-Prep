// Sending: the page itself is folded into the envelope it leaves in. Its two sides close over the middle like shutters,
// the bottom comes up, the corners of the top turn in behind it, the point comes down, and it rises off into the valley's
// sky. One movement, about four seconds, each fold beginning just before the last one ends. The pieces are copies of the
// page as it stands; the page is hidden under them. Each piece turns on its own hinge and changes from its front to its
// back when it is edge on, so nothing depends on how a browser sorts pieces in depth. With less motion there is no fold:
// the closed envelope shows for a moment, still.
const PAPER = "linear-gradient(165deg, #f0e4d8 0%, #ddccd0 60%, #c9b9cb 100%)";
const UNDER = "linear-gradient(180deg, #d8c6cd 0%, #e9dcd6 100%)";
const FLAP = "linear-gradient(180deg, #cfbdc8 0%, #f4e9dd 100%)";
const EASE = "cubic-bezier(0.45, 0, 0.2, 1)";

const box = (css: Partial<CSSStyleDeclaration>, ...inside: Node[]) => {
  const d = document.createElement("div");
  Object.assign(d.style, { position: "absolute", ...css });
  d.append(...inside);
  return d;
};
const px = (n: number) => `${n}px`;

export async function foldAndSend(page: HTMLElement, calm: boolean): Promise<void> {
  const r = page.getBoundingClientRect();
  // a wide page closes its sides first; a phone's narrow one is already the width of its envelope
  const wide = r.width > 620;
  const w = wide ? r.width / 2 : r.width;
  const x0 = (r.width - w) / 2;
  const body = wide ? r.height * 0.39 : Math.min(r.height * 0.39, w * 0.7);
  const low = wide ? body * 0.96 : body;
  const top = r.height - body - low;
  const point = Math.min(body * 0.66, top);

  const host = box({
    position: "fixed",
    zIndex: "50",
    left: px(r.left),
    top: px(r.top),
    width: px(r.width),
    height: px(r.height),
    pointerEvents: "none",
  });
  host.setAttribute("aria-hidden", "true");
  // beside the page and not on the body, so the copies keep the page's own colors
  const beside = page.closest("[data-at]") ?? document.body;
  const hide = () => Object.assign(page.style, { visibility: "hidden", opacity: "0" });

  const env = { left: px(x0), top: px(top), width: px(w), height: px(body), borderRadius: "6px" };
  if (calm) {
    const flat = box({
      ...env,
      background: PAPER,
      boxShadow: "0 30px 60px -30px rgb(10 8 24 / 0.8)",
    });
    flat.append(
      box(
        { inset: "0", filter: "drop-shadow(0 2px 5px rgb(30 18 44 / 0.4))" },
        box({ inset: "0", clipPath: `polygon(0 0, 100% 0, 50% ${px(point)})`, background: FLAP })
      )
    );
    host.append(flat);
    hide();
    beside.append(host);
    await flat.animate(
      [{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 1, offset: 0.75 }, { opacity: 0 }],
      1500
    ).finished;
    host.remove();
    return;
  }

  /** The part of the page that lies at (x, y), on one sheet: the page is panes, and it gathers before it folds. */
  const print = (x: number, y: number, pw: number, ph: number) => {
    const copy = page.cloneNode(true) as HTMLElement;
    copy.querySelectorAll("[id]").forEach((e) => e.removeAttribute("id"));
    copy.inert = true;
    copy.dataset.print = "";
    Object.assign(copy.style, {
      position: "absolute",
      left: px(-x),
      top: px(-y),
      width: px(r.width),
      height: px(r.height),
      minHeight: "0",
      margin: "0",
    });
    const ground = box({ inset: "0", background: "var(--sheet)" });
    ground.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, fill: "both" });
    return box(
      { left: "0", top: "0", width: px(pw), height: px(ph), overflow: "hidden" },
      ground,
      copy
    );
  };
  const paper = (background: string) => box({ inset: "0", background });
  /** Turns a piece on its hinge, and shows its back from the moment it is edge on. */
  const turn = (
    el: HTMLElement,
    front: HTMLElement,
    back: HTMLElement,
    axis: "X" | "Y",
    deg: number,
    delay: number,
    ms: number
  ) => {
    const t = { delay, duration: ms, fill: "both" as const, easing: EASE };
    const swap = { delay, duration: ms, fill: "both" as const, easing: EASE };
    el.animate(
      [
        { transform: `perspective(1700px) rotate${axis}(0deg)` },
        { transform: `perspective(1700px) rotate${axis}(${deg}deg)` },
      ],
      t
    );
    front.animate(
      [{ opacity: 1 }, { opacity: 1, offset: 0.5 }, { opacity: 0, offset: 0.5 }, { opacity: 0 }],
      swap
    );
    back.animate(
      [{ opacity: 0 }, { opacity: 0, offset: 0.5 }, { opacity: 1, offset: 0.5 }, { opacity: 1 }],
      swap
    );
    // it darkens as it leans away from the light
    const dark = box({ inset: "0", background: "#140f24" });
    dark.animate([{ opacity: 0 }, { opacity: 0.42, offset: 0.5 }, { opacity: 0 }], t);
    front.append(dark);
    back.append(dark.cloneNode());
    (back.lastChild as HTMLElement).animate(
      [{ opacity: 0.4 }, { opacity: 0.4, offset: 0.5 }, { opacity: 0 }],
      t
    );
    el.append(front, back);
  };

  const T = wide
    ? { side: 240, up: 1010, taper: 1330, flap: 1700, go: 2560 }
    : { side: 0, up: 260, taper: 620, flap: 960, go: 1840 };
  const sheet = box({ inset: "0", transformOrigin: `50% ${px(top + body / 2)}` });
  host.append(sheet);

  // the three parts of the envelope, one over the other: the middle, the bottom, the point
  const part = (y: number, h: number, origin: string) =>
    box({ left: px(x0), top: px(y), width: px(w), height: px(h), transformOrigin: origin });
  const mid = part(top, body, "50% 50%");
  const foot = part(top + body, low, "50% 0%");
  const head = part(0, top, "50% 100%");
  // the head is longer than the point it is folded to; what is over goes in behind with the corners
  const tip = `polygon(50% ${px(top - point)}, 50% ${px(top - point)}, 100% 100%, 0 100%)`;
  const headFront = wide ? paper(PAPER) : print(x0, 0, w, top);
  const headBack = paper(FLAP);
  headBack.style.clipPath = tip;
  headFront.animate([{ clipPath: "polygon(0 0, 100% 0, 100% 100%, 0 100%)" }, { clipPath: tip }], {
    delay: T.taper,
    duration: 440,
    easing: EASE,
    fill: "both",
  });
  mid.append(wide ? paper(PAPER) : print(x0, top, w, body));
  turn(
    foot,
    wide ? paper(PAPER) : print(x0, top + body, w, low),
    paper(UNDER),
    "X",
    180,
    T.up,
    680
  );
  turn(head, headFront, headBack, "X", -180, T.flap, 700);
  head.animate(
    [
      { filter: "drop-shadow(0 0 0 rgb(30 18 44 / 0))" },
      { filter: "drop-shadow(0 -2px 4px rgb(30 18 44 / 0.45))" },
    ],
    { delay: T.flap + 420, duration: 280, fill: "both" }
  );
  const plain = [mid, foot, head];

  if (wide) {
    // the page whole: its middle, and a door on each side of it. When both are shut only the paper shows, and the
    // envelope's three parts take over from it
    const center = print(x0, 0, w, r.height);
    center.style.left = px(x0);
    const doors = ([-1, 1] as const).map((side) => {
      const door = box({
        left: px(side < 0 ? 0 : x0 + w),
        top: "0",
        width: px(x0),
        height: px(r.height),
        transformOrigin: side < 0 ? "100% 50%" : "0% 50%",
      });
      turn(
        door,
        print(side < 0 ? 0 : x0 + w, 0, x0, r.height),
        paper(PAPER),
        "Y",
        side * -180,
        T.side + (side > 0 ? 80 : 0),
        760
      );
      return door;
    });
    const over = { delay: T.up, duration: 1, fill: "both" as const };
    for (const el of plain) el.style.visibility = "hidden";
    for (const el of plain) el.animate([{ visibility: "hidden" }, { visibility: "visible" }], over);
    for (const el of [center, ...doors]) el.animate([{ opacity: 1 }, { opacity: 0 }], over);
    sheet.append(center, ...doors);
  }
  sheet.append(...plain);
  hide();
  beside.append(host);

  // it draws in a little as it closes, rests a moment, then goes up and away, smaller as it goes
  const all = T.go + 1350;
  const rise = -(r.top + top + body) - 60;
  await sheet.animate(
    [
      { transform: "none", easing: "cubic-bezier(0.4, 0, 0.3, 1)" },
      {
        transform: "translate(0, 0) scale(0.9) rotate(0deg)",
        offset: T.flap / all,
        easing: "linear",
      },
      {
        transform: "translate(0, 0) scale(0.9) rotate(0deg)",
        offset: T.go / all,
        easing: "cubic-bezier(0.6, 0, 0.7, 0.55)",
      },
      {
        transform: `translate(${px(r.width * 0.05)}, ${px(rise * 0.4)}) scale(0.62) rotate(-4deg)`,
        offset: (T.go + 850) / all,
        easing: "cubic-bezier(0.3, 0.45, 0.7, 1)",
      },
      { transform: `translate(${px(r.width * 0.12)}, ${px(rise)}) scale(0.3) rotate(-7deg)` },
    ],
    { duration: all, fill: "both" }
  ).finished;
  host.remove();
}
