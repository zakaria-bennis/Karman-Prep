import { writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import type { Browser, CDPSession, Page, TestInfo } from "@playwright/test";

// A page that stops answering (its main thread busy for minutes) has stalled four CI runs on
// 2026-12-09: PR 596's end screens, PR 606's dark quiz after a resize to 1440 x 900, and likely
// PR 603's and 609's. The founder's pencil "would not draw" on a MacBook the same evening. This
// helper turns such a stall into a fast failure that says what the main thread was doing.
//
// watchPage() starts, for the whole test:
//   - a Chrome trace of the renderer (the browser process collects it, so it can still be read
//     when the page's main thread is stuck);
//   - a V8 CPU profile (the inspector can interrupt a script that never returns);
//   - in the page, a heartbeat every 100 ms and the long animation frames, with the scripts and
//     the style and layout time in each;
//   - the console.
// step() runs one step within a time limit. When the step runs out, or fails while the page no
// longer answers, everything above goes to test-results/<test>/stuck-page/ (uploaded by the E2E
// workflow on failure) and a short summary is printed into the job's log, so the cause is
// readable even if the artifact is lost.

const TRACE_CATEGORIES = [
  "devtools.timeline",
  "disabled-by-default-devtools.timeline",
  "disabled-by-default-devtools.timeline.frame",
  "blink.user_timing",
  "cc",
  "gpu",
  "toplevel",
  "v8.execute",
  "renderer.scheduler",
];

/** In the page: a heartbeat (a gap means the main thread was busy) and the long frames. */
const BEAT = () => {
  type Beat = {
    last: number;
    gaps: [number, number][];
    frames: unknown[];
  };
  const w = window as unknown as { __kpBeat?: Beat };
  if (w.__kpBeat) return;
  const b: Beat = { last: performance.now(), gaps: [], frames: [] };
  w.__kpBeat = b;
  setInterval(() => {
    const now = performance.now();
    if (now - b.last > 400) b.gaps.push([Math.round(b.last), Math.round(now - b.last)]);
    if (b.gaps.length > 200) b.gaps.splice(0, 100);
    b.last = now;
  }, 100);
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries() as unknown as {
        startTime: number;
        duration: number;
        blockingDuration?: number;
        renderStart?: number;
        styleAndLayoutStart?: number;
        scripts?: {
          invoker: string;
          sourceURL: string;
          sourceFunctionName: string;
          duration: number;
          forcedStyleAndLayoutDuration: number;
        }[];
      }[]) {
        b.frames.push({
          start: Math.round(e.startTime),
          duration: Math.round(e.duration),
          blocking: Math.round(e.blockingDuration ?? 0),
          styleAndLayout:
            e.styleAndLayoutStart != null
              ? Math.round(e.startTime + e.duration - e.styleAndLayoutStart)
              : null,
          scripts: (e.scripts ?? []).slice(0, 6).map((s) => ({
            invoker: s.invoker,
            fn: s.sourceFunctionName,
            url: s.sourceURL.split("/").slice(-2).join("/"),
            ms: Math.round(s.duration),
            forcedLayoutMs: Math.round(s.forcedStyleAndLayoutDuration),
          })),
        });
        if (b.frames.length > 200) b.frames.splice(0, 100);
      }
    }).observe({ type: "long-animation-frame", buffered: true });
  } catch {
    // an engine without long animation frames still has the heartbeat
  }
};

export type Watch = {
  page: Page;
  browser: Browser | null;
  cdp: CDPSession | null;
  /** the browser's own CDP session, recording the trace in a ring (the newest events kept) */
  tracer: CDPSession | null;
  console: string[];
  context: string;
  tracing: boolean;
  caught: boolean;
};

function within<T>(promise: Promise<T>, ms: number): Promise<T | "late"> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<"late">((done) => (timer = setTimeout(() => done("late"), ms)));
  return Promise.race([promise, late]).finally(() => clearTimeout(timer));
}

/** Whether the page still answers a script within 3 s. */
export async function answering(page: Page): Promise<boolean> {
  const done = await within(
    page
      .evaluate(() => document.readyState)
      .then(
        () => true,
        () => false
      ),
    3000
  );
  return done === true;
}

