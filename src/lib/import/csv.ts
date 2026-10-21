// Pembaca CSV untuk impor akun (TR-15): hanya .csv UTF-8 sesuai template.
// Mengikuti RFC 4180 (kolom berkutip boleh berisi pemisah, baris baru, dan "" untuk
// tanda kutip). Pemisah koma atau titik koma (bawaan Excel berbahasa Indonesia).

export type CsvTable = { header: string[]; rows: { line: number; cells: string[] }[] };

// Berkas bukan UTF-8 (mis. disimpan Excel sebagai "CSV (Comma delimited)" dengan
// ANSI) ditolak agar huruf seperti é tidak berubah jadi karakter aneh.
export function decodeUtf8(bytes: Uint8Array): string | null {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
}

function detectDelimiter(firstLine: string) {
  const count = (ch: string) => firstLine.split(ch).length - 1;
  return count(";") > count(",") ? ";" : ",";
}

export function parseCsv(raw: string): CsvTable {
  // Buang BOM dari Excel ("CSV UTF-8") dan baris petunjuk "sep=;" bila ada
  let text = raw.replace(/^﻿/, "");
  let lineOffset = 0;
  const sep = /^sep=(.)\r?\n/i.exec(text);
  if (sep) {
    text = text.slice(sep[0].length);
    lineOffset = 1;
  }
  const delimiter = sep?.[1] ?? detectDelimiter(text.slice(0, text.search(/\r?\n|$/)));

  const records: { line: number; cells: string[] }[] = [];
  let cells: string[] = [];
  let cell = "";
  let quoted = false;
  let line = 1 + lineOffset;
  let start = line;

  const endCell = () => {
    cells.push(cell.trim());
    cell = "";
  };
  const endRecord = () => {
    endCell();
    if (cells.some((c) => c !== "")) records.push({ line: start, cells });
    cells = [];
    start = line;
  };

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else quoted = false;
      } else {
        if (ch === "\n") line++;
        cell += ch;
      }
    } else if (ch === '"' && cell.trim() === "") {
      cell = "";
      quoted = true;
    } else if (ch === delimiter) {
      endCell();
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      line++;
      endRecord();
    } else {
      cell += ch;
    }
  }
  if (cell !== "" || cells.length) endRecord();

  const [head, ...rows] = records;
  return {
    header: (head?.cells ?? []).map((h) => h.toLowerCase().replace(/\s+/g, "_")),
    rows,
  };
}

// Isi sel untuk berkas CSV keluaran. Nilai yang diawali = + - @ ditandai agar
// tidak dijalankan sebagai rumus saat dibuka di Excel.
export function csvCell(value: string | number | null | undefined) {
  let s = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[";,\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
