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
// It also answers 404 for the shared cache's path (/__kp-cache, src/lib/cache/shared.ts) before
// anything else in the Worker runs: the copies kept there may hold an answer key, and no visitor
// may ever be served one, whatever later serves from the cache.
//
// It hands the page that checks a score report its PDF engine (src/lib/score-reports/pictures.ts):
// a Worker may not compile WebAssembly itself, so the file is imported, already compiled, here.
//
// Idempotent — if the patch is already applied, it's a no-op.
//
// It also fails the build if any source map (*.map) is left under
// .open-next/assets: those files are served publicly, and Sentry
// deletes the browser maps after upload (next.config.mjs).
// ============================================================

import { copyFile, readdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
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
    "0 * * * *":    { path: "/api/cron/trial-reminders",        method: "POST" },
    "0 7 * * *":    { path: "/api/cron/pause-ended-installments", method: "POST" },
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
    // returned, not left to ctx.waitUntil: Cloudflare gives what the handler returns 15 minutes, and what
    // is left behind may be stopped after 30 seconds
    return Promise.resolve(__karmanDefaultExport.fetch(req, env, ctx))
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
            });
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

/** The front door: the shared cache's path never reaches the app. Kept in step with
 *  SHARED_CACHE_PATH in src/lib/cache/shared.ts (a test checks both). */
export const CACHE_PATH = "/__kp-cache";
const FRONT_DOOR = `
const __karmanFetch = (request, env, ctx) => {
    const p = new URL(request.url).pathname;
    if (p === "${CACHE_PATH}" || p.startsWith("${CACHE_PATH}/")) return new Response(null, { status: 404 });
    return __karmanDefaultExport.fetch(request, env, ctx);
};
`;

export const PDF_ENGINE = "karman-pdfium.wasm";
const PDF_FILE = path.resolve(
    __dirname, "..", "..", "node_modules", "@embedpdf", "pdfium", "dist", "pdfium.wasm"
);
const PDF_IMPORT = `import __karmanPdfium from "./${PDF_ENGINE}";\nglobalThis.__karmanPdfium = __karmanPdfium;\n`;

/** worker.js with the front door and the cron handler added; null when its shape is unexpected. */
export function patchWorkerSource(src) {
    if (src.includes(PATCH_MARKER)) return src;
    // The file ends with:
    //     export default {
    //         async fetch(request, env, ctx) { ... },
    //     };
    //
    // We need to:
    //   1. Capture the default-export object so we can reference it
    //      from the scheduled handler (so `this` style isn't required).
    //   2. Re-export it WITH a scheduled handler attached, and its fetch behind the front door.
    //
    // Strategy: replace `export default {` with `const __karmanDefaultExport = {`
    // and append a new `export default { fetch, scheduled }`.
    const exportPattern = /export default \{/;
    if (!exportPattern.test(src)) return null;
    let patched = src.replace(exportPattern, "const __karmanDefaultExport = {");
    patched += SCHEDULED_HANDLER;
    patched += FRONT_DOOR;
    patched += "\nexport default { fetch: __karmanFetch, scheduled: __karmanScheduledHandler };\n";
    return patched;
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

    const patched = patchWorkerSource(src);
    if (patched === null) {
        console.error("[patch-cf-worker] unexpected worker.js shape — no `export default {` found.");
        process.exit(1);
    }

    await copyFile(PDF_FILE, path.join(OPEN_NEXT_DIR, PDF_ENGINE));
    await writeFile(WORKER_PATH, PDF_IMPORT + patched, "utf-8");
    console.log("[patch-cf-worker] injected scheduled handler into " + WORKER_PATH);
}

// run as a build step, not when a test imports it
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    main().catch((err) => {
        console.error(err);
        process.exit(1);
    });
}
