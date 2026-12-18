/**
 * Puts rendered pages (PNG) into a PDF of the format's exact size in mm, with a TrimBox and a BleedBox when it has
 * bleed, which is what a print shop reads to cut it. Used in the browser (client.ts).
 */
import { PDFDocument } from 'pdf-lib';
import { BLEED, type Format } from './kit.ts';

const pt = (mm: number) => (mm * 72) / 25.4;

export async function assemblePdf(title: string, f: Format, pngs: Uint8Array[]): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(`${title} · Plani27`);
  doc.setCreator('Plani27');
  const b = f.bleed ? BLEED : 0;
  const W = pt(f.w + 2 * b), H = pt(f.h + 2 * b);
  for (const png of pngs) {
    const image = await doc.embedPng(png);
    const p = doc.addPage([W, H]);
    p.drawImage(image, { x: 0, y: 0, width: W, height: H });
    if (b) {
      p.setBleedBox(0, 0, W, H);
      p.setTrimBox(pt(b), pt(b), pt(f.w), pt(f.h));
    }
  }
  return doc.save();
}
