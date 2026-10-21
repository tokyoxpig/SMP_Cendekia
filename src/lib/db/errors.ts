// Mengambil kode dan pesan galat Postgres dari bentuk apa pun yang mungkin
// muncul: galat supabase-js ({code, message}) atau galat Prisma dengan adapter pg,
// yang menyimpan kode asli di meta.driverAdapterError.cause.originalCode.
export type PgError = { code?: string; message?: string };

type PrismaLike = {
  code?: string;
  message?: string;
  meta?: { driverAdapterError?: { cause?: { originalCode?: string; originalMessage?: string; code?: string; message?: string } } };
};

export function pgErrorOf(error: unknown): PgError | null {
  if (!error || typeof error !== "object") return null;
  const e = error as PrismaLike;
  const cause = e.meta?.driverAdapterError?.cause;
  if (cause) return { code: cause.originalCode ?? cause.code, message: cause.originalMessage ?? cause.message };
  // Prisma tanpa galat adapter: P2002 = duplikat, P2025 = baris tidak ditemukan / tersembunyi RLS
  if (e.code === "P2002") return { code: "23505", message: e.message };
  if (e.code === "P2025") return { code: "P2025", message: e.message };
  if (typeof e.code === "string") return { code: e.code, message: e.message };
  return null;
}
