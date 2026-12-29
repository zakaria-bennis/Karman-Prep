// Fireflies, with the tutor's own API key (entered in Account): the transcript of the meeting that started in a
// session's own time, nearest its start, unless another session could claim it (./zoom-parts.ts). The key is stored only encrypted (./secrets.ts); with nowhere safe to
// keep it, the tutor types it in each time and it is used for that one fetch and not kept.
import "server-only";
import { giveUp } from "@/lib/integrations/outside";
import { inWindow, nearestTo } from "./zoom-parts";

const ENDPOINT = "https://api.fireflies.ai/graphql";

type Found = {
  id: string;
  date: number | null;
  sentences: { speaker_name: string | null; text: string }[];
};

export async function firefliesNear(
  apiKey: string,
  session: { start: string; end: string },
  /** When the tutor's other sessions near it start, in ms. */
  others: readonly number[]
): Promise<string | null> {
  const start = Date.parse(session.start);
  const res = await fetch(ENDPOINT, {
    signal: giveUp(30_000),
    method: "POST",
    headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
    body: JSON.stringify({
      query: `query Near($from: DateTime, $to: DateTime) {
        transcripts(fromDate: $from, toDate: $to, limit: 5) {
          id date sentences { speaker_name text }
        }
      }`,
      variables: {
        from: new Date(start - 15 * 60_000).toISOString(),
        to: session.end,
      },
    }),
  });
  if (!res.ok) return null;
  const json = (await res.json()) as { data?: { transcripts?: Found[] } };
  const found = (json.data?.transcripts ?? [])
    .filter((t) => t.date !== null && inWindow(new Date(t.date).toISOString(), session))
    .sort((a, b) => Math.abs(a.date! - start) - Math.abs(b.date! - start))[0];
  if (!found?.sentences?.length || !nearestTo(found.date!, start, others)) return null;
  return found.sentences.map((s) => `${s.speaker_name ?? "Speaker"}: ${s.text}`).join("\n");
}