export async function watchPage(page: Page): Promise<Watch> {
  const w: Watch = {
    page,
    browser: page.context().browser(),
    cdp: null,
    tracer: null,
    console: [],
    context: "",
    tracing: false,
    caught: false,
  };
  const stamp = () => new Date().toISOString().slice(11, 23);
  page.on("console", (m) => {
    w.console.push(`${stamp()} ${m.type()}: ${m.text().slice(0, 400)}`);
    if (w.console.length > 400) w.console.splice(0, 200);
  });
  page.on("pageerror", (e) => w.console.push(`${stamp()} pageerror: ${e.message.slice(0, 400)}`));
  page.on("crash", () => w.console.push(`${stamp()} the page crashed`));
  await page.addInitScript(BEAT);
  await page.evaluate(BEAT).catch(() => undefined);
  try {
    w.cdp = await page.context().newCDPSession(page);
    await w.cdp.send("Profiler.enable");
    await w.cdp.send("Profiler.setSamplingInterval", { interval: 1000 });
    await w.cdp.send("Profiler.start");
  } catch {
    w.cdp = null;
  }
  if (w.browser) {
    try {
      w.tracer = await w.browser.newBrowserCDPSession();
      await w.tracer.send("Tracing.start", {
        transferMode: "ReturnAsStream",
        traceConfig: {
          recordMode: "recordContinuously",
          includedCategories: TRACE_CATEGORIES,
          traceBufferSizeInKb: 120_000,
        },
      } as never);
      w.tracing = true;
    } catch {
      // another trace is running in this browser: the profile and the probes still work
      w.tracer = null;
    }
  }
  return w;
}

/** Ends the watch without keeping anything (a test that passed). */
export async function releaseWatch(w: Watch) {
  if (w.tracing) await within(endTrace(w), 20_000).catch(() => undefined);
  w.tracing = false;
  await w.tracer?.detach().catch(() => undefined);
  w.tracer = null;
  if (w.cdp) await within(w.cdp.send("Profiler.stop"), 5000).catch(() => undefined);
  await w.cdp?.detach().catch(() => undefined);
  w.cdp = null;
}

/** Ends the trace and reads it back from the browser. */
async function endTrace(w: Watch): Promise<Buffer> {
  const t = w.tracer!;
  w.tracing = false;
  const done = new Promise<string>((resolve) =>
    t.once("Tracing.tracingComplete", (e: { stream?: string }) => resolve(e.stream ?? ""))
  );
  await t.send("Tracing.end");
  const stream = await done;
  const chunks: Buffer[] = [];
  for (;;) {
    const r = (await t.send("IO.read", { handle: stream, size: 1 << 20 })) as {
      data: string;
      eof: boolean;
      base64Encoded?: boolean;
    };
    chunks.push(Buffer.from(r.data, r.base64Encoded ? "base64" : "utf8"));
    if (r.eof) break;
  }
  await t.send("IO.close", { handle: stream }).catch(() => undefined);
  return Buffer.concat(chunks);
}

/** What is on screen, noted before each step (a stuck page cannot be asked afterwards). */
async function note(w: Watch, what: string) {
  const size = w.page.viewportSize();
  const on = await within(
    w.page
      .evaluate(() => {
        const q = document.querySelector(
          "[data-quiz-frame]:not([data-exiting]) [data-ink-block='stem']"
        );
        const shell = document.querySelector("[data-quiz-shell]");
        const tools = shell
          ? ["data-pencil", "data-highlighter", "data-masked", "data-drawing", "data-pinched"]
              .filter((a) => shell.hasAttribute(a))
              .join(" ")
          : "no quiz";
        return `${(q?.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 90)} [${tools}]`;
      })
      .catch(() => "(not readable)"),
    2000
  );
  w.context = `${what} at ${size?.width}x${size?.height} on ${w.page.url().replace(/^https?:\/\/[^/]+/, "")}: ${
    on === "late" ? "(page did not answer)" : on
  }`;
}

type Slice = { name: string; ts: number; dur: number; pid: number; tid: number; args?: unknown };

