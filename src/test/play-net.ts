import { vi } from "vitest";

type Call = (input: never, signal?: AbortSignal | null) => unknown;

/** Karman, as the quiz's own addresses reach it (src/lib/quiz/hand-in.ts): an answer, and a section handed
 *  in. Every other request is let through. */
export const playNet = (to: { answer?: Call; section?: Call; challenge?: Call }) =>
  vi.fn(async (url: string, init?: RequestInit) => {
    const call = to[url.replace("/api/play/", "") as keyof typeof to];
    return new Response(
      JSON.stringify(
        call ? await call(JSON.parse(init!.body as string) as never, init!.signal) : {}
      )
    );
  });
