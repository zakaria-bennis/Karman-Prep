/*
 * What publish-round.ts is told and what it reads from the disk: the command line, the finished sets of an
 * explanations folder, and a backup folder. No database.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { repairSchema, type Json, type Live, type Move, type SetItem } from "./publish-round-core";
import type { WrittenFile } from "./guide-rules";

export const MOST = 300;
const uuid = z.string().uuid();
const read = (path: string) => JSON.parse(readFileSync(path, "utf8")) as unknown;

const options = z
  .object({
    folder: z.string().optional(),
    undo: z.string().optional(),
    sets: z.string().default("*"),
    ids: z.array(uuid).min(1).optional(),
    part: z
      .string()
      .regex(/^[1-9]\d*\/[1-9]\d*$/)
      .transform((p) => p.split("/").map(Number) as [number, number])
      .refine(([n, of]) => n <= of, "part n of m: n is at most m")
      .optional(),
    out: z.string().optional(),
    write: z.boolean(),
    reseal: z.boolean(),
    batch: z
      .string()
      .regex(/^[a-z0-9][a-z0-9-]{2,60}$/, "small letters, digits and dashes")
      .optional(),
    backup: z.string().optional(),
    liveCommit: z
      .string()
      .regex(/^[0-9a-f]{7,40}$/)
      .optional(),
  })
  .refine((o) => o.folder || o.undo, "name the explanations folder, or --undo <backup folder>")
  .refine((o) => !o.reseal || (o.ids && !o.undo), "--reseal needs the questions, by --ids-file")
  .superRefine((o, ctx) => {
    if (!o.write) return;
    const need = (ok: unknown, message: string) => {
      if (!ok) ctx.addIssue({ code: "custom", message: `--write needs ${message}` });
    };
    need(o.batch, "--batch <name>");
    need(o.ids, "the questions, by --ids or --ids-file");
    need(!o.ids || o.ids.length <= MOST, `at most ${MOST} questions at a time`);
    need(!o.part, "the questions by id, not --part");
    need(o.liveCommit, "--live-commit <the commit the site runs>");
    if (!o.undo) need(o.backup, "--backup <a new folder>");
  });
export type Options = z.infer<typeof options>;

const FLAGS: Record<string, string> = {
  "--undo": "undo",
  "--sets": "sets",
  "--ids": "ids",
  "--ids-file": "ids",
  "--part": "part",
  "--out": "out",
  "--batch": "batch",
  "--backup": "backup",
  "--live-commit": "liveCommit",
};

/** The command line. Anything unknown, doubled or missing is refused: nothing is guessed. */
export function parseArgs(argv: string[], file = (p: string) => readFileSync(p, "utf8")): Options {
  const got: Json = { write: false, reseal: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--write") got.write = true;
    else if (a === "--reseal") got.reseal = true;
    else if (FLAGS[a]) {
      const value = argv[++i];
      if (!value || value.startsWith("--")) throw new Error(`${a}: a value is missing`);
      if (got[FLAGS[a]] !== undefined) throw new Error(`${a}: given twice`);
      const list = a === "--ids-file" ? file(value) : value;
      got[FLAGS[a]] =
        FLAGS[a] === "ids" ? [...new Set(list.split(/[\s,]+/).filter(Boolean))] : value;
    } else if (a.startsWith("--")) throw new Error(`${a}: no such option`);
    else if (got.folder) throw new Error(`${a}: one folder only`);
    else got.folder = a;
  }
  const parsed = options.safeParse(got);
  if (!parsed.success) throw new Error(parsed.error.issues.map((i) => i.message).join("; "));
  return parsed.data;
}

const ledger = z.array(z.object({ set: z.string(), state: z.string() }));
const repairsFile = z.object({
  repairs: z.array(repairSchema),
  hold: z.array(z.object({ id: uuid, why: z.string() })).default([]),
});

/** The sets the two ledgers call ready, dec-* and old-* only, that fit a list such as "dec-*,old-001-rw". */
export function readySets(folder: string, wanted: string): string[] {
  const fits = wanted
    .split(",")
    .map((w) => new RegExp(`^${w.replace(/[^a-z0-9*-]/gi, "").replaceAll("*", ".*")}$`));
  return ["ledger.json", "ledger-old.json"]
    .flatMap((f) => ledger.parse(read(join(folder, f))))
    .filter((s) => /^(dec|old)-/.test(s.set) && /(^|, )ready$/.test(s.state))
    .map((s) => s.set)
    .filter((s) => fits.some((f) => f.test(s)));
}

/** Every question of a set, with its explanation, its repairs and why it is held. The set's own
 *  repairs.json is the source: all-repairs.json is older. */
export function readSet(folder: string, set: string): SetItem[] {
  const at = join(folder, "batches", set);
  const maybe = (name: string) => (existsSync(join(at, name)) ? read(join(at, name)) : {});
  const keys = z.record(z.string(), z.string()).parse(read(join(at, "keys.json")));
  const accepted = z.record(z.string(), z.array(z.string())).parse(maybe("accepted.json"));
  const { repairs, hold } = repairsFile.parse(read(join(at, "repairs.json")));
  return readdirSync(join(at, "questions"))
    .filter((f) => f.endsWith(".json"))
    .map((f) => f.slice(0, -5))
    .map((id) => {
      const guide = join(at, "guides", `${id}.json`);
      return {
        id: uuid.parse(id),
        set,
        question: read(join(at, "questions", `${id}.json`)) as Json,
        key: keys[id],
        accepted: accepted[id],
        written: existsSync(guide) ? (read(guide) as WrittenFile) : null,
        repairs: repairs.filter((r) => r.id === id),
        held: hold.find((h) => h.id === id)?.why ?? null,
      };
    });
}

/** What a backup folder holds: everything as it was, and what was going to be written. */
export type Backup = { batch: string; at: string; questions: { before: Live; move: Move }[] };
export const BACKUP_FILE = "before.json";
const json = z.record(z.string(), z.unknown());
const key = z.object({ id: z.string(), raw_model_response: z.unknown() });
const state = z.object({ row: json, choices: z.record(z.string(), json), key: key.nullable() });
const backupSchema = z.object({
  batch: z.string(),
  at: z.string(),
  questions: z.array(
    z.object({
      before: z.object({ row: json, choices: z.array(json), keys: z.array(key) }),
      move: z.object({ id: uuid, from: state, to: state, stale: z.literal(true).optional() }),
    })
  ),
});
export const readBackup = (dir: string): Backup =>
  backupSchema.parse(read(join(dir, BACKUP_FILE))) as Backup;

/** Backwards: from what was written to what was there. */
export const backwards = (m: Move): Move => ({ ...m, from: m.to, to: m.from });
