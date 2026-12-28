// run.sh says so when it did not compare what it was asked to: a run that broke off, students only one side
// has, or anything different in what was answered, written or logged. The loader itself is a stand-in here:
// a small `npx` that writes each side's files.
import { execFileSync, spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, expect, it } from "vitest";

const work = mkdtempSync(path.join(tmpdir(), "portal-same-"));
afterAll(() => rmSync(work, { recursive: true, force: true }));

/** Runs it with the files each side writes ("name=content"), and whether the side breaks off. */
function run(oldSide: string[], newSide: string[], broken = "") {
  const bin = path.join(work, "bin");
  mkdirSync(bin, { recursive: true });
  const write = (files: string[]) =>
    files
      .map((f) => `printf '%s' '${f.split("=")[1]}' > "$out/${f.split("=")[0]}.json"`)
      .join("\n");
  writeFileSync(
    path.join(bin, "npx"),
    `#!/bin/sh
out=$PORTAL_SAME_OUT; mkdir -p "$out"
case "$out" in
*/old-out)
${write(oldSide)}
;;
*)
${write(newSide)}
;;
esac
case "$out" in */${broken || "none"}-out) exit 1;; esac
`
  );
  chmodSync(path.join(bin, "npx"), 0o755);
  const head = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
  const { status, stdout } = spawnSync(
    "scripts/dev/portal-same/run.sh",
    [head, path.join(work, "w")],
    { encoding: "utf8", env: { ...process.env, PATH: `${bin}:${process.env.PATH}` } }
  );
  return { status, stdout };
}

it.skipIf(!existsSync("/bin/zsh"))(
  "refuses students given one by one, which it would leave out",
  () => {
    const { status, stdout } = spawnSync(
      "scripts/dev/portal-same/run.sh",
      ["HEAD", path.join(work, "never"), "", "ada", "bob"],
      { encoding: "utf8", env: { ...process.env, PATH: "/usr/bin:/bin" } }
    );
    expect(status).toBe(1);
    expect(stdout).toContain("[id,id,id]");
    expect(existsSync(path.join(work, "never"))).toBe(false);
  }
);

// it is a script for the Mac, whose shell is zsh
it.skipIf(!existsSync("/bin/zsh"))(
  "tells every way in which two loaders were not the same",
  () => {
    const same = ["ada=1", "ada.did=1"];
    expect(run(same, same)).toMatchObject({ status: 0 });
    const wrote = run(same, ["ada=1", "ada.did=2"]);
    expect(wrote.status).toBe(1);
    expect(wrote.stdout).toContain("different: ada.did");
    for (const [a, b] of [
      [same, [...same, "bob=1"]],
      [[...same, "bob=1"], same],
    ]) {
      const missing = run(a, b);
      expect(missing.status).toBe(1);
      expect(missing.stdout).toContain("two lists of students differ");
    }
    const broke = run(same, same, "new");
    expect(broke.status).toBe(1);
    expect(broke.stdout).toContain("the new code did not finish");
  },
  120_000
);
