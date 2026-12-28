/** Whether a request comes from one of our own pages. For what costs money: a form on another site sends its
 *  visitor's cookies too. */
export function fromOurPage(req: Request): boolean {
  const from = req.headers.get("origin");
  const host = req.headers.get("host") ?? new URL(req.url).host;
  return !from || from.replace(/^https?:\/\//, "") === host;
}
