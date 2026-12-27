// /llms.txt: Karman in plain text for AI assistants (src/lib/marketing/llms.ts).
import { llmsText } from "@/lib/marketing/llms";

// drawn on every visit, so it never names a cohort whose registration has closed
export const dynamic = "force-dynamic";

export function GET() {
  return new Response(llmsText(new Date()), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
