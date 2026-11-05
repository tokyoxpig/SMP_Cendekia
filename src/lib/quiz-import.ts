import { unzipSync } from "fflate";

// Impor soal kuis dari teks (paste, .txt, atau .docx). Tambahan untuk guru agar
// tidak mengetik soal satu per satu; pembuatan soal manual tetap ada (US-08/09).
// Berkas ini dipakai di browser (pratinjau) dan di server (yang menyimpan), jadi
// tidak boleh mengimpor modul server-only. Server selalu mengurai ulang teksnya.
//
// Format template:
//   1. Ibukota Indonesia adalah ...
//   A. Bandung
//   B. Jakarta
//   KUNCI: B
//   POIN: 2
//
//   2. Jelaskan proses fotosintesis!     <- tanpa pilihan = esai
//   POIN: 10

export const IMPORT_MAX_QUESTIONS = 100;
export const IMPORT_MAX_CHARS = 200_000;
const MAX_OPTIONS = 5; // R-20: 2 sampai 5 pilihan (sama dengan PG_MAX_OPTIONS)
const LETTERS = "ABCDE";

export type ImportedQuestion = {
  number: number; // nomor urut di teks (untuk pesan)
  type: "pg" | "esai";
  prompt: string;
  options: string[];
  correct: number | null; // indeks pada options
  points: number;
  errors: string[];
};

export const IMPORT_TEMPLATE = `1. Ibukota Indonesia adalah ...
A. Bandung
B. Jakarta
C. Surabaya
D. Medan
KUNCI: B
POIN: 2

2. Hewan yang bernapas dengan insang adalah ...
A. Ikan
B. Kucing
C. Burung
KUNCI: A

3. Jelaskan proses fotosintesis dengan bahasamu sendiri!
POIN: 10
`;

// Nomor soal "1.". "1)" sengaja tidak dihitung agar daftar pernyataan di dalam
// soal (1), 2), ...) tetap ikut pertanyaan.
const QUESTION_RE = /^\d{1,3}\s*\.\s*(.*)$/;
// Pilihan "A." / "a)". Huruf F ikut dibaca agar kelebihan pilihan dilaporkan;
// huruf lain (mis. "I.") jadi teks biasa.
const OPTION_RE = /^([A-Fa-f])\s*[.)]\s+(.*)$/;
const KEY_RE = /^kunci(?:\s+jawaban)?\s*[:=]\s*(.*)$/i;
const POINTS_RE = /^(?:poin|skor|bobot)\s*[:=]\s*(.*)$/i;

type Draft = { number: number; promptLines: string[]; options: { letter: string; text: string }[]; key: string | null; points: string | null };

export function parseQuizText(raw: string): ImportedQuestion[] {
  const lines = raw.replace(/\r\n?/g, "\n").split("\n").map((l) => l.replace(/ /g, " ").trim());
  const drafts: Draft[] = [];
  let current: Draft | null = null;

  for (const line of lines) {
    if (!line) continue;

    const q = line.match(QUESTION_RE);
    // Baris "1." memulai soal baru, kecuali sedang di soal yang belum punya teks sama sekali
    if (q && (q[1] || !current || current.promptLines.length || current.options.length)) {
      current = { number: drafts.length + 1, promptLines: q[1] ? [q[1]] : [], options: [], key: null, points: null };
      drafts.push(current);
      continue;
    }
    // Teks sebelum soal pertama (judul, petunjuk) diabaikan
    if (!current) continue;

    const key = line.match(KEY_RE);
    if (key) {
      current.key = key[1].trim();
      continue;
    }
    const points = line.match(POINTS_RE);
    if (points) {
      current.points = points[1].trim();
      continue;
    }
    const opt = line.match(OPTION_RE);
    if (opt && current.promptLines.length) {
      current.options.push({ letter: opt[1].toUpperCase(), text: opt[2].trim() });
      continue;
    }
    // Baris lanjutan: ikut pertanyaan bila pilihan belum mulai, selain itu ikut pilihan terakhir
    const last = current.options.at(-1);
    if (last) last.text = `${last.text} ${line}`;
    else current.promptLines.push(line);
  }

  return drafts.map(finish);
}

