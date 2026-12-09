#!/usr/bin/env node
// What a pinch costs Safari, measured in the iOS Simulator (pinch-memory work, 2026-12-08: the
// founder pinched a quiz on his iPhone and Safari reloaded the tab).
//
// Prints the memory of the booted Simulator's Safari web processes (each tab's
// com.apple.WebKit.WebContent and the shared com.apple.WebKit.GPU), read with macOS `footprint`:
// the process footprint, and the layer memory (IOSurface: the tiles Safari paints the page into,
// which is what grows when a page is pinched bigger), split into dirty and reclaimable.
//
// Read the numbers as growth, never as the phone's limit. Simulator processes are Mac processes on
// the Mac's memory and graphics. In the Simulator nearly all layer memory is listed as reclaimable
// and left out of the footprint, so a pinch there never comes near a kill; on a phone the same
// layers count against the tab. Proof of a fix needs the phone (Web Inspector, Timelines, Memory).
//
//   node scripts/dev/pinch-footprint.mjs [--url <url>] [--udid <udid>] [--label <name>]
//                                        [--watch <seconds>] [--json]
//
//   --url     opens the address in the Simulator's Safari first (then waits 8 s to settle)
//   --label   a name for the row (rest, pinched 2.5x, ...)
//   --watch   samples once a second for this long and keeps the highest of each: pinch meanwhile
//             (Option-drag in the Simulator). Layer memory keeps climbing for several seconds after
//             a pinch settles, so watch at least 20 s.
//
// A fair comparison starts Safari's graphics process fresh each time (it keeps a pool of layers
// from earlier pages): quit Safari in the Simulator, open the page, wait 30 s, measure at rest, pinch,
// measure again with --watch 20. Runs of the same page differed by up to 200 MB pinched.
//
// Baseline numbers are in the pinch-memory pull request's description; compare against them.
import { execFileSync } from "node:child_process";

const args = process.argv.slice(2);
const opt = (name) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const sh = (cmd, list) => execFileSync(cmd, list, { encoding: "utf8", maxBuffer: 64 << 20 });

function bootedUdid() {
  const want = opt("udid");
  if (want) return want;
  const booted = JSON.parse(sh("xcrun", ["simctl", "list", "devices", "booted", "-j"]));
  const all = Object.values(booted.devices).flat();
  if (!all.length) throw new Error("No Simulator is booted.");
  if (all.length > 1)
    console.error(`Several are booted; measuring ${all[0].name}. Pass --udid to choose.`);
  return all[0].udid;
}

/** The device's WebKit processes: its launchd_sim is the parent of each. */
function webkitProcesses(udid) {
  const rows = sh("ps", ["-ax", "-o", "pid=,ppid=,command="])
    .split("\n")
    .map((l) => l.trim().match(/^(\d+)\s+(\d+)\s+(.*)$/))
    .filter(Boolean)
    .map(([, pid, ppid, command]) => ({ pid: +pid, ppid: +ppid, command }));
  const launchd = rows.find((r) => r.command.startsWith("launchd_sim") && r.command.includes(udid));
  if (!launchd) throw new Error(`No launchd_sim for ${udid}.`);
  return rows
    .filter((r) => r.ppid === launchd.pid)
    .map((r) => ({
      ...r,
      // the path has spaces in it (".../iOS 27.0.simruntime/..."): match the binary's own name
      name: r.command.match(/\/(com\.apple\.WebKit\.(?:WebContent|GPU))(?:\s|$)/)?.[1] ?? "",
    }))
    .filter((r) => r.name);
}

const MB = { B: 1 / 1048576, KB: 1 / 1024, MB: 1, GB: 1024 };
const toMB = (n, unit) => +n * (MB[unit] ?? 0);

/** Footprint now and its peak, and the graphics lines, in MB. */
function measure(pid) {
  let out;
  try {
    out = sh("footprint", [String(pid)]);
  } catch {
    return null; // the process went away
  }
  const line = (re) => {
    const m = out.match(re);
    return m ? +toMB(m[1], m[2]).toFixed(1) : 0;
  };
  /* layer and canvas memory (IOSurface): footprint counts it as reclaimable, so it is left out of
     phys_footprint, but it is the part that grows when the page is pinched */
  let dirty = 0;
  let reclaimable = 0;
  for (const m of out.matchAll(
    /^\s*([\d.]+)\s+(B|KB|MB|GB)\s+([\d.]+)\s+(B|KB|MB|GB)\s+([\d.]+)\s+(B|KB|MB|GB)\s+\d+\s+IOSurface\s*$/gm
  )) {
    dirty += toMB(m[1], m[2]) + toMB(m[3], m[4]);
    reclaimable += toMB(m[5], m[6]);
  }
  return {
    now: line(/phys_footprint:\s+([\d.]+)\s+(B|KB|MB|GB)/),
    peak: line(/phys_footprint_peak:\s+([\d.]+)\s+(B|KB|MB|GB)/),
    surfaces: +(dirty + reclaimable).toFixed(1),
    dirty: +dirty.toFixed(1),
  };
}

const udid = bootedUdid();
const url = opt("url");
if (url) {
  sh("xcrun", ["simctl", "openurl", udid, url]);
  await new Promise((r) => setTimeout(r, 8000));
}
const label = opt("label") ?? "now";
const watch = Number(opt("watch") ?? 0);

const procs = webkitProcesses(udid);
if (!procs.length) throw new Error("No Safari web process is running on that Simulator.");
const best = new Map();
const deadline = Date.now() + watch * 1000;
do {
  for (const p of procs) {
    const m = measure(p.pid);
    if (!m) continue;
    const was = best.get(p.pid);
    best.set(p.pid, {
      now: m.now,
      max: Math.max(was?.max ?? 0, m.now),
      peak: m.peak,
      surfaces: Math.max(was?.surfaces ?? 0, m.surfaces),
      dirty: Math.max(was?.dirty ?? 0, m.dirty),
    });
  }
  if (Date.now() < deadline) await new Promise((r) => setTimeout(r, 1000));
} while (Date.now() < deadline);

const rows = procs
  .filter((p) => best.has(p.pid))
  .map((p) => ({
    label,
    process: p.name.replace("com.apple.WebKit.", ""),
    pid: p.pid,
    ...best.get(p.pid),
  }));
if (args.includes("--json")) console.log(JSON.stringify(rows));
else
  for (const r of rows)
    console.log(
      `${r.label.padEnd(14)} ${r.process.padEnd(11)} pid ${String(r.pid).padEnd(6)} ` +
        `footprint ${r.now} MB (max ${r.max}, lifetime peak ${r.peak})  ` +
        `layers ${r.surfaces} MB (dirty ${r.dirty})`
    );
