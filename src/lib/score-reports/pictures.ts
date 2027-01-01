import "server-only";
/*
 * A score report's pages as pictures, with every word that is not the report's own painted over (cover.ts):
 * the model reads pictures, not PDFs, and must not be told whose report it is. Null when that cannot be
 * promised, because the page is a photograph or its words cannot be told from its drawing: then nothing is
 * sent and a person reads it.
 *
 * Drawn by PDFium, the engine in Chrome. In the Worker its compiled file is handed over at the start
 * (scripts/build/patch-cf-worker.mjs), since a Worker may not compile one itself.
 */
import type { WrappedPdfiumModule } from "@embedpdf/pdfium";
import { coveredIn, namesIn, nameWords } from "./cover";
import { toPng } from "./png";

/** The scores are on the first page or two. */
const PAGES = 3;
/** The model shrinks anything larger to about this many dots (DeepSeek's vision guide, December 2026). */
const DOTS = 1300 * 1300;
/** A picture on the page larger than this share of it may be a scan, with a name nobody can find. */
const SCAN = 0.2;
const COVER = 0xffb4b4b4;
const IMAGE = 3;
const FORM = 5;

declare global {
  var __karmanPdfium: WebAssembly.Module | undefined;
}

let ready: Promise<WrappedPdfiumModule> | null = null;
async function engine(): Promise<WrappedPdfiumModule> {
  const { init } = await import("@embedpdf/pdfium");
  const built = globalThis.__karmanPdfium;
  const options = built
    ? {
        instantiateWasm: (
          imports: WebAssembly.Imports,
          done: (i: WebAssembly.Instance, m: WebAssembly.Module) => void
        ) => {
          const instance = new WebAssembly.Instance(built, imports);
          done(instance, built);
          return instance.exports;
        },
      }
    : { wasmBinary: await fromDisk() };
  const pdf = await init(options as Parameters<typeof init>[0]);
  pdf.PDFiumExt_Init();
  return pdf;
}

/** On a computer, where there is a disk. */
async function fromDisk(): Promise<ArrayBuffer> {
  const { readFile } = await import("node:fs/promises");
  const { join } = await import("node:path");
  const file = join(process.cwd(), "node_modules/@embedpdf/pdfium/dist/pdfium.wasm");
  return new Uint8Array(await readFile(file)).buffer;
}

/** The engine's memory, asked for each time: it is another one once it has grown. */
const bytesOf = (mem: unknown) => (mem as { HEAPU8: Uint8Array }).HEAPU8;

type Word = { text: string; box: [number, number, number, number] };

/** The page's words, line by line, each with its place in the page's own measure. */
function linesOf(pdf: WrappedPdfiumModule, page: number): Word[][] {
  const mem = pdf.pdfium;
  const text = pdf.FPDFText_LoadPage(page);
  const at = mem.wasmExports.malloc(32);
  const lines: Word[][] = [[]];
  let word: Word | null = null;
  try {
    const n = pdf.FPDFText_CountChars(text);
    for (let i = 0; i < n; i++) {
      const c = String.fromCodePoint(pdf.FPDFText_GetUnicode(text, i) || 32);
      if (/\s/.test(c)) {
        word = null;
        if (/[\r\n]/.test(c) && lines[lines.length - 1].length) lines.push([]);
        continue;
      }
      if (!pdf.FPDFText_GetCharBox(text, i, at, at + 8, at + 16, at + 24)) continue;
      const [left, right, bottom, top] = [0, 8, 16, 24].map((o) => mem.getValue(at + o, "double"));
      // what stands well apart is another word, even with no space written between
      if (!word || left - word.box[1] > (top - bottom) * 1.5 || left < word.box[0] - 1) {
        word = { text: "", box: [left, right, bottom, top] };
        lines[lines.length - 1].push(word);
      }
      word.text += c;
      const b = word.box;
      word.box = [
        Math.min(b[0], left),
        Math.max(b[1], right),
        Math.min(b[2], bottom),
        Math.max(b[3], top),
      ];
    }
  } finally {
    mem.wasmExports.free(at);
    pdf.FPDFText_ClosePage(text);
  }
  return lines;
}

