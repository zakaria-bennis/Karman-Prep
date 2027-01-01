// Sits between the local site and the local database and writes down every request, under the name of what
// the person is doing (GET /__mark?name=...). The recordings hold question text: they stay outside the repository.
// node recorder.mjs <local database address> <port> <folder>
import fs from "node:fs";
import http from "node:http";
const [, , target, port, out] = process.argv;
const to = new URL(target);
if (!["127.0.0.1", "localhost"].includes(to.hostname)) throw new Error("a local database only");
const KEEP = [
  "accept",
  "accept-profile",
  "content-profile",
  "content-type",
  "prefer",
  "range",
  "range-unit",
];
let name = null;
let steps = [];
let from = 0;
http
  .createServer((req, res) => {
    const url = new URL(req.url, "http://x");
    if (url.pathname === "/__mark") {
      if (name) fs.writeFileSync(`${out}/${name}.json`, JSON.stringify(steps));
      const was = name && {
        name,
        requests: steps.length,
        kb: Math.round(steps.reduce((n, s) => n + s.bytes, 0) / 1024),
      };
      name = url.searchParams.get("name") || null;
      steps = [];
      from = performance.now();
      return res.end(JSON.stringify(was ?? {}));
    }
    const step = {
      method: req.method,
      path: req.url,
      headers: {},
      start: performance.now() - from,
      end: 0,
      bytes: 0,
      status: 0,
    };
    for (const k of KEEP) if (req.headers[k]) step.headers[k] = req.headers[k];
    const mine = steps;
    mine.push(step);
    const body = [];
    const ask = http.request(
      {
        host: to.hostname,
        port: to.port,
        path: req.url,
        method: req.method,
        headers: { ...req.headers, host: to.host },
      },
      (answer) => {
        step.status = answer.statusCode;
        res.writeHead(answer.statusCode, answer.headers);
        answer.on("data", (d) => (step.bytes += d.length));
        answer.on("end", () => (step.end = performance.now() - from));
        answer.pipe(res);
      }
    );
    ask.on("error", () => res.writeHead(502).end());
    req.on("data", (d) => body.push(d));
    req.on("end", () => body.length && (step.body = Buffer.concat(body).toString()));
    req.pipe(ask);
  })
  .listen(Number(port), "127.0.0.1");
