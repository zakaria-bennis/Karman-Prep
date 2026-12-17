// Replays the server-action calls the admin made in Page Studio (captured to actions.json) against a
// server now running as someone else, and prints what came back: status, any cookie set, the reply.
import { readFileSync } from "node:fs";

const [file, who] = process.argv.slice(2);
const calls = JSON.parse(readFileSync(file, "utf8"));
const seen = new Set();
for (const c of calls) {
  const key = c.action + c.body;
  if (seen.has(key)) continue;
  seen.add(key);
  try {
    const r = await fetch(c.url, {
      method: "POST",
      headers: {
        "next-action": c.action,
        "next-router-state-tree": c.tree,
        "content-type": "text/plain;charset=UTF-8",
        accept: "text/x-component",
      },
      body: c.body,
      redirect: "manual",
    });
    const text = (await r.text()).replace(/\s+/g, " ");
    const cookie = r.headers.get("set-cookie");
    console.log(
      `REPLAY ${who} ${c.body.slice(0, 90)} -> ${r.status} cookie=${cookie ? cookie.slice(0, 80) : "none"} reply=${text.slice(-160)}`
    );
  } catch (e) {
    console.log(`REPLAY ${who} ${c.body.slice(0, 90)} -> ERROR ${e.message}`);
  }
}
