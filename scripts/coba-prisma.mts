// Spike fondasi: memeriksa perilaku Prisma 7 + adapter pg terhadap database nyata.
// Semua percobaan dibatalkan (rollback), tidak ada data yang berubah.
// Pakai: npx tsx --env-file=.env.local scripts/coba-prisma.mts
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });
const ROLLBACK = new Error("rollback");

async function asUser<T>(userId: string, fn: (tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0]) => Promise<T>) {
  let out: T | undefined;
  try {
    await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`select set_config('app.user_id', ${userId}, true), set_config('role', 'authenticated', true)`;
      out = await fn(tx);
      throw ROLLBACK;
    });
  } catch (e) {
    if (e !== ROLLBACK) throw e;
  }
  return out;
}

function describe(e: unknown) {
  const x = e as { name?: string; code?: string; meta?: unknown; message?: string; cause?: unknown };
  return { name: x.name, code: x.code, meta: JSON.stringify(x.meta), cause: JSON.stringify(x.cause)?.slice(0, 300), message: x.message?.split("\n").slice(-3).join(" | ").slice(0, 300) };
}

async function expectError(label: string, fn: () => Promise<unknown>) {
  try {
    await fn();
    console.log(label, "-> tidak ada galat");
  } catch (e) {
    console.log(label, describe(e));
  }
}

const [admin] = await prisma.$queryRaw<{ id: string }[]>`select id from profiles where role = 'admin' and is_active limit 1`;
const [siswa] = await prisma.$queryRaw<{ id: string }[]>`select id from profiles where role = 'siswa' and is_active limit 1`;

// 1. Beberapa query paralel dalam satu transaksi + identitas terbaca
console.log(
  "1. Promise.all:",
  await asUser(siswa.id, async (tx) => {
    const [me, tasks, uid] = await Promise.all([
      tx.profiles.findMany({ select: { id: true, created_at: true } }),
      tx.tasks.count(),
      tx.$queryRaw<{ u: string; r: string }[]>`select public.current_uid()::text as u, current_user as r`,
    ]);
    return { profilTerlihat: me.length, tugas: tasks, uid: uid[0].u === siswa.id, role: uid[0].r, contohTanggal: me[0]?.created_at };
  }),
);

// 2. Pengaturan sesi hilang setelah transaksi
const after = await prisma.$queryRaw<{ u: string; r: string }[]>`select current_setting('app.user_id', true) as u, current_user as r`;
console.log("2. setelah transaksi:", after[0]);

// 3. Bentuk galat
await expectError("3a. RAISE dari trigger/fungsi (P0001)", () => asUser(admin.id, (tx) => tx.$executeRaw`select public.promote_class(gen_random_uuid(), null)`));
await expectError("3b. duplikat (23505) via create", () =>
  asUser(admin.id, async (tx) => {
    const s = await tx.subjects.findFirst({ select: { kode: true } });
    return tx.subjects.create({ data: { kode: s!.kode, nama: "x" } });
  }),
);
await expectError("3c. RLS menolak insert (42501)", () => asUser(siswa.id, (tx) => tx.subjects.createMany({ data: [{ kode: "ZZZ", nama: "x" }] })));
await expectError("3d. check constraint (23514)", () => asUser(admin.id, (tx) => tx.subjects.createMany({ data: [{ kode: "ZZ ZZ ZZ ZZ ZZ ZZ ZZ", nama: "" }] })));
await expectError("3e. update unik pada baris yang tersembunyi RLS", () =>
  asUser(siswa.id, async (tx) => {
    const [s] = await prisma.$queryRaw<{ id: string }[]>`select id from subjects limit 1`;
    return tx.subjects.update({ where: { id: s.id }, data: { nama: "x" } });
  }),
);
console.log(
  "3f. updateMany pada baris tersembunyi:",
  await asUser(siswa.id, (tx) => tx.subjects.updateMany({ data: { nama: "x" } })),
);

await prisma.$disconnect();
