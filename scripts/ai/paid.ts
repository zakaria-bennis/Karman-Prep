/*
 * What the paid tests of Karman's AI share (./tutor-test.ts, ./reading-test.ts). They ask the real company with
 * the site's own rules, names taken out as on the site, and never touch the database: what they cost is kept in
 * the run's folder alone. Each stops for good at --most dollars, counted over every run into the same folder.
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { covered, formed, oneTry, type AiCall, type Tried } from "../../src/lib/ai/ask-json";
import { aiHost, modelFor } from "../../src/lib/ai/host";
import { costOf, type Tokens } from "../../src/lib/ai/spend";

export const args = process.argv.slice(2);
export const flag = (name: string): string | undefined => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};

/** The keys alone are read from the file, and never printed. */
function takeKeys(envFile: string) {
  for (const l of readFileSync(envFile, "utf8").split("\n")) {
    const m = l.match(/^(ANTHROPIC_API_KEY|DEEPSEEK_API_KEY)=(.*)$/);
    if (m) process.env[m[1]] = m[2].trim().replace(/^["']|["']$/g, "");
  }
}

export interface Asked {
  /** What it wrote with the names back, or null with why there is nothing. */
  text: string | null;
  why?: string;
  model: string;
  ms: number;
  tokens?: Tokens;
  micros: number;
  /** The first try held no usable form, so it was asked once more, as the site does. */
  twice?: true;
}

export interface Purse {
  /** Whether there is room for calls that may cost this much together, in millionths of a dollar. */
  room(micros: number): boolean;
  ask(call: AiCall): Promise<Asked>;
  /** Keeps one result, to be read by a person. */
  keep(row: Record<string, unknown> & { micros: number }): void;
  done: ReadonlySet<string>;
  spent(): string;
}

/** `file`: where the results go, in a folder outside the repository. */
export function openPurse(folder: string, file: string, run: string): Purse {
  const most = Number(flag("--most"));
  if (!(most > 0)) throw new Error("--most <dollars> is needed");
  if (resolve(folder).startsWith(process.cwd())) throw new Error("the folder must be outside");
  const env = flag("--env");
  if (env) takeKeys(env);
  mkdirSync(folder, { recursive: true });
  const at = join(folder, file);
  const kept = existsSync(at)
    ? readFileSync(at, "utf8")
        .split("\n")
        .filter(Boolean)
        .map((l) => JSON.parse(l) as { run: string; id: string; micros: number })
    : [];
  let spent = kept.reduce((n, k) => n + k.micros, 0);
  return {
    done: new Set(kept.filter((k) => k.run === run).map((k) => k.id)),
    room: (micros) => spent + micros <= most * 1e6,
    spent: () => `$${(spent / 1e6).toFixed(4)}`,
    async ask(call) {
      const host = aiHost(process.env, call.job);
      if (!host) throw new Error("there is no key for the model");
      const { sent, cover } = covered(call);
      const began = Date.now();
      const until = AbortSignal.timeout(call.timeoutMs ?? 60_000);
      let micros = 0;
      const once = async (): Promise<Tried> => {
        const tried = await oneTry(host, sent, until).catch(
          (): Tried => ({ why: "no connection or too slow", again: true })
        );
        if (tried.tokens) micros += costOf(tried.model ?? host.model, tried.tokens);
        return tried;
      };
      const strayed = (t: Tried) =>
        "text" in t && call.schema && typeof formed(t.text, call.schema) === "string";
      let tried = await once();
      const twice = strayed(tried) ? { twice: true as const } : {};
      if (twice.twice) tried = await once();
      spent += micros;
      const rest = {
        model: tried.model ?? host.model,
        ms: Date.now() - began,
        tokens: tried.tokens,
        micros,
        ...twice,
      };
      return "text" in tried
        ? { text: cover.back(tried.text), ...rest }
        : { text: null, why: tried.why, ...rest };
    },
    keep: (row) => appendFileSync(at, `${JSON.stringify({ run, ...row })}\n`),
  };
}

/** About what one call costs at the documented prices, in the dear hours and with nothing cached: four letters
 *  a token, 1,024 tokens a picture, and `written` tokens of thinking and answer. */
export function guess(call: AiCall, written: number): number {
  const { sent } = covered(call);
  let letters = sent.system.join("").length + (sent.shape?.length ?? 0);
  let pictures = 0;
  for (const m of sent.messages)
    if (typeof m.content === "string") letters += m.content.length;
    else
      for (const p of m.content)
        if (p.type === "text") letters += p.text.length;
        else pictures++;
  return costOf(modelFor(process.env, call.job), {
    input: Math.ceil(letters / 4) + pictures * 1024,
    output: written,
  });
}
