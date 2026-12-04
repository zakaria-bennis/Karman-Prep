// ============================================================
// latin1-worker — runs after `opennextjs-cloudflare build` (from patch-cf-worker.mjs) and rewrites the
// server code wrangler bundles so that it holds no character above U+00FF.
//
// Why (speed pass, 2026-12-03): V8 keeps a Worker's whole script in memory as one string. One
// character above U+00FF anywhere in it (a "−" or "≤" in a regular expression is enough) makes V8
// store every character in two bytes instead of one, so the ~40 MB script took ~80 MB of the
// isolate's 128 MB. Measured locally with `wrangler dev` and a heap snapshot: 116 MB used before the
// first request and 139 MB after two, so Cloudflare threw the isolate away after nearly every
// request and each request paid a cold start (400 to 1300 ms of CPU on the live site).
//
// wrangler's esbuild already writes strings and plain template literals as ASCII escapes, but it
// copies regular-expression literals and tagged templates (String.raw`…`) as they are. This script
// rewrites those characters as \u escapes, which mean exactly the same thing, using a real
// JavaScript parser (acorn) so it only touches the inside of literals:
//   - regular expressions, string literals and untagged template text: \uXXXX escapes (a character
//     written after a backslash, an "identity escape", means the character itself, so the
//     backslash goes too);
//   - comments: the character becomes "?" (comments do nothing);
//   - identifiers (a property name such as KaTeX's `{А:"A"}`): \u{…} escapes;
//   - anything else (a tagged template such as String.raw`…’…`): the build fails and names the place,
//     because the right fix is in the source (write the escape there).
// ============================================================

import { readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { parse } from "acorn";

const WIDE = /[^\x00-\xff]/;
const WIDE_ALL = /[^\x00-\xff]/g;

function hex4(unit) {
    return "\\u" + unit.toString(16).toUpperCase().padStart(4, "0");
}

/** \u escapes for one character (two, as a surrogate pair, above U+FFFF: the same code units the
 *  literal character is made of, so this is right inside and outside a /u regular expression). */
function escapeChar(char) {
    let out = "";
    for (let i = 0; i < char.length; i++) out += hex4(char.charCodeAt(i));
    return out;
}

/** An identifier (a property name such as `{А:"A"}` in KaTeX) may spell any character as \u{…}. */
function escapeIdentifier(raw) {
    return raw.replace(/[^\x00-\xff]/gu, (char) => "\\u{" + char.codePointAt(0).toString(16).toUpperCase() + "}");
}

/**
 * Escapes every character above U+00FF in the source text of a literal (a string, a template's
 * text or a regular expression). An odd run of backslashes before one makes it an identity escape
 * (`\−` is `−`), so that backslash is dropped. A backslash before U+2028 or U+2029 in a string is
 * a line continuation, which means nothing, so both go.
 */
export function escapeLiteral(raw) {
    if (!WIDE.test(raw)) return raw;
    let out = "";
    let slashes = 0;
    for (const char of raw) {
        if (char === "\\") {
            slashes++;
            out += char;
            continue;
        }
        if (WIDE.test(char)) {
            const escaped = slashes % 2 === 1;
            if (escaped) out = out.slice(0, -1);
            out += escaped && (char === " " || char === " ") ? "" : escapeChar(char);
        } else {
            out += char;
        }
        slashes = 0;
    }
    return out;
}

/** Rewrites one module's source; returns it unchanged when it holds nothing above U+00FF. */
export function toLatin1(source, file = "(source)") {
    if (!WIDE.test(source)) return source;
    const edits = [];
    const comments = [];
    const ast = parse(source, {
        ecmaVersion: "latest",
        sourceType: "module",
        allowHashBang: true,
        allowReturnOutsideFunction: true,
        allowAwaitOutsideFunction: true,
        allowImportExportEverywhere: true,
        onComment: (_block, _text, start, end) => comments.push([start, end]),
    });
    const tagged = new Set();
    const stack = [ast];
    while (stack.length) {
        const node = stack.pop();
        if (node.type === "TaggedTemplateExpression") tagged.add(node.quasi);
        if (node.type === "Identifier" || node.type === "PrivateIdentifier") {
            const raw = source.slice(node.start, node.end);
            if (WIDE.test(raw)) edits.push([node.start, node.end, escapeIdentifier(raw)]);
        } else if (node.type === "Literal" && (node.regex || typeof node.value === "string")) {
            const raw = source.slice(node.start, node.end);
            if (WIDE.test(raw)) edits.push([node.start, node.end, escapeLiteral(raw)]);
        } else if (node.type === "TemplateLiteral" && !tagged.has(node)) {
            for (const quasi of node.quasis) {
                const raw = source.slice(quasi.start, quasi.end);
                if (WIDE.test(raw)) edits.push([quasi.start, quasi.end, escapeLiteral(raw)]);
            }
        }
        for (const key in node) {
            const value = node[key];
            if (Array.isArray(value)) {
                for (const child of value) if (child && typeof child.type === "string") stack.push(child);
            } else if (value && typeof value.type === "string") {
                stack.push(value);
            }
        }
    }
    for (const [start, end] of comments) {
        const text = source.slice(start, end);
        if (WIDE.test(text)) edits.push([start, end, text.replace(WIDE_ALL, "?")]);
    }
    edits.sort((a, b) => a[0] - b[0]);
    let out = "";
    let at = 0;
    for (const [start, end, text] of edits) {
        if (start < at) continue; // nested in an edit already made (cannot happen for literals)
        out += source.slice(at, start) + text;
        at = end;
    }
    out += source.slice(at);
    const left = out.search(WIDE);
    if (left !== -1) {
        const before = out.slice(Math.max(0, left - 120), left + 20).replace(/\s+/g, " ");
        throw new Error(
            `${file}: a character above U+00FF is left outside a string, regular expression or comment ` +
                `(a tagged template such as String.raw). Write it as a \\u escape in ` +
                `the source. Near: …${before}…`
        );
    }
    return out;
}

/** Every .js/.mjs/.cjs file wrangler may bundle from the OpenNext output (not the browser assets). */
async function serverFiles(openNextDir) {
    const entries = await readdir(openNextDir, { recursive: true, withFileTypes: true });
    return entries
        .filter((entry) => entry.isFile() && /\.(m|c)?js$/.test(entry.name))
        .map((entry) => path.join(entry.parentPath, entry.name))
        .filter((file) => {
            const top = path.relative(openNextDir, file).split(path.sep)[0];
            return top !== "assets" && top !== "cache";
        });
}

/** Rewrites the server files in place; returns how many changed. */
export async function latin1Worker(openNextDir) {
    let changed = 0;
    for (const file of await serverFiles(openNextDir)) {
        const source = await readFile(file, "utf-8");
        if (!WIDE.test(source)) continue;
        await writeFile(file, toLatin1(source, path.relative(openNextDir, file)), "utf-8");
        changed++;
    }
    return changed;
}
