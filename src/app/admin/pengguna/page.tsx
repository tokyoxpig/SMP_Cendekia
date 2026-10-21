import type { Metadata } from "next";
import Link from "next/link";
import { CaretRight, MagnifyingGlass, UsersThree } from "@phosphor-icons/react/dist/ssr";
import { db, requireRole } from "@/lib/auth/dal";
import { getActiveSemester } from "@/lib/data/queries";
import { getStudentGaps } from "@/lib/data/admin";
import { EmptyState, PageHeader, Sheet } from "@/components/ui/misc";
import { ButtonLink } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { StatusChip } from "@/components/ui/status-chip";
import { FormMessage } from "@/components/ui/form-message";
import { ROLE_LABEL, isRole } from "@/lib/roles";
import { cn } from "@/lib/cn";

export const metadata: Metadata = { title: "Pengguna" };

const FILTERS = [
  { value: "", label: "Semua" },
  { value: "siswa", label: "Siswa" },
  { value: "guru", label: "Guru" },
  { value: "admin", label: "Admin" },
];

// Saringan dari peringatan data di beranda Admin
const PERLU: Record<string, string> = {
  kelas: "Siswa yang belum masuk kelas di semester aktif",
  wa: "Siswa yang belum punya nomor WhatsApp wali",
};

type Row = {
  id: string;
  role: string;
  username: string;
  full_name: string;
  nomor_induk: string | null;
  is_active: boolean;
};