/** The trace, read: how busy each thread was in the last 25 s, what the renderer's main thread
 *  spent that time on (self time by event), and its longest single task. */
function readTrace(json: string): string[] {
  let events: (Slice & { ph: string; args?: { name?: string } })[];
  try {
    const parsed = JSON.parse(json);
    events = Array.isArray(parsed) ? parsed : (parsed.traceEvents ?? []);
  } catch {
    return ["the trace could not be read"];
  }
  const names = new Map<string, string>();
  for (const e of events)
    if (e.ph === "M" && e.name === "thread_name")
      names.set(`${e.pid}:${e.tid}`, e.args?.name ?? "");
  const slices = events.filter((e) => e.ph === "X" && typeof e.dur === "number");
  if (!slices.length) return ["the trace holds no timed events"];
  // a loop, not Math.max(...): a long trace holds more events than a call can take as arguments
  let end = 0;
  for (const e of slices) end = Math.max(end, e.ts + e.dur);
  const from = end - 25_000_000;
  const byThread = new Map<string, Slice[]>();
  for (const e of slices) {
    if (e.ts + e.dur < from) continue;
    const key = `${e.pid}:${e.tid}`;
    (byThread.get(key) ?? byThread.set(key, []).get(key)!).push(e);
  }
  const out: string[] = [];
  const busy: [string, number][] = [];
  for (const [key, list] of byThread) {
    list.sort((a, b) => a.ts - b.ts || b.dur - a.dur);
    let total = 0;
    let reach = 0;
    for (const e of list) {
      const s = Math.max(e.ts, from, reach);
      const f = e.ts + e.dur;
      if (f > s) total += f - s;
      reach = Math.max(reach, f);
    }
    busy.push([`${names.get(key) ?? "?"} (${key})`, total / 1000]);
  }
  busy.sort((a, b) => b[1] - a[1]);
  out.push("busy ms per thread, last 25 s of the trace:");
  for (const [n, ms] of busy.slice(0, 10)) out.push(`  ${Math.round(ms)}  ${n}`);
  for (const [key, list] of byThread) {
    if (names.get(key) !== "CrRendererMain") continue;
    const self = new Map<string, number>();
    const stack: { e: Slice; child: number }[] = [];
    const close = (until: number) => {
      while (
        stack.length &&
        stack[stack.length - 1].e.ts + stack[stack.length - 1].e.dur <= until
      ) {
        const top = stack.pop()!;
        self.set(top.e.name, (self.get(top.e.name) ?? 0) + top.e.dur - top.child);
        if (stack.length) stack[stack.length - 1].child += top.e.dur;
      }
    };
    for (const e of list) {
      close(e.ts);
      stack.push({ e, child: 0 });
    }
    close(Infinity);
    const top = [...self].sort((a, b) => b[1] - a[1]).slice(0, 12);
    const longest = list.reduce((a, b) => (b.dur > a.dur ? b : a));
    out.push(`renderer main thread ${key}: self ms by event, last 25 s:`);
    for (const [n, us] of top) out.push(`  ${Math.round(us / 1000)}  ${n}`);
    out.push(
      `  longest: ${longest.name} ${Math.round(longest.dur / 1000)} ms ${JSON.stringify(longest.args ?? {}).slice(0, 300)}`
    );
  }
  return out;
}

type ProfileNode = {
  id: number;
  callFrame: { functionName: string; url: string; lineNumber: number };
};

/** The CPU profile, read: the functions with the most self time in its last 25 s. */
function readProfile(profile: {
  nodes: ProfileNode[];
  samples?: number[];
  timeDeltas?: number[];
}): string[] {
  const samples = profile.samples ?? [];
  const deltas = profile.timeDeltas ?? [];
  if (!samples.length) return ["the CPU profile holds no samples"];
  const byId = new Map(profile.nodes.map((n) => [n.id, n]));
  const at: number[] = [];
  let t = 0;
  for (const d of deltas) at.push((t += d));
  const from = t - 25_000_000;
  const self = new Map<string, number>();
  for (let i = 0; i < samples.length; i++) {
    if (at[i] < from) continue;
    const f = byId.get(samples[i])?.callFrame;
    const name = f
      ? `${f.functionName || "(anonymous)"} ${f.url.split("/").slice(-2).join("/")}:${f.lineNumber + 1}`
      : "?";
    self.set(name, (self.get(name) ?? 0) + (deltas[i + 1] ?? 1000));
  }
  return [
    "JavaScript self ms by function, last 25 s of the CPU profile:",
    ...[...self]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 12)
      .map(([n, us]) => `  ${Math.round(us / 1000)}  ${n}`),
  ];
}

