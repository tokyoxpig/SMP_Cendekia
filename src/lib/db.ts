import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { serialize, type Plain } from "@/lib/db/serialize";

// Pembantu SQL mentah (Prisma.sql, Prisma.raw, Prisma.join) untuk view dan RPC
export { Prisma } from "@/generated/prisma/client";

// Satu-satunya pintu ke database (TR-01, TR-04). Aplikasi tidak pernah membaca
// atau menulis data sebagai pemilik tabel: setiap transaksi pindah ke role
// authenticated (tanpa BYPASSRLS) dan mengisi app.user_id, sehingga RLS selalu
// berlaku. Kredensial migrasi (MIGRATION_DATABASE_URL) tidak dipakai di sini.

function createPrisma() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL belum diisi di .env.local");
  return new PrismaClient({
    // Zona waktu sesi selalu UTC: hasil $queryRaw bertipe timestamptz dibaca tanpa
    // offset, jadi server Postgres yang memakai WIB (mis. VPS) akan bergeser 7 jam.
    // Tampilan tetap WIB karena diformat di aplikasi (T-07).
    adapter: new PrismaPg({ connectionString, max: 10, options: "-c TimeZone=UTC" }),
    // Impor CSV dan laporan ZIP bisa lebih lama dari bawaan 5 detik
    transactionOptions: { maxWait: 10_000, timeout: 15_000 },
  });
}

const globalForDb = globalThis as unknown as { prisma?: ReturnType<typeof createPrisma> };
const prisma = globalForDb.prisma ?? createPrisma();
if (process.env.NODE_ENV !== "production") globalForDb.prisma = prisma;

export type Tx = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

// Transaksi di dalam transaksi akan menunggu koneksi kedua dari pool dan bisa macet
const insideTx = new AsyncLocalStorage<true>();

// Saat banyak permintaan datang bersamaan (mis. prefetch tautan), pool bisa penuh dan
// transaksi gagal dimulai (P2028). Belum ada query yang berjalan, jadi aman dicoba sekali lagi.
function gagalMulai(error: unknown) {
  const e = error as { code?: string; message?: string };
  return e?.code === "P2028" && /unable to start a transaction/i.test(e.message ?? "");
}
// Koneksi yang diputus pooler (ConnectionClosed). Hanya diulang untuk transaksi baca-saja.
function koneksiPutus(error: unknown) {
  const e = error as { code?: string; message?: string; cause?: { kind?: string }; meta?: { driverAdapterError?: { cause?: { kind?: string } } } };
  return (
    e?.code === "P1017" ||
    e?.cause?.kind === "ConnectionClosed" ||
    e?.meta?.driverAdapterError?.cause?.kind === "ConnectionClosed" ||
    /closed the connection/i.test(e?.message ?? "")
  );
}
async function transaksi<T>(run: () => Promise<T>, bacaSaja = false): Promise<T> {
  try {
    return await run();
  } catch (error) {
    if (!gagalMulai(error) && !(bacaSaja && koneksiPutus(error))) throw error;
    return run();
  }
}

// Jalankan fn sebagai pengguna userId. Semua query di dalamnya memakai satu koneksi
// dan satu transaksi; jangan menangkap galat database di dalam fn (transaksi batal).
export async function withUser<T>(userId: string, fn: (tx: Tx) => Promise<T>, opts?: { timeout?: number }): Promise<Plain<T>> {
  if (insideTx.getStore()) throw new Error("withUser tidak boleh bersarang");
  const result = await transaksi(() =>
    prisma.$transaction(async (tx) => {
      await tx.$executeRaw`select set_config('app.user_id', ${userId}, true), set_config('role', 'authenticated', true)`;
      return insideTx.run(true, () => fn(tx));
    }, opts),
  );
  return serialize(result);
}

// Konteks sistem untuk login dan pemeriksaan sesi: hanya memanggil fungsi
// SECURITY DEFINER di skema private, juga sebagai role authenticated.
export async function withSystem<T>(fn: (tx: Tx) => Promise<T>, opts?: { bacaSaja?: boolean }): Promise<Plain<T>> {
  if (insideTx.getStore()) throw new Error("withSystem tidak boleh bersarang");
  const result = await transaksi(() =>
    prisma.$transaction(async (tx) => {
      await tx.$executeRaw`select set_config('app.user_id', '', true), set_config('role', 'authenticated', true)`;
      return insideTx.run(true, () => fn(tx));
    }),
    opts?.bacaSaja, // mis. cek sesi: hanya membaca, aman diulang bila koneksi diputus
  );
  return serialize(result);
}
