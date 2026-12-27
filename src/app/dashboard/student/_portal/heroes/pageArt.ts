// The print on the Library's open book. Drawn on a second thread where the browser has one (press.worker.ts), so nothing
// here may touch the page.
type Pen = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

/* dark enough to read from the page (founder, 2026-11-15: "somewhat readable") */
const INK = "rgba(34, 22, 14, 0.95)";

/* The pages carry the opening of the Odyssey, Book I, in Samuel Butler's translation of 1900 (out of
   copyright), set to be read from the page, with a glow rising off it (founder, 2026-11-15).
   Typed from memory: check it against a printed Butler before this ships. */
const ODYSSEY =
  "Tell me, O Muse, of that ingenious hero who travelled far and wide after he had sacked the famous town of Troy. " +
  "Many cities did he visit, and many were the nations with whose manners and customs he was acquainted; moreover " +
  "he suffered much by sea while trying to save his own life and bring his men safely home; but do what he might he " +
  "could not save his men, for they perished through their own sheer folly in eating the cattle of the Sun-god " +
  "Hyperion; so the god prevented them from ever reaching home. Tell me, too, about all these things, oh daughter " +
  "of Jove, from whatsoever source you may know them. So now all who escaped death in battle or by shipwreck had " +
  "got safely home except Ulysses, and he, though he was longing to return to his wife and country, was detained by " +
  "the goddess Calypso, who had got him into a large cave and wanted to marry him. But as years went by, there came " +
  "a time when the gods settled that he should go back to Ithaca; even then, however, when he was among his own " +
  "people, his troubles were not yet over; nevertheless all the gods had now begun to pity him except Neptune, who " +
  "still persecuted him without ceasing and would not let him get home.";
const WORDS = ODYSSEY.split(" ");

/** Leaves that turn, each with print on both faces. */
export const LEAVES = 5;
const K = 1.375;
const w = 512;
const h = 704;
/** A page's size in points. */
export const PAGE = { wide: w * K, tall: h * K };

/** One printed page of the Odyssey, drawn on a canvas. Each page number begins further into the text,
 *  so every leaf that turns shows a different page. Page 0 carries the heading. */
export function drawPage(g: Pen, n: number) {
  g.scale(K, K);
  g.fillStyle = "#f3e6cd";
  g.fillRect(0, 0, w, h);
  let seed = 5 + n * 4;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // old paper: broad faint clouds, a browner edge, and its fibres
  for (let i = 0; i < 26; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    const r = 40 + rnd() * 130;
    const cloud = g.createRadialGradient(x, y, 0, x, y, r);
    cloud.addColorStop(0, `rgba(${rnd() > 0.5 ? "176, 138, 86" : "255, 248, 230"}, 0.09)`);
    cloud.addColorStop(1, "rgba(176, 138, 86, 0)");
    g.fillStyle = cloud;
    g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  const outer = n % 2 === 0 ? 0 : w;
  const edge = g.createLinearGradient(outer, 0, Math.abs(outer - 60), 0);
  edge.addColorStop(0, "rgba(140, 98, 52, 0.26)");
  edge.addColorStop(1, "rgba(140, 98, 52, 0)");
  g.fillStyle = edge;
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 1500; i++) {
    g.strokeStyle = `rgba(${rnd() > 0.45 ? "110, 80, 46" : "255, 250, 236"}, ${0.04 + rnd() * 0.08})`;
    g.lineWidth = 0.5;
    const x = rnd() * w;
    const y = rnd() * h;
    const a = rnd() * 6.3;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * 5, y + Math.sin(a) * 5);
    g.stroke();
  }

  const x0 = n % 2 === 0 ? 50 : 60;
  const width = w - 110;
  let y = 64;
  g.fillStyle = INK;
  g.textBaseline = "alphabetic";
  if (n === 0) {
    g.textAlign = "center";
    g.font = "600 12px Georgia, 'Times New Roman', serif";
    g.fillText("T H E   O D Y S S E Y", w / 2 - 5, y);
    y += 30;
    g.font = "italic 22px Georgia, 'Times New Roman', serif";
    g.fillText("Book I", w / 2 - 5, y);
    y += 18;
    g.fillRect(w / 2 - 45, y, 80, 1);
    y += 34;
  }
  // the text runs on from page to page, comes round again when it ends, and is set full to both margins
  g.textAlign = "left";
  g.font = "500 15.5px Georgia, 'Times New Roman', serif";
  let at = (n * 97) % WORDS.length;
  let line: string[] = [];
  while (y < h - 62) {
    const word = WORDS[at % WORDS.length];
    if (line.length && g.measureText([...line, word].join(" ")).width > width) {
      const words = line.reduce((sum, one) => sum + g.measureText(one).width, 0);
      const gap = (width - words) / Math.max(1, line.length - 1);
      let x = x0;
      for (const one of line) {
        // no two letters of old type take the same ink
        g.globalAlpha = 0.82 + rnd() * 0.18;
        g.fillText(one, x, y);
        x += g.measureText(one).width + gap;
      }
      g.globalAlpha = 1;
      y += 23;
      line = [];
    } else {
      line.push(word);
      at++;
    }
  }
  g.font = "12px Georgia, 'Times New Roman', serif";
  g.textAlign = "center";
  g.fillText(String(1 + n), w / 2, h - 34);
}