function finish(d: Draft): ImportedQuestion {
  const errors: string[] = [];
  const prompt = d.promptLines.join("\n").trim();
  if (!prompt) errors.push("Teks pertanyaan kosong.");

  const type = d.options.length ? "pg" : "esai";
  const options = d.options.map((o) => o.text);

  let correct: number | null = null;
  if (type === "pg") {
    const expected = LETTERS.slice(0, d.options.length).split("");
    if (d.options.length > MAX_OPTIONS) errors.push("Pilihan ganda paling banyak 5 pilihan (A sampai E).");
    else if (d.options.length < 2) errors.push("Pilihan ganda butuh minimal 2 pilihan.");
    else if (d.options.some((o, i) => o.letter !== expected[i])) errors.push(`Huruf pilihan harus berurutan ${expected.join(", ")}.`);
    if (d.options.some((o) => !o.text)) errors.push("Ada pilihan jawaban yang kosong.");

    // US-6: soal PG tanpa kunci jawaban ditolak
    if (!d.key) errors.push("Kunci jawaban belum diisi (tambahkan baris KUNCI: huruf).");
    else {
      const letter = d.key.toUpperCase().replace(/[.)\s]/g, "");
      const index = d.options.findIndex((o) => o.letter === letter);
      if (letter.length !== 1 || index < 0) errors.push(`Kunci "${d.key}" tidak cocok dengan pilihan yang ada.`);
      else correct = index;
    }
  } else if (d.key) {
    errors.push("Soal esai tidak memakai KUNCI. Hapus barisnya, atau tambahkan pilihan A, B, ... bila ini pilihan ganda.");
  }

  let points = 1;
  if (d.points !== null) {
    points = Number(d.points.replace(",", "."));
    if (!Number.isFinite(points) || points <= 0 || points > 100) {
      errors.push(`Poin "${d.points}" tidak valid. Isi angka 0,5 sampai 100.`);
      points = 1;
    }
  }

  return { number: d.number, type, prompt, options, correct, points, errors };
}

// Teks dari .docx: satu paragraf satu baris. Paragraf dengan penomoran otomatis Word
// tidak menyimpan angkanya di teks, jadi nomornya ditulis ulang: level 1 = soal
// ("1.", "2.", ...), level 2 ke bawah = pilihan ("A.", "B.", ... mulai lagi per soal).
// Mengembalikan null bila berkas bukan .docx.
export function docxToText(bytes: Uint8Array): string | null {
  let xml: string;
  try {
    const files = unzipSync(bytes, { filter: (f) => f.name === "word/document.xml" });
    const doc = files["word/document.xml"];
    if (!doc) return null;
    xml = new TextDecoder("utf-8").decode(doc);
  } catch {
    return null;
  }

  const paragraphs = xml.match(/<w:p[ >][\s\S]*?<\/w:p>/g) ?? [];
  let question = 0;
  let option = 0;
  return paragraphs
    .map((p) => {
      const text = (p.match(/<w:t(?:\s[^>]*)?>[^<]*<\/w:t>|<w:tab\/>|<w:br\/>/g) ?? [])
        .map((part) => (part.startsWith("<w:tab") ? " " : part.startsWith("<w:br") ? "\n" : decodeXml(part.replace(/<[^>]+>/g, ""))))
        .join("");
      const numbered = /<w:numPr>/.test(p) && !/<w:numId w:val="0"\/>/.test(p);
      if (!numbered || !text.trim()) return text;
      const level = Number(p.match(/<w:ilvl w:val="(\d+)"\/>/)?.[1] ?? 0);
      if (level === 0) {
        option = 0;
        return `${++question}. ${text}`;
      }
      return `${String.fromCharCode(65 + Math.min(option++, 25))}. ${text}`;
    })
    .join("\n");
}

function decodeXml(s: string) {
  return s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}