/** Keeps the evidence of a stuck page and returns its summary. */
export async function keepEvidence(w: Watch, info: TestInfo, why: string): Promise<string> {
  if (w.caught) return "";
  w.caught = true;
  const dir = info.outputPath("stuck-page");
  await mkdir(dir, { recursive: true });
  const lines = [`stuck page: ${why}`, `on screen before the step: ${w.context}`];
  const alive = await answering(w.page);
  lines.push(alive ? "the page answers again now" : "the page still does not answer");

  if (w.cdp) {
    const stopped = await within(w.cdp.send("Profiler.stop"), 15_000).catch(() => "late" as const);
    if (stopped !== "late" && stopped && "profile" in stopped) {
      await writeFile(path.join(dir, "main-thread.cpuprofile"), JSON.stringify(stopped.profile));
      lines.push(...readProfile(stopped.profile as Parameters<typeof readProfile>[0]));
    } else lines.push("the CPU profile could not be stopped (no script ran, or the page is gone)");
  }
  if (w.tracing && w.tracer) {
    const buf = await within(endTrace(w), 30_000).catch(() => "late" as const);
    if (buf !== "late") {
      await writeFile(path.join(dir, "chrome-trace.json"), buf);
      lines.push(...readTrace(buf.toString("utf8")));
    } else lines.push("the trace could not be collected within 30 s");
  }
  if (alive) {
    const beat = await within(
      w.page.evaluate(() => (window as unknown as { __kpBeat?: unknown }).__kpBeat ?? null),
      3000
    ).catch(() => null);
    if (beat && beat !== "late") {
      await writeFile(path.join(dir, "page-probes.json"), JSON.stringify(beat, null, 1));
      const b = beat as { gaps: [number, number][]; frames: { duration: number }[] };
      const worst = [...b.gaps].sort((x, y) => y[1] - x[1])[0];
      lines.push(
        `heartbeat: ${b.gaps.length} gaps over 400 ms; the longest ${worst ? `${worst[1]} ms at ${worst[0]} ms` : "none"}`
      );
      const long = [...b.frames].sort((x, y) => y.duration - x.duration).slice(0, 3);
      for (const f of long) lines.push(`  long frame: ${JSON.stringify(f).slice(0, 400)}`);
    }
  }
  await writeFile(path.join(dir, "console.txt"), w.console.join("\n"));
  lines.push(
    `console: ${w.console.length} lines kept; the last:`,
    ...w.console.slice(-5).map((l) => `  ${l}`)
  );
  const summary = lines.join("\n");
  await writeFile(path.join(dir, "summary.txt"), summary);
  await info.attach("stuck-page summary", { body: summary, contentType: "text/plain" });
  console.log(`\n----- ${info.title} -----\n${summary}\n-----`);
  return summary;
}

/** One step of a test, within `ms`. A step that runs out, or fails while the page no longer
 *  answers, keeps the evidence and fails with what the main thread was doing. */
export async function step<T>(
  w: Watch,
  info: TestInfo,
  what: string,
  action: () => Promise<T>,
  ms = 20_000
): Promise<T> {
  await note(w, what);
  let result: T | "late";
  try {
    result = await within(action(), ms);
  } catch (error) {
    if (!w.caught && !(await answering(w.page))) {
      const summary = await keepEvidence(w, info, `${what} failed and the page stopped answering`);
      throw new Error(`${what}: the page stopped answering.\n${summary}`, { cause: error });
    }
    throw error;
  }
  if (result === "late") {
    const summary = await keepEvidence(w, info, `${what} did not finish within ${ms / 1000} s`);
    throw new Error(`${what} did not finish within ${ms / 1000} s.\n${summary}`);
  }
  return result;
}
