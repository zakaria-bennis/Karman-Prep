// The live site's front door, for measuring on this computer. `next start` speaks HTTP/1.1, asks the browser to check
// every picture again on each visit, and has no delay to its database. The live site does none of that, so timings
// taken straight from it are wrong in both directions. This stands between the browser and one production build:
//   - HTTP/2 (which every browser wants over https; the certificate is made here and trusted by nobody else)
//   - Brotli for text, as Cloudflare sends it
//   - the cache rules of public/_headers
//
//   node scripts/dev/site-speed/front.mjs 3443=3101 3444=3102     https port = the build behind it
//   node scripts/dev/site-speed/front.mjs --line 200 3443=3101    a slow line of 200 KB a second, shared the way Cloudflare
//       shares one: what the browser calls urgent goes first (the styles, then the fonts and the first picture, the
//       scripts last). The browser's own slow line gives every file the same share, so a picture looked held up by
//       scripts it would not wait for. phone-load.mjs --paced leaves the speed to this
//   node scripts/dev/site-speed/front.mjs --db 54331=54321 --db-delay 10
//       and, for the server's own waits: a door to the local database that adds 10 ms to each read and answers
//       GET /__reads with every read since the last time it was asked, each with its start and end
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import http from "node:http";
import http2 from "node:http2";
import net from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Writable } from "node:stream";
import { brotliCompressSync, constants, createBrotliCompress } from "node:zlib";

const args = process.argv.slice(2);
const take = (name, fallback) => {
  const i = args.indexOf(name);
  return i < 0 ? fallback : args.splice(i, 2)[1];
};
const db = take("--db", "");
const LINE = Number(take("--line", "0"));
const DB_DELAY = Number(take("--db-delay", "10"));

/** public/_headers: the cache rule for each folder. */
const RULES = [];
let folder = "";
for (const line of readFileSync("public/_headers", "utf8").split("\n")) {
  if (line.startsWith("/")) folder = line.trim().replace(/\*$/, "");
  const cache = line.match(/^\s+Cache-Control:\s*(.+)$/)?.[1];
  if (cache) RULES.push([folder, cache]);
}

const keys = join(tmpdir(), "karman-front");
mkdirSync(keys, { recursive: true });
if (!existsSync(join(keys, "cert.pem")))
  execFileSync(
    "openssl",
    [
      ...["req", "-x509", "-newkey", "ec", "-pkeyopt", "ec_paramgen_curve:prime256v1", "-nodes"],
      ...["-keyout", join(keys, "key.pem"), "-out", join(keys, "cert.pem"), "-days", "30"],
      ...["-subj", "/CN=127.0.0.1", "-addext", "subjectAltName=IP:127.0.0.1,DNS:localhost"],
    ],
    { stdio: "ignore" }
  );
const key = readFileSync(join(keys, "key.pem"));
const cert = readFileSync(join(keys, "cert.pem"));

const TEXT = /^(text\/|application\/(javascript|json|manifest)|image\/svg)/;
const DROP = new Set(["connection", "keep-alive", "transfer-encoding", "content-length", "vary"]);
const agent = new http.Agent({ keepAlive: true, maxSockets: 64 });

/** One visitor's line: what waits to be sent, the most urgent first, and in the order asked among equals. */
const lines = new WeakMap();
const STEP_MS = 5;
function lineOf(session) {
  let line = lines.get(session);
  if (line) return line;
  line = { waiting: [] };
  lines.set(session, line);
  let last = performance.now();
  const timer = setInterval(() => {
    const now = performance.now();
    let room = Math.min(50, now - last) * LINE;
    last = now;
    while (room > 0 && line.waiting.length) {
      const first = line.waiting.reduce((a, b) => (b.urgency < a.urgency ? b : a));
      const piece = first.parts[0].subarray(0, Math.ceil(room));
      room -= piece.length;
      first.res.write(piece);
      if (piece.length < first.parts[0].length)
        first.parts[0] = first.parts[0].subarray(piece.length);
      else first.parts.shift();
      if (!first.parts.length) {
        line.waiting.splice(line.waiting.indexOf(first), 1);
        if (first.over) first.res.end();
      }
    }
  }, STEP_MS);
  session.on("close", () => clearInterval(timer));
  return line;
}
/** What is written to an answer, sent at the line's pace. */
function paced(req, res) {
  const session = LINE && req.stream?.session;
  if (!session) return res;
  const line = lineOf(session);
  const mine = {
    res,
    parts: [],
    over: false,
    urgency: Number(/u=(\d)/.exec(req.headers.priority ?? "")?.[1] ?? 3),
  };
  res.on("close", () => {
    const i = line.waiting.indexOf(mine);
    if (i > -1) line.waiting.splice(i, 1);
  });
  return new Writable({
    write(data, _, done) {
      mine.parts.push(data);
      if (!line.waiting.includes(mine)) line.waiting.push(mine);
      done();
    },
    final(done) {
      mine.over = true;
      if (!mine.parts.length) res.end();
      done();
    },
  });
}