export default async function UsersPage({ searchParams }: PageProps<"/admin/pengguna">) {
  await requireRole("admin");
  const params = await searchParams;
  const perlu = typeof params.perlu === "string" && params.perlu in PERLU ? params.perlu : "";
  const peran = perlu ? "siswa" : typeof params.peran === "string" && isRole(params.peran) ? params.peran : "";
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 60) : "";

  const semester = await getActiveSemester();
  let users: Row[] = await db((tx) =>
    tx.profiles.findMany({
      where: {
        deleted_at: null,
        ...(peran ? { role: peran } : {}),
        ...(perlu ? { is_active: true } : {}),
        ...(q
          ? {
              OR: [
                { full_name: { contains: q, mode: "insensitive" as const } },
                { username: { contains: q, mode: "insensitive" as const } },
                { nomor_induk: { contains: q, mode: "insensitive" as const } },
              ],
            }
          : {}),
      },
      select: { id: true, role: true, username: true, full_name: true, nomor_induk: true, is_active: true },
      orderBy: { full_name: "asc" },
      take: perlu ? 1000 : 300,
    }),
  );
  if (perlu) {
    const gaps = await getStudentGaps(semester?.id ?? null);
    const need = perlu === "kelas" ? gaps.withoutClass : gaps.withoutWa;
    users = users.filter((u) => need.has(u.id));
  }

  // Kelas siswa pada semester aktif
  const studentIds = users.filter((u) => u.role === "siswa").map((u) => u.id);
  const classOf = new Map<string, string>();
  if (semester && studentIds.length) {
    const rows = await db((tx) =>
      tx.class_students.findMany({
        where: { student_id: { in: studentIds }, classes: { semester_id: semester.id } },
        select: { student_id: true, classes: { select: { nama: true } } },
      }),
    );
    for (const r of rows) {
      classOf.set(r.student_id, r.classes.nama);
    }
  }

  const filterHref = (value: string) => {
    const sp = new URLSearchParams();
    if (value) sp.set("peran", value);
    if (q) sp.set("q", q);
    const s = sp.toString();
    return s ? `/admin/pengguna?${s}` : "/admin/pengguna";
  };

  return (
    <>
      <PageHeader
        title="Pengguna"
        description="Akun siswa, guru, dan admin. Semua akun dibuat di sini."
        actions={
          <>
            <ButtonLink href="/admin/pengguna/impor" variant="kedua">
              Impor siswa (CSV)
            </ButtonLink>
            <ButtonLink href="/admin/pengguna/baru">Tambah pengguna</ButtonLink>
          </>
        }
      />

      {params.dihapus ? <FormMessage className="mb-4" state={{ success: "Pengguna dihapus. Riwayat datanya tetap tersimpan." }} /> : null}

      {perlu ? (
        <p className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md bg-(--emas-kuning-muda) px-4 py-3 text-sm">
          <span className="font-semibold text-tinta">
            {PERLU[perlu]} ({users.length})
          </span>
          <Link href="/admin/pengguna?peran=siswa" className="font-semibold text-(--emas-tautan) hover:underline">
            Tampilkan semua siswa
          </Link>
        </p>
      ) : null}

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <nav aria-label="Saring menurut peran" className="flex flex-wrap gap-1.5">
          {FILTERS.map((f) => (
            <Link
              key={f.value}
              href={filterHref(f.value)}
              aria-current={peran === f.value ? "page" : undefined}
              className={cn(
                "inline-flex min-h-9 items-center rounded-full border px-3.5 text-sm",
                peran === f.value
                  ? "border-biru bg-biru text-on-biru"
                  : "border-garis-kuat bg-lembar text-tinta-2 hover:text-tinta",
              )}
            >
              {f.label}
            </Link>
          ))}
        </nav>
        <form role="search" className="relative ml-auto w-full sm:w-72">
          {peran ? <input type="hidden" name="peran" value={peran} /> : null}
          {perlu ? <input type="hidden" name="perlu" value={perlu} /> : null}
          <label htmlFor="cari" className="sr-only">
            Cari nama, username, atau nomor induk
          </label>
          <MagnifyingGlass aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-tinta-2" />
          <Input id="cari" name="q" defaultValue={q} placeholder="Cari nama atau NIS" className="pl-9" />
        </form>
      </div>

      {users.length === 0 ? (
        <EmptyState
          icon={<UsersThree />}
          title={perlu ? "Tidak ada yang perlu dilengkapi" : q ? "Tidak ada yang cocok" : "Belum ada pengguna"}
          action={q || perlu ? undefined : <ButtonLink href="/admin/pengguna/baru">Tambah pengguna</ButtonLink>}
        >
          {perlu
            ? "Semua siswa aktif sudah lengkap untuk saringan ini."
            : q
              ? `Tidak ada pengguna dengan kata "${q}".`
              : "Mulai dengan menambahkan guru dan siswa, atau impor dari CSV."}
        </EmptyState>
      ) : (
        <Sheet className="divide-y divide-garis overflow-hidden">
          <div className="hidden grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_112px_16px] gap-4 px-4 py-2.5 text-sm font-medium text-tinta-2 md:grid">
            <span>Nama</span>
            <span>Peran</span>
            <span>Username</span>
            <span>Status</span>
            <span />
          </div>
          {users.map((u) => (
            <Link
              key={u.id}
              href={`/admin/pengguna/${u.id}`}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-4 py-3 hover:bg-lembar-2 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_112px_16px]"
            >
              <span className="min-w-0">
                <span className="block truncate font-medium">{u.full_name}</span>
                {u.nomor_induk ? <span className="angka block text-sm text-tinta-2">{u.nomor_induk}</span> : null}
              </span>
              <span className="text-sm text-tinta-2 md:text-base md:text-tinta">
                {ROLE_LABEL[u.role as keyof typeof ROLE_LABEL]}
                {classOf.get(u.id) ? <span className="text-tinta-2"> {classOf.get(u.id)}</span> : null}
              </span>
              <span className="hidden truncate text-tinta-2 md:block">{u.username}</span>
              <span>
                {u.is_active ? <StatusChip tone="sukses">Aktif</StatusChip> : <StatusChip tone="merah">Nonaktif</StatusChip>}
              </span>
              <CaretRight aria-hidden className="hidden size-4 text-tinta-2 md:block" />
            </Link>
          ))}
        </Sheet>
      )}
    </>
  );
}
