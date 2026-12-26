// The phone bar turning (moreBar.ts, StudentNav.tsx), watched frame by frame (2026-12-09). On the
// Cohort, Pro and Private menus the bar holds more than five, and pressing More slides the strip
// along: More is carried from the right end to the left, growing from a fifth of the bar to a
// quarter, while the lit glass grows from the page's place to More's. Both ride the same spring
// with the same wait, so they travel together.
//
// The server draws the pictures in shares of the bar (an offset counted in the picture's own width),
// and those widths change as the bar turns: a picture still placed in shares would bend off its
// straight path, as far as a twentieth of the bar at mid-turn. Once the bar has measured itself its
// pictures are placed in pixels, as the glass is. So, at every frame of the turn:
//   - More's left edge is on the straight line from where it was to where it comes to rest, at the
//     point its own width says the turn has reached (2 px or less off it);
//   - the glass is as wide as More was, is or will be two frames either side (3 px or less off it): the
//     two springs may start a frame or two apart, and on a slow runner one frame is a third of the turn
//     (2026-12-16: frames 70 ms apart, 6.6 px, where a quicker run read 0; one frame either side still
//     read 5.1 and 5.8 px on three branches that do not touch the bar).
// At least one frame must fall mid-turn (a quarter to three quarters of the way), or nothing was
// watched. A slow runner can draw nothing for the whole turn (2026-12-23: 0 frames mid-turn, where every
// other run of the same bar read some), so a turn nobody saw is watched again, up to three times.
// So is a turn where the glass and More came apart: on a runner that stutters the two springs can start a
// long frame apart (2026-12-24: 5.2 px, frames 40 ms apart, on a branch that does not touch the bar). A
// real fault is in every turn, so it still fails.
//
// Signed in as the invented Cohort student, dev_seed_student_stuck, at 390 x 844 (touch), with motion
// on. Nothing is saved and no question text is read.
import { expect, test } from "@playwright/test";

test.describe.configure({ retries: 0 });
// one sign-in, then a press and 1.5 s of frames, at most three times: seconds. 90 s is the most it may
// take, and every wait inside has its own shorter limit
test.setTimeout(90_000);

type Box = { x: number; w: number };
type Frame = { t: number; more: Box; lens: Box };

