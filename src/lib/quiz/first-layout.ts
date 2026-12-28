export type QuizLayout = "compact" | "medium" | "wide";

/** The layout a quiz is first drawn in on the server, from what the browser says it runs on: a phone, a tablet, or
 *  a computer. An iPad may say it is a Mac: quiz-shell/first-layout.css covers what this gets wrong. */
export function firstLayoutOf(headers: Pick<Headers, "get">): QuizLayout {
  const agent = headers.get("user-agent") ?? "";
  if (/iPad|Tablet/i.test(agent)) return "medium";
  if (headers.get("sec-ch-ua-mobile") === "?1" || /iPhone|iPod|Mobile/i.test(agent))
    return "compact";
  return /Android/i.test(agent) ? "medium" : "wide";
}
