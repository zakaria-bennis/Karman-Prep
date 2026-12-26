/*
 * The museum's paintings, and where they hang: in the two frames of every bay that holds no exhibit and no words of a
 * study. All are free of rights (the Art Institute of Chicago marks each one "public domain"; its records were read
 * 2026-12-25). Plain facts, tested without a browser; paintings.ts hangs them.
 */
import { STOPS, WEEK, lap } from "./plan";

/** The paintings, in the order they hang: left frame, right frame, and on. The right frame is the narrower one. `id` is the museum's own number:
 *  artic.edu/artworks/<id>. `shape` is width over height. */
export const PAINTINGS = [
  {
    id: 14620,
    by: "Claude Monet",
    name: "Cliff Walk at Pourville",
    year: "1882",
    shape: 6356 / 5090,
  },
  { id: 87088, by: "Claude Monet", name: "Water Lily Pond", year: "1900", shape: 5448 / 4845 },
  {
    id: 16554,
    by: "Claude Monet",
    name: "The Artist's House at Argenteuil",
    year: "1873",
    shape: 5928 / 4842,
  },
  { id: 94127, by: "George Inness", name: "Crossing the Ford", year: "1848", shape: 7586 / 6729 },
  { id: 8971, by: "Winslow Homer", name: "Coast of Maine", year: "1893", shape: 2823 / 2250 },
  {
    id: 20534,
    by: "Henri Fantin-Latour",
    name: "Roses in a Bowl",
    year: "1881",
    shape: 2697 / 2250,
  },
  { id: 96559, by: "Alfred Sisley", name: "A Turn in the Road", year: "1873", shape: 8101 / 6456 },
  {
    id: 58984,
    by: "Alfred Sisley",
    name: "Landscape along the Seine with the Institut de France and the Pont des Arts",
    year: "c. 1875",
    shape: 2606 / 2250,
  },
  {
    id: 16617,
    by: "Pierre-Auguste Renoir",
    name: "Chrysanthemums",
    year: "1881–82",
    shape: 2703 / 2250,
  },
  {
    id: 120296,
    by: "William Merritt Chase",
    name: "Wind-Swept Sands",
    year: "1894",
    shape: 2630 / 2250,
  },
  {
    id: 16343,
    by: "Jan van de Cappelle",
    name: "Fishing Boats in a Calm",
    year: "1651",
    shape: 9382 / 7465,
  },
  {
    id: 95654,
    by: "Pierre-Auguste Renoir",
    name: "Near the Lake",
    year: "1879–80",
    shape: 13618 / 11401,
  },
] as const;

/** The stops whose two frames are free: the entrance, and the week that ends a lap. */
const FREE = [0, WEEK].filter((k) => k >= 0);
/** After this many laps the same paintings hang in the same places again. */
export const ROUNDS = PAINTINGS.length / (2 * FREE.length);

/** Which two paintings hang in bay `n` of the endless hall; none where an exhibit or its words have the frames. */
export function hanging(n: number): [number, number] | null {
  const place = FREE.indexOf(lap(n));
  if (place < 0) return null;
  const round = Math.floor(n / STOPS) * FREE.length + place;
  const first = (((round * 2) % PAINTINGS.length) + PAINTINGS.length) % PAINTINGS.length;
  return [first, first + 1];
}