test("the phone bar's pictures turn on the glass's straight path", async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    // the suite asks for reduced motion (playwright.config.ts), which turns the bar at once: this
    // test watches the turn itself
    reducedMotion: "no-preference",
  });
  const page = await context.newPage();
  await page.goto("/dev/as?who=dev_seed_student_stuck&to=/dashboard/student", { timeout: 30_000 });
  // a first build of the portal under next dev takes about 20 s on a CI runner
  await expect(page).toHaveURL(/\/dashboard\/student/, { timeout: 30_000 });
  const bar = page.locator('nav[aria-label="Portal"] ul[data-placed]');
  const settled = async () => {
    await expect(bar).toHaveCount(1, { timeout: 20_000 });
    await expect(bar.getByRole("button", { name: "More" })).toBeVisible();
    await page.waitForLoadState("networkidle", { timeout: 5_000 }).catch(() => {});
    await page.waitForTimeout(1000);
  };

  const watch = () =>
    page.evaluate(async () => {
      const ul = document.querySelector('nav[aria-label="Portal"] ul[data-placed]')!;
      const lens = ul.querySelector(":scope > li:not([data-item])")!;
      const press = ul.querySelector<HTMLButtonElement>('button[aria-label="More"]')!;
      const more = press.closest("li")!;
      const box = (el: Element) => {
        const r = el.getBoundingClientRect();
        return { x: r.x, w: r.width };
      };
      const start = { more: box(more), lens: box(lens) };
      const frames: { t: number; more: Box; lens: Box }[] = [];
      press.click();
      const t0 = performance.now();
      // frames for 1.5 s; a page that draws no frames (hidden) still ends after 3 s
      await new Promise<void>((done) => {
        setTimeout(done, 3000);
        const tick = () => {
          frames.push({ t: Math.round(performance.now() - t0), more: box(more), lens: box(lens) });
          if (performance.now() - t0 < 1500) requestAnimationFrame(tick);
          else done();
        };
        requestAnimationFrame(tick);
      });
      return { start, frames, width: ul.getBoundingClientRect().width };
    });
  type Run = Awaited<ReturnType<typeof watch>>;
  /** How far the glass is, at frame i, outside the widths More passes through from two frames before to two
   *  after. */
  const apartAt = (frames: Omit<Frame, "t">[], i: number) => {
    const near = frames.slice(Math.max(0, i - 2), i + 3).map((n) => n.more.w);
    return Math.max(0, Math.min(...near) - frames[i].lens.w, frames[i].lens.w - Math.max(...near));
  };
  const together = (r: Run) => r.frames.every((_, i) => apartAt(r.frames, i) <= 3);
  const halfway = (r: Run) => {
    const from = r.start.more.w;
    const grown = r.frames.at(-1)!.more.w - from;
    return r.frames.some((f) => {
      const s = grown ? (f.more.w - from) / grown : 1;
      return s >= 0.25 && s <= 0.75;
    });
  };
  await settled();
  let run = await watch();
  for (let turn = 2; turn <= 3 && !(halfway(run) && together(run)); turn++) {
    const why = halfway(run) ? "the glass and More came apart" : "no frame drawn mid-turn";
    console.log(`[bar-turn] ${why}; watching turn ${turn}`);
    await page.reload({ timeout: 30_000 });
    await settled();
    run = await watch();
  }
  await context.close();

  const { start, frames, width } = run as {
    start: Omit<Frame, "t">;
    frames: Frame[];
    width: number;
  };
  const end = frames.at(-1)!;
  const grow = end.more.w - start.more.w;
  const seen = frames.map((f, i) => {
    // how far the turn has come, by More's own width
    const s = grow ? (f.more.w - start.more.w) / grow : 1;
    const line = start.more.x + s * (end.more.x - start.more.x);
    return { t: f.t, s, off: f.more.x - line, apart: apartAt(frames, i) };
  });
  const mid = seen.filter((f) => f.s >= 0.25 && f.s <= 0.75);
  const worst = (k: "off" | "apart") => Math.max(0, ...seen.map((f) => Math.abs(f[k])));

  console.log(
    `[bar-turn] bar ${width.toFixed(1)} px; More ${JSON.stringify(start.more)} -> ${JSON.stringify(end.more)}; ` +
      `glass ${JSON.stringify(start.lens)} -> ${JSON.stringify(end.lens)}\n` +
      `  ${frames.length} frames, ${mid.length} mid-turn; off the straight path at most ` +
      `${worst("off").toFixed(2)} px, glass and More apart at most ${worst("apart").toFixed(2)} px` +
      seen
        .filter((f) => f.s > 0.02 && f.s < 0.98)
        .map(
          (f) =>
            `\n    ${f.t} ms: ${(f.s * 100).toFixed(0)}% of the way, off ${f.off.toFixed(2)} px, apart ${f.apart.toFixed(2)} px`
        )
        .join("")
  );

  // the turn really happened: More went from the right end to the left, and grew
  expect(end.more.x, "More at the left end after the turn").toBeLessThan(start.more.x - width / 2);
  expect(grow, "More grew as the bar turned").toBeGreaterThan(1);
  expect(mid.length, "frames watched mid-turn").toBeGreaterThan(0);
  for (const f of mid) {
    expect.soft(Math.abs(f.off), `More off its straight path at ${f.t} ms`).toBeLessThanOrEqual(2);
  }
  expect.soft(worst("off"), "More off its straight path, any frame").toBeLessThanOrEqual(2);
  expect.soft(worst("apart"), "the glass and More travel together").toBeLessThanOrEqual(3);
});