function front(port, to) {
  /** Files that never change while the build runs are packed once, as at Cloudflare's edge. */
  const packed = new Map();
  const server = http2.createSecureServer({ key, cert, allowHTTP1: true }, (req, res) => {
    const headers = { "accept-encoding": "identity" };
    for (const [k, v] of Object.entries(req.headers))
      if (!k.startsWith(":") && k !== "accept-encoding") headers[k] = v;
    headers.host = req.headers[":authority"] ?? req.headers.host;
    headers["x-forwarded-proto"] = "https";
    const path = req.url.split("?")[0];
    const wantsBr = /\bbr\b/.test(req.headers["accept-encoding"] ?? "");
    const up = http.request(
      { host: "127.0.0.1", port: to, method: req.method, path: req.url, headers, agent },
      (from) => {
        const out = {};
        for (const [k, v] of Object.entries(from.headers)) if (!DROP.has(k)) out[k] = v;
        const rule = RULES.find(([f]) => path.startsWith(f));
        if (rule && from.statusCode < 400) out["cache-control"] = rule[1];
        const br = wantsBr && TEXT.test(out["content-type"] ?? "") && from.statusCode === 200;
        if (!br) {
          if (from.headers["content-length"])
            out["content-length"] = from.headers["content-length"];
          res.writeHead(from.statusCode, out);
          from.pipe(paced(req, res));
          return;
        }
        out["content-encoding"] = "br";
        if (rule) {
          const parts = [];
          from.on("data", (d) => parts.push(d));
          from.on("end", () => {
            if (!packed.has(req.url))
              packed.set(
                req.url,
                brotliCompressSync(Buffer.concat(parts), {
                  params: { [constants.BROTLI_PARAM_QUALITY]: 5 },
                })
              );
            const body = packed.get(req.url);
            res.writeHead(200, { ...out, "content-length": body.length });
            paced(req, res).end(body);
          });
          return;
        }
        // a page is sent in pieces as it is drawn, so each piece is flushed
        const pack = createBrotliCompress({ params: { [constants.BROTLI_PARAM_QUALITY]: 4 } });
        res.writeHead(200, out);
        pack.pipe(paced(req, res));
        from.on("data", (d) => {
          pack.write(d);
          pack.flush();
        });
        from.on("end", () => pack.end());
      }
    );
    up.on("error", () => {
      if (!res.headersSent) res.writeHead(502);
      res.end();
    });
    res.on("close", () => up.destroy());
    req.pipe(up);
  });
  server.on("sessionError", () => {});
  server.listen(port, "127.0.0.1", () => console.log(`https://127.0.0.1:${port} -> ${to}`));
}
for (const pair of args) front(...pair.split("=").map(Number));

if (db) {
  const [port, to] = db.split("=").map(Number);
  let reads = [];
  const server = http.createServer((req, res) => {
    if (req.url === "/__reads") {
      res.end(JSON.stringify(reads));
      reads = [];
      return;
    }
    const read = { at: performance.now(), end: 0, what: `${req.method} ${req.url.slice(0, 160)}` };
    reads.push(read);
    if (reads.length > 5000) reads.shift();
    const parts = [];
    req.on("data", (d) => parts.push(d));
    req.on("end", () =>
      setTimeout(() => {
        const up = http.request(
          {
            host: "127.0.0.1",
            port: to,
            method: req.method,
            path: req.url,
            headers: req.headers,
            agent,
          },
          (from) => {
            res.writeHead(from.statusCode, from.headers);
            from.pipe(res);
            from.on("end", () => (read.end = performance.now()));
          }
        );
        up.on("error", () => res.destroy());
        up.end(Buffer.concat(parts));
      }, DB_DELAY)
    );
  });
  // the chat's open line
  server.on("upgrade", (req, socket, head) => {
    const up = net.connect(to, "127.0.0.1", () => {
      const lines = Object.entries(req.headers).map(([k, v]) => `${k}: ${v}`);
      up.write(`${req.method} ${req.url} HTTP/1.1\r\n${lines.join("\r\n")}\r\n\r\n`);
      up.write(head);
      socket.pipe(up).pipe(socket);
    });
    up.on("error", () => socket.destroy());
    socket.on("error", () => up.destroy());
  });
  server.listen(port, "127.0.0.1", () => console.log(`database ${port} -> ${to}, +${DB_DELAY} ms`));
}
