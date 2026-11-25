import { normalizeWa } from "@/lib/phone";
import type { CsvTable } from "@/lib/import/csv";
import { pickUsername, usernameBase } from "@/lib/import/username";

// Pemeriksaan baris impor akun (US-03, TR-15). Dipakai dua kali dengan aturan
// yang sama: saat pratinjau, lalu diulang di server saat Konfirmasi sehingga isi
// pratinjau tidak bisa dipalsukan.

export type ImportKind = "siswa" | "guru";

export const IMPORT_COLUMNS: Record<ImportKind, { required: string[]; optional: string[] }> = {
  siswa: { required: ["nama", "nisn", "kelas", "nama_wali", "wa_wali"], optional: ["jenis_kelamin"] },
  guru: { required: ["nama", "nip"], optional: ["jenis_kelamin"] },
};

export const MAX_IMPORT_ROWS = 1000;

export type ImportRow = {
  line: number;
  nama: string;
  nomor: string | null; // NISN (siswa) atau NIP/NIY/NIK (guru)
  kelas: string | null;
  classId: string | null;
  namaWali: string | null;
  waWali: string | null;
  gender: "L" | "P" | null;
  username: string | null; // hanya untuk baris valid
  errors: string[];
};

export type ImportPreview = {
  kind: ImportKind;
  rows: ImportRow[];
  valid: number;
  invalid: number;
  notes: string[];
};

export type ImportContext = {
  // nama kelas (huruf besar) di semester aktif -> id
  classByName: Map<string, string>;
  // NISN siswa yang sudah terdaftar (termasuk di daftar Terhapus) -> username
  nisnTaken: Map<string, string>;
  // semua username yang sudah dipakai
  usernames: Set<string>;
};

const NISN = /^\d{3,20}$/;

export function checkHeader(table: CsvTable, kind: ImportKind): string | null {
  const missing = IMPORT_COLUMNS[kind].required.filter((c) => !table.header.includes(c));
  if (missing.length) {
    return `Kolom ${missing.join(", ")} tidak ditemukan. Pakai template ${kind === "siswa" ? "siswa" : "guru"} dan jangan ubah baris judulnya.`;
  }
  if (!table.rows.length) return "Berkas tidak berisi baris data.";
  if (table.rows.length > MAX_IMPORT_ROWS) return `Maksimal ${MAX_IMPORT_ROWS} baris per impor. Pecah berkas menjadi beberapa bagian.`;
  return null;
}

export function buildPreview(table: CsvTable, kind: ImportKind, ctx: ImportContext): ImportPreview {
  const col = (name: string) => table.header.indexOf(name);
  const taken = new Set(ctx.usernames);
  const nisnInFile = new Map<string, number>();
  const notes: string[] = [];
  const known = new Set([...IMPORT_COLUMNS[kind].required, ...IMPORT_COLUMNS[kind].optional]);
  const extra = table.header.filter((h) => h && !known.has(h));
  if (extra.length) notes.push(`Kolom ${extra.join(", ")} diabaikan.`);

  const rows = table.rows.map(({ line, cells }): ImportRow => {
    const get = (name: string) => (col(name) >= 0 ? (cells[col(name)] ?? "").trim() : "");
    const errors: string[] = [];

    const nama = get("nama").replace(/\s+/g, " ");
    if (!nama) errors.push("Nama kosong");
    else if (nama.length > 120) errors.push("Nama lebih dari 120 karakter");

    const genderRaw = get("jenis_kelamin").toUpperCase();
    const gender = genderRaw === "L" || genderRaw === "P" ? genderRaw : null;
    if (genderRaw && !gender) errors.push("Jenis kelamin harus L atau P");

    let nomor: string | null = null;
    let kelas: string | null = null;
    let classId: string | null = null;
    let namaWali: string | null = null;
    let waWali: string | null = null;

    if (kind === "siswa") {
      nomor = get("nisn") || null;
      if (nomor && !NISN.test(nomor)) {
        errors.push(
          /e\+/i.test(nomor)
            ? "NISN berubah jadi angka ilmiah oleh Excel. Format kolom NISN sebagai Teks lalu isi ulang"
            : "NISN hanya boleh berisi angka",
        );
      } else if (nomor) {
        const first = nisnInFile.get(nomor);
        if (first) errors.push(`NISN sama dengan baris ${first}`);
        else nisnInFile.set(nomor, line);
        const owner = ctx.nisnTaken.get(nomor);
        if (owner) errors.push(`NISN sudah terdaftar (akun ${owner})`);
        else if (!first && taken.has(nomor)) errors.push(`Username ${nomor} sudah dipakai akun lain`);
      }

      kelas = get("kelas").toUpperCase() || null;
      if (kelas) {
        classId = ctx.classByName.get(kelas) ?? null;
        if (!classId) errors.push(`Kelas ${kelas} tidak ada di semester aktif`);
      }

      namaWali = get("nama_wali").replace(/\s+/g, " ") || null;
      if (namaWali && namaWali.length > 120) errors.push("Nama wali lebih dari 120 karakter");
      const wa = normalizeWa(get("wa_wali"));
      if ("error" in wa) errors.push(`Nomor WhatsApp wali salah format (${get("wa_wali")})`);
      else waWali = wa.value;
    } else {
      nomor = get("nip") || null;
      if (nomor && nomor.length > 40) errors.push("NIP/NIY/NIK lebih dari 40 karakter");
    }

    // Username hanya dibagikan ke baris valid agar nomor urut tidak loncat
    const username = errors.length ? null : pickUsername(kind === "siswa" && nomor ? nomor : usernameBase(nama), taken);
    return { line, nama, nomor, kelas, classId, namaWali, waWali, gender, username, errors };
  });

  const invalid = rows.filter((r) => r.errors.length).length;
  return { kind, rows, valid: rows.length - invalid, invalid, notes };
}
