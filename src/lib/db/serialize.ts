// Hasil Prisma berisi Date dan Decimal, sedangkan tipe aplikasi (dan data dari
// PostgREST sebelumnya) memakai teks ISO dan angka biasa. serialize() menyamakan
// bentuknya di batas lapisan data agar komponen tidak perlu tahu sumbernya.

// Kolom bertipe date (bukan timestamptz): ditampilkan sebagai "YYYY-MM-DD"
const DATE_ONLY = new Set(["meeting_date", "starts_on", "ends_on", "tanggal"]);

type Decimalish = { toNumber(): number; d: unknown; e: unknown; s: unknown };
const isDecimal = (v: unknown): v is Decimalish =>
  typeof v === "object" && v !== null && "toNumber" in v && "d" in v && "e" in v && "s" in v;

export type Plain<T> = T extends Date
  ? string
  : T extends bigint
    ? number
    : T extends Decimalish
      ? number
      : T extends readonly unknown[]
        ? { [K in keyof T]: Plain<T[K]> } // mempertahankan bentuk tuple hasil Promise.all
        : T extends object
          ? { [K in keyof T]: Plain<T[K]> }
          : T;

function convert(value: unknown, key?: string): unknown {
  if (value instanceof Date) return key && DATE_ONLY.has(key) ? value.toISOString().slice(0, 10) : value.toISOString();
  if (typeof value === "bigint") return Number(value);
  if (isDecimal(value)) return value.toNumber();
  if (Array.isArray(value)) return value.map((v) => convert(v));
  if (value && typeof value === "object" && Object.getPrototypeOf(value) === Object.prototype) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) out[k] = convert(v, k);
    return out;
  }
  return value;
}

export function serialize<T>(value: T): Plain<T> {
  return convert(value) as Plain<T>;
}

// Teks "YYYY-MM-DD" dari formulir menjadi Date untuk kolom bertipe date
export function toDbDate(day: string) {
  return new Date(`${day}T00:00:00.000Z`);
}
