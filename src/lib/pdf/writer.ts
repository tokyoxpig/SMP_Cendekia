import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { rgb, type PDFDocument, type PDFFont, type PDFImage, type PDFPage } from "pdf-lib";

// Alat bersama untuk PDF buatan server (ringkasan laporan, daftar akun), memakai pdf-lib
// tanpa layanan berbayar (TR-11). Font standar Helvetica memakai pengodean WinAnsi.

export const A4: [number, number] = [595.28, 841.89];
export const MARGIN = 48;
const BOTTOM = 64; // ruang untuk kaki halaman
export const WIDTH = A4[0] - MARGIN * 2;
export const NAVY = rgb(4 / 255, 41 / 255, 109 / 255);
export const MUTED = rgb(0.35, 0.38, 0.45);
const LINE = rgb(0.82, 0.84, 0.88);
const HEAD_FILL = rgb(0.93, 0.95, 0.98);

// Karakter di luar WinAnsi membuat pdf-lib gagal, jadi diganti lebih dulu
const WIN_ANSI_EXTRA = new Set("€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ");
export function toWinAnsi(value: string) {
  return [...value.replace(/[\r\n\t]+/g, " ")]
    .map((ch) => {
      const code = ch.codePointAt(0) ?? 63;
      if ((code >= 32 && code <= 126) || (code >= 160 && code <= 255) || WIN_ANSI_EXTRA.has(ch)) return ch;
      const base = ch.normalize("NFKD").replace(/[̀-ͯ]/g, "");
      return base && [...base].every((c) => (c.codePointAt(0) ?? 0) < 127) ? base : "?";
    })
    .join("");
}

function wrap(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const words = toWinAnsi(text).split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  const fits = (s: string) => font.widthOfTextAtSize(s, size) <= maxWidth;
  for (let word of words) {
    // Kata yang lebih panjang dari kolom dipotong per huruf
    while (word.length > 1 && !fits(word)) {
      let cut = word.length - 1;
      while (cut > 1 && !fits(word.slice(0, cut))) cut--;
      if (line) {
        lines.push(line);
        line = "";
      }
      lines.push(word.slice(0, cut));
      word = word.slice(cut);
    }
    const next = line ? `${line} ${word}` : word;
    if (fits(next)) line = next;
    else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines.length ? lines : [""];
}

export type Column = { header: string; width: number; align?: "left" | "right" | "center" };

export class Writer {
  page!: PDFPage;
  y = 0;
  constructor(
    readonly doc: PDFDocument,
    readonly font: PDFFont,
    readonly bold: PDFFont,
  ) {
    this.newPage();
  }

  newPage() {
    this.page = this.doc.addPage(A4);
    this.y = A4[1] - MARGIN;
  }

  ensure(height: number) {
    if (this.y - height < BOTTOM) {
      this.newPage();
      return true;
    }
    return false;
  }

  text(value: string, opts: { x?: number; size?: number; bold?: boolean; color?: ReturnType<typeof rgb> } = {}) {
    const size = opts.size ?? 10;
    this.page.drawText(toWinAnsi(value), {
      x: opts.x ?? MARGIN,
      y: this.y - size,
      size,
      font: opts.bold ? this.bold : this.font,
      color: opts.color ?? rgb(0.1, 0.1, 0.12),
    });
  }

  paragraph(value: string, size = 10) {
    for (const line of wrap(value, this.font, size, WIDTH)) {
      this.ensure(size * 1.45);
      this.text(line, { size });
      this.y -= size * 1.45;
    }
  }

  heading(value: string) {
    this.ensure(40);
    this.y -= 14;
    this.text(value, { size: 12, bold: true, color: NAVY });
    this.y -= 17;
    this.page.drawLine({ start: { x: MARGIN, y: this.y }, end: { x: MARGIN + WIDTH, y: this.y }, thickness: 0.8, color: NAVY });
    this.y -= 8;
  }

  table(columns: Column[], rows: string[][], boldLast = false) {
    const size = 9;
    const lineH = size * 1.35;
    const pad = 4;
    const total = columns.reduce((s, c) => s + c.width, 0);
    const widths = columns.map((c) => (c.width / total) * WIDTH);

    const drawRow = (cells: string[], isHead: boolean, isBold: boolean) => {
      const font = isHead || isBold ? this.bold : this.font;
      const lines = cells.map((cell, i) => wrap(cell, font, size, widths[i] - pad * 2));
      const height = Math.max(...lines.map((l) => l.length)) * lineH + pad * 2;
      if (this.ensure(height) && !isHead) drawRow(columns.map((c) => c.header), true, false);
      if (isHead) {
        this.page.drawRectangle({ x: MARGIN, y: this.y - height, width: WIDTH, height, color: HEAD_FILL });
      }
      let x = MARGIN;
      lines.forEach((cellLines, i) => {
        cellLines.forEach((line, j) => {
          const w = font.widthOfTextAtSize(line, size);
          const align = columns[i].align ?? "left";
          const tx = align === "right" ? x + widths[i] - pad - w : align === "center" ? x + (widths[i] - w) / 2 : x + pad;
          this.page.drawText(line, { x: tx, y: this.y - pad - size - j * lineH + 1.5, size, font, color: isHead ? NAVY : rgb(0.1, 0.1, 0.12) });
        });
        x += widths[i];
      });
      this.y -= height;
      this.page.drawLine({ start: { x: MARGIN, y: this.y }, end: { x: MARGIN + WIDTH, y: this.y }, thickness: 0.5, color: LINE });
    };

    this.ensure(lineH * 3);
    drawRow(columns.map((c) => c.header), true, false);
    rows.forEach((row, i) => drawRow(row, false, boldLast && i === rows.length - 1));
    this.y -= 6;
  }
}

// Kop dokumen: logo, nama sekolah, judul, keterangan, lalu garis tebal
export function letterhead(w: Writer, opts: { school: string; title: string; subtitle: string; logo: PDFImage | null }) {
  const top = w.y;
  if (opts.logo) w.page.drawImage(opts.logo, { x: MARGIN, y: top - 46, width: 46, height: 46 });
  const x = opts.logo ? MARGIN + 58 : MARGIN;
  w.y = top - 2;
  w.text(opts.school, { x, size: 14, bold: true, color: NAVY });
  w.y -= 19;
  w.text(opts.title, { x, size: 11, bold: true });
  w.y -= 15;
  w.text(opts.subtitle, { x, size: 9, color: MUTED });
  w.y = top - 58;
  w.page.drawLine({ start: { x: MARGIN, y: w.y }, end: { x: MARGIN + WIDTH, y: w.y }, thickness: 1.5, color: NAVY });
  w.y -= 14;
}

// Kaki setiap halaman: keterangan di kiri, nomor halaman di kanan
export function pageFooter(doc: PDFDocument, font: PDFFont, note: string) {
  const pages = doc.getPages();
  pages.forEach((page, i) => {
    page.drawLine({ start: { x: MARGIN, y: 44 }, end: { x: MARGIN + WIDTH, y: 44 }, thickness: 0.5, color: LINE });
    page.drawText(toWinAnsi(note), { x: MARGIN, y: 30, size: 8, font, color: MUTED });
    const label = `Halaman ${i + 1} dari ${pages.length}`;
    page.drawText(label, { x: MARGIN + WIDTH - font.widthOfTextAtSize(label, 8), y: 30, size: 8, font, color: MUTED });
  });
}

export async function loadSchoolLogo() {
  try {
    return new Uint8Array(await readFile(join(process.cwd(), "public", "brand", "emblem.png")));
  } catch {
    return null; // dokumen tetap dibuat tanpa logo
  }
}
