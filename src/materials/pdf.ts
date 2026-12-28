/**
 * Puts rendered pages (PNG, or JPEG for large formats) into a PDF of the format's exact size in mm, with a TrimBox and a BleedBox when it has
 * bleed, which is what a print shop reads to cut it. With `marks`, the page grows by MARGIN mm on every side and
 * carries crop marks at the trim, outside the bleed, for shops that ask for them. Used in the browser (client.ts).
 */
import { PDFDocument, rgb } from 'pdf-lib';
import { BLEED, type Format } from './kit.ts';
import { MATERIAL_LICENCE, partyTerms } from '../licencat.ts';

const pt = (mm: number) => (mm * 72) / 25.4;
/** Space around the bleed for the marks, and the marks' length; they start 1 mm outside the bleed. */
const MARGIN = 10;
const MARK = 6;

export async function assemblePdf(title: string, f: Format, pngs: Uint8Array[], marks = false): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(`${title} · Plani27`);
  doc.setCreator('Plani27');
  doc.setSubject(`Licenca: ${MATERIAL_LICENCE.name} ${MATERIAL_LICENCE.version}. ${partyTerms}`);
  const b = f.bleed ? BLEED : 0;
  const m = marks && b ? MARGIN : 0;
  const W = pt(f.w + 2 * b), H = pt(f.h + 2 * b);
  for (const png of pngs) {
    // JPEG (large formats) goes in as it is; PNG is re-encoded by pdf-lib.
    const image = png[0] === 0xff && png[1] === 0xd8 ? await doc.embedJpg(png) : await doc.embedPng(png);
    const p = doc.addPage([W + 2 * pt(m), H + 2 * pt(m)]);
    p.drawImage(image, { x: pt(m), y: pt(m), width: W, height: H });
    if (b) {
      p.setBleedBox(pt(m), pt(m), W, H);
      p.setTrimBox(pt(m + b), pt(m + b), pt(f.w), pt(f.h));
    }
    if (m) {
      const line = (x1: number, y1: number, x2: number, y2: number) =>
        p.drawLine({ start: { x: pt(x1), y: pt(y1) }, end: { x: pt(x2), y: pt(y2) }, thickness: 0.3, color: rgb(0, 0, 0) });
      const xs = [m + b, m + b + f.w], ys = [m + b, m + b + f.h];
      const out = b + 1;
      for (const x of xs) for (const y of ys) {
        const sx = x === xs[0] ? -1 : 1, sy = y === ys[0] ? -1 : 1;
        line(x, y + sy * out, x, y + sy * (out + MARK));
        line(x + sx * out, y, x + sx * (out + MARK), y);
      }
    }
  }
  return doc.save();
}
