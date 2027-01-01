/*
 * What a call to a model costs, and the most Karman's AI may spend in a day (founder, 2026-12-24). Money is
 * counted in millionths of a dollar, so a price per million tokens is also the price of one token. The
 * prices are the ones listed in December 2026; the bill itself is the provider's. Pure.
 */
import type { AiJob } from "./host";

/** Each part that is counted: every part of the AI, and the voice. */
export type SpendJob = AiJob | "voice";

/** All of them count toward the day's cap, and these go on past it: with no check no chat message could be
 *  sent, a chat that went quiet at night could miss a student in danger, and the rest have limits of their
 *  own or are a person's own click. */
export const PAST_CAP: ReadonlySet<SpendJob> = new Set([
  "message-check",
  "after-hours",
  "site-ask",
  "message-drafts",
  "score-report",
]);

/** Ends the model's name in the count of answers that held nothing but spaces: it needs no column of its own. */
export const BLANK = " blank";

export interface Tokens {
  /** Read at the full price. */
  input: number;
  /** Kept for the next call. */
  written?: number;
  /** Read back from an earlier call. */
  cached?: number;
  output: number;
}

type Price = { input: number; written: number; cached: number; output: number };
const OPUS: Price = { input: 4, written: 5, cached: 0.2, output: 20 };
const SONNET: Price = { input: 2, written: 2.5, cached: 0.1, output: 10 };
const PRICES: Record<string, Price> = {
  "claude-opus-5-6": OPUS,
  "claude-opus-5-5": OPUS,
  "claude-sonnet-5-6": SONNET,
  // one of these answers a harmless question that Claude's own safety check stopped by mistake
  "claude-sonnet-5-5": SONNET,
  "claude-sonnet-5": { ...SONNET, cached: 0.2 },
  "claude-haiku-5-5": { input: 0.1, written: 0.125, cached: 0.01, output: 0.5 },
  // DeepSeek's busy hours, the dearer of its two rates
  "deepseek-flash": { input: 0.3, written: 0.3, cached: 0.006, output: 1.2 },
  // its price for what is read again was not found, so that counts in full
  "deepseek-v4-pro": { input: 1.32, written: 1.32, cached: 1.32, output: 3.96 },
};

/** Millionths of a dollar. A model with no price here counts as Opus, so the cap never comes too late. */
export function costOf(model: string, t: Tokens): number {
  const p = PRICES[model] ?? OPUS;
  return Math.ceil(
    t.input * p.input +
      (t.written ?? 0) * p.written +
      (t.cached ?? 0) * p.cached +
      t.output * p.output
  );
}

/** The voice runs on Cloudflare (Workers AI prices, December 2026): hearing by the minute of sound, speaking
 *  by the letter. */
export const hearCost = (seconds: number): number => Math.ceil((seconds / 60) * 513);
export const sayCost = (letters: number): number => letters * 30;

/** Dollars a day for everything the cap covers together. AI_DAILY_CAP changes it; 0 stops it all. */
const CAP = 20;
export function dailyCap(env: Record<string, string | undefined>): number {
  const said = env.AI_DAILY_CAP?.trim();
  const n = Number(said);
  return (said && Number.isFinite(n) && n >= 0 ? n : CAP) * 1_000_000;
}

/** How a provider's own usage reads as tokens. */
export const claudeTokens = (u: {
  input_tokens: number;
  output_tokens: number;
  cache_creation_input_tokens?: number | null;
  cache_read_input_tokens?: number | null;
}): Tokens => ({
  input: u.input_tokens,
  written: u.cache_creation_input_tokens ?? 0,
  cached: u.cache_read_input_tokens ?? 0,
  output: u.output_tokens,
});

export interface OpenAiUsage {
  prompt_tokens?: number;
  completion_tokens?: number;
  prompt_cache_hit_tokens?: number;
  prompt_tokens_details?: { cached_tokens?: number } | null;
}
export function openAiTokens(u: OpenAiUsage | undefined): Tokens {
  const cached = u?.prompt_cache_hit_tokens ?? u?.prompt_tokens_details?.cached_tokens ?? 0;
  return {
    input: Math.max(0, (u?.prompt_tokens ?? 0) - cached),
    cached,
    output: u?.completion_tokens ?? 0,
  };
}
