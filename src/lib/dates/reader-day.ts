// A day written on the server and said in the reader's own time zone: the payment page said January 3 where the
// portal said January 4 (2027-01-01). The server leaves a mark, and the browser fills it in. Pure.
export const dayMark = (at: Date | number) => `{day:${Number(at)}}`;

/** Without a zone: the reader's own, so only once the page is open in their browser. */
export const sayDays = (text: string, timeZone?: string) =>
  text.replace(/\{day:(\d+)\}/g, (_, at) =>
    new Date(Number(at)).toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone })
  );