/** Whether a picture large enough to be a scan lies on the page. One inside a drawing counts at any size. */
function scanned(pdf: WrappedPdfiumModule, page: number, area: number): boolean {
  const mem = pdf.pdfium;
  const at = mem.wasmExports.malloc(16);
  try {
    for (let i = 0, n = pdf.FPDFPage_CountObjects(page); i < n; i++) {
      const thing = pdf.FPDFPage_GetObject(page, i);
      const kind = pdf.FPDFPageObj_GetType(thing);
      if (kind === FORM) {
        for (let k = 0, m = pdf.FPDFFormObj_CountObjects(thing); k < m; k++)
          if ([IMAGE, FORM].includes(pdf.FPDFPageObj_GetType(pdf.FPDFFormObj_GetObject(thing, k))))
            return true;
      }
      if (kind !== IMAGE || !pdf.FPDFPageObj_GetBounds(thing, at, at + 4, at + 8, at + 12))
        continue;
      const [l, b, r, t] = [0, 4, 8, 12].map((o) => mem.getValue(at + o, "float"));
      if (((r - l) * (t - b)) / area > SCAN) return true;
    }
    return false;
  } finally {
    mem.wasmExports.free(at);
  }
}

async function draw(
  pdf: WrappedPdfiumModule,
  page: number,
  lines: Word[][],
  names: ReadonlySet<string>,
  year: number
): Promise<Uint8Array | null> {
  const mem = pdf.pdfium;
  const [w, h] = [pdf.FPDF_GetPageWidthF(page), pdf.FPDF_GetPageHeightF(page)];
  if (!(w > 0 && h > 0) || scanned(pdf, page, w * h)) return null;
  const scale = Math.sqrt(DOTS / (w * h));
  const [width, height] = [Math.round(w * scale), Math.round(h * scale)];
  const bitmap = pdf.FPDFBitmap_Create(width, height, 0);
  const at = mem.wasmExports.malloc(8);
  try {
    pdf.FPDFBitmap_FillRect(bitmap, 0, 0, width, height, 0xffffffff);
    // notes laid over the page are left out: their words could not be covered
    pdf.FPDF_RenderPageBitmap(bitmap, page, 0, 0, width, height, 0, 0);
    const dot = (x: number, y: number) => {
      pdf.FPDF_PageToDevice(page, 0, 0, width, height, 0, x, y, at, at + 4);
      return [mem.getValue(at, "i32"), mem.getValue(at + 4, "i32")];
    };
    for (const line of lines) {
      const hide = coveredIn(
        line.map((word) => word.text),
        names,
        year
      );
      line.forEach((word, i) => {
        if (!hide[i]) return;
        const [x1, y1] = dot(word.box[0], word.box[3]);
        const [x2, y2] = dot(word.box[1], word.box[2]);
        pdf.FPDFBitmap_FillRect(
          bitmap,
          Math.min(x1, x2) - 4,
          Math.min(y1, y2) - 5,
          Math.abs(x2 - x1) + 8,
          Math.abs(y2 - y1) + 10,
          COVER
        );
      });
    }
    const stride = pdf.FPDFBitmap_GetStride(bitmap);
    const from = pdf.FPDFBitmap_GetBuffer(bitmap);
    return await toPng(bytesOf(mem).slice(from, from + stride * height), width, height, stride);
  } finally {
    mem.wasmExports.free(at);
    pdf.FPDFBitmap_Destroy(bitmap);
  }
}

/** The first pages as PNG data addresses, or null when nothing may be sent. Never throws. */
export async function reportPictures(
  file: Uint8Array,
  names: readonly (string | null)[],
  year = new Date().getUTCFullYear()
): Promise<string[] | null> {
  try {
    const pdf = await (ready ??= engine());
    const mem = pdf.pdfium;
    const at = mem.wasmExports.malloc(file.length);
    bytesOf(mem).set(file, at);
    const doc = pdf.FPDF_LoadMemDocument(at, file.length, "");
    const out: string[] = [];
    try {
      if (!doc) return null;
      const own = nameWords(names);
      let named = false;
      for (let i = 0; i < Math.min(PAGES, pdf.FPDF_GetPageCount(doc)); i++) {
        const page = pdf.FPDF_LoadPage(doc, i);
        if (!page) return null;
        try {
          const lines = linesOf(pdf, page);
          // the name was found among the page's words, so what is drawn is what is read
          named ||= namesIn(
            lines.flat().map((word) => word.text),
            own
          );
          if (i === 0 && !named) return null;
          const png = await draw(pdf, page, lines, own, year);
          if (!png) return null;
          out.push(`data:image/png;base64,${Buffer.from(png).toString("base64")}`);
        } finally {
          pdf.FPDF_ClosePage(page);
        }
      }
      return out.length ? out : null;
    } finally {
      if (doc) pdf.FPDF_CloseDocument(doc);
      mem.wasmExports.free(at);
    }
  } catch (error) {
    ready = null;
    console.error("[score-report] not drawn:", error instanceof Error ? error.name : "unknown");
    return null;
  }
}
