// Fireflies, with the tutor's own API key (entered in Account): the transcript of the meeting that
// started nearest a session. The key is stored only encrypted (./secrets.ts); with nowhere safe to
// keep it, the tutor types it in each time and it is used for that one fetch and not kept.
import "server-only";
import { giveUp } from "@/lib/integrations/outside";

const ENDPOINT = "https://api.fireflies.ai/graphql";
/** A meeting counts as this session's if it started within this of the session's start. */
const NEAR_MS = 45 * 60_000;

type Found = {
  id: string;
  date: number | null;
  sentences: { speaker_name: string | null; text: string }[];
};

export async function firefliesNear(apiKey: string, startIso: string): Promise<string | null> {
  const start = Date.parse(startIso);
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
        from: new Date(start - NEAR_MS).toISOString(),
        to: new Date(start + NEAR_MS).toISOString(),
      },
    }),
  });
  if (!res.ok) return null;
  const json = (await res.json()) as { data?: { transcripts?: Found[] } };
  const found = (json.data?.transcripts ?? [])
    .filter((t) => t.date !== null && Math.abs(t.date - start) <= NEAR_MS)
    .sort((a, b) => Math.abs(a.date! - start) - Math.abs(b.date! - start))[0];
  if (!found?.sentences?.length) return null;
  return found.sentences.map((s) => `${s.speaker_name ?? "Speaker"}: ${s.text}`).join("\n");
}
