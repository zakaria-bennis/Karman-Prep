// ============================================================
// patch-cf-worker — runs after `opennextjs-cloudflare build` to
// inject a `scheduled` handler into .open-next/worker.js so
// Cloudflare Worker cron triggers reach our /api routes.
//
// Why a patch and not a wrapper file:
//   The OpenNext-generated worker.js contains relative imports
//   (./server-functions/default/handler.mjs etc.) that wrangler
//   resolves at deploy time. A wrapper file at the repo root
//   that imports worker.js makes esbuild re-resolve those
//   relative paths against the wrapper's location, which breaks
//   the build with "Could not resolve …/server-functions/…".
//   Patching worker.js in-place avoids that resolver shift.
//
// What it adds: a scheduled() handler on the default export.
// The handler dispatches by event.cron (the schedule string from
// wrangler.toml [triggers].crons) to a route + method + Bearer
// CRON_SECRET, invoking the existing fetch handler in-process.
//
// Idempotent — if the patch is already applied, it's a no-op.
//
// It also fails the build if any source map (*.map) is left under
// .open-next/assets: those files are served publicly, and Sentry
// deletes the browser maps after upload (next.config.mjs).
// ============================================================

import { readdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { latin1Worker } from "./latin1-worker.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// scripts/build/ → repo root is two parents up.
const WORKER_PATH = path.resolve(__dirname, "..", "..", ".open-next", "worker.js");
const OPEN_NEXT_DIR = path.resolve(__dirname, "..", "..", ".open-next");
const ASSETS_DIR = path.join(OPEN_NEXT_DIR, "assets");

const PATCH_MARKER = "// __KARMANPREP_CRON_PATCH__";

const SCHEDULED_HANDLER = `
${PATCH_MARKER}
// Cron dispatch — added by scripts/patch-cf-worker.mjs.
// Maps wrangler.toml [triggers].crons schedule strings to routes
// and invokes the fetch handler above in-process (no network hop).
const __KARMAN_CRON_ROUTES = {
    "0 6 * * *":    { path: "/api/cron/sync-sat-dates",         method: "GET"  },
    "*/2 * * * *":  { path: "/api/cron/retry-failed-emails",    method: "POST" },
    "0 14 * * *":   { path: "/api/cron/cohort-setup-reminder",  method: "POST" },
};

const __karmanScheduledHandler = async (event, env, ctx) => {
    const route = __KARMAN_CRON_ROUTES[event.cron];
    if (!route) {
        console.warn("[cron] no handler registered for schedule \\"" + event.cron + "\\"");
        return;
    }
    if (!env.CRON_SECRET) {
        console.error("[cron " + event.cron + "] CRON_SECRET not set; skipping " + route.path);
        return;
    }
    const host = (env.NEXT_PUBLIC_APP_URL || "https://karmanprep.com").replace(/\\/$/, "");
    const req = new Request(host + route.path, {
        method: route.method,
        headers: { Authorization: "Bearer " + env.CRON_SECRET },
    });
    ctx.waitUntil(
        Promise.resolve(__karmanDefaultExport.fetch(req, env, ctx))
            .then(async (res) => {
                const body = await res.text().catch(() => "");
                if (!res.ok) {
                    console.error("[cron " + event.cron + "] " + route.path + " -> " + res.status + ": " + body.slice(0, 500));
                } else {
                    console.log("[cron " + event.cron + "] " + route.path + " -> " + res.status);
                }
            })
            .catch((err) => {
                console.error("[cron " + event.cron + "] " + route.path + " threw: " + (err && err.message ? err.message : err));
            })
    );
};
`;

/** Fail the build if a source map would be served publicly. */
async function assertNoPublicSourceMaps() {
    let entries;
    try {
        entries = await readdir(ASSETS_DIR, { recursive: true });
    } catch (err) {
        console.error("[patch-cf-worker] cannot read " + ASSETS_DIR + ": " + err.message);
        process.exit(1);
    }
    const maps = entries.filter((name) => name.endsWith(".map"));
    if (maps.length > 0) {
        console.error("[patch-cf-worker] " + maps.length + " source map(s) left in " + ASSETS_DIR + ", e.g. " + maps.slice(0, 5).join(", "));
        console.error("[patch-cf-worker] source maps must not be served; check sourcemaps in next.config.mjs.");
        process.exit(1);
    }
}

async function main() {
    await assertNoPublicSourceMaps();

    // One byte per character for the whole Worker script (see latin1-worker.mjs).
    const rewritten = await latin1Worker(OPEN_NEXT_DIR);
    console.log("[patch-cf-worker] wrote " + rewritten + " server file(s) without characters above U+00FF");

    let src;
    try {
        src = await readFile(WORKER_PATH, "utf-8");
    } catch (err) {
        console.error("[patch-cf-worker] cannot read " + WORKER_PATH + ": " + err.message);
        console.error("[patch-cf-worker] run `opennextjs-cloudflare build` first.");
        process.exit(1);
    }

    if (src.includes(PATCH_MARKER)) {
        console.log("[patch-cf-worker] already patched — no-op.");
        return;
    }

    // The file ends with:
    //     export default {
    //         async fetch(request, env, ctx) { ... },
    //     };
    //
    // We need to:
    //   1. Capture the default-export object so we can reference it
    //      from the scheduled handler (so `this` style isn't required).
    //   2. Re-export it WITH a scheduled handler attached.
    //
    // Strategy: replace `export default {` with `const __karmanDefaultExport = {`
    // and append a new `export default { ...__karmanDefaultExport, scheduled }`.
    const exportPattern = /export default \{/;
    if (!exportPattern.test(src)) {
        console.error("[patch-cf-worker] unexpected worker.js shape — no `export default {` found.");
        process.exit(1);
    }

    let patched = src.replace(exportPattern, "const __karmanDefaultExport = {");

    // Append: scheduled handler + final default export.
    patched += SCHEDULED_HANDLER;
    patched += "\nexport default { fetch: __karmanDefaultExport.fetch, scheduled: __karmanScheduledHandler };\n";

    await writeFile(WORKER_PATH, patched, "utf-8");
    console.log("[patch-cf-worker] injected scheduled handler into " + WORKER_PATH);
}

main().catch((err) => {
    console.error(err);
    process.exit(1);
});
