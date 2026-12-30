// Which visitor an address belongs to, for every count kept by address (rate-limit.ts, site-ask/limit.ts).

/** The part of an address that names one visitor: an IPv4 address whole, an IPv6 address by its /64
 *  network. */
export function networkOf(address: string): string {
  const plain = address
    .trim()
    .toLowerCase()
    .replace(/^\[|\]$/g, "")
    .split("%")[0];
  if (!plain.includes(":")) return plain;
  // an IPv4 address written as IPv6 ("::ffff:1.2.3.4") is that IPv4 address
  const mapped = plain.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mapped) return mapped[1];
  const [head, tail = ""] = plain.split("::");
  const front = head ? head.split(":") : [];
  const back = plain.includes("::") ? (tail ? tail.split(":") : []) : [];
  const groups = plain.includes("::")
    ? [...front, ...Array(Math.max(0, 8 - front.length - back.length)).fill("0"), ...back]
    : front;
  return `${groups
    .slice(0, 4)
    .map((g) => (g || "0").replace(/^0+(?=.)/, ""))
    .join(":")}::/64`;
}
