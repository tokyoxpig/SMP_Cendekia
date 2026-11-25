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
import { ActionForm } from "@/components/ui/action-form";
import { ROLE_LABEL, isRole } from "@/lib/roles";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/cn";
import { hardDeleteUser, restoreUser } from "@/app/admin/actions";

export const metadata: Metadata = { title: "Pengguna" };

const FILTERS = [
  { value: "", label: "Semua" },
  { value: "siswa", label: "Siswa" },
  { value: "guru", label: "Guru" },
  { value: "admin", label: "Admin" },
];

// Tiga tingkat penghapusan akun (US-17, R-07)
const STATUSES = [
  { value: "", label: "Aktif" },
  { value: "nonaktif", label: "Nonaktif" },
  { value: "terhapus", label: "Terhapus" },
] as const;
type Status = (typeof STATUSES)[number]["value"];

const EMPTY: Record<Status, { title: string; text: string }> = {
  "": { title: "Belum ada pengguna", text: "Mulai dengan menambahkan guru dan siswa, atau impor dari CSV." },
  nonaktif: { title: "Tidak ada akun nonaktif", text: "Akun yang dinonaktifkan tidak bisa masuk, tetapi datanya tetap tersimpan." },
  terhapus: { title: "Daftar Terhapus kosong", text: "Akun yang dihapus sementara muncul di sini dan bisa dipulihkan." },
};

// Pesan setelah aksi yang membuat barisnya hilang dari daftar
const INFO: Record<string, string> = {
  dihapus: "Pengguna dipindah ke daftar Terhapus. Riwayat datanya tetap tersimpan dan bisa dipulihkan.",
  pulih: "Akun dipulihkan dan bisa dipakai masuk lagi.",
  permanen: "Akun dihapus permanen.",
};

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
  deleted_at: string | null;
};

export default async function UsersPage({ searchParams }: PageProps<"/admin/pengguna">) {
  const viewer = await requireRole("admin");
  const params = await searchParams;
  const perlu = typeof params.perlu === "string" && params.perlu in PERLU ? params.perlu : "";
  const peran = perlu ? "siswa" : typeof params.peran === "string" && isRole(params.peran) ? params.peran : "";
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 60) : "";
  const status: Status = perlu ? "" : (STATUSES.find((s) => s.value === params.status)?.value ?? "");

  const semester = await getActiveSemester();
  let users: Row[] = await db((tx) =>
    tx.profiles.findMany({
      where: {
        ...(status === "terhapus" ? { deleted_at: { not: null } } : { deleted_at: null, is_active: status !== "nonaktif" }),
        ...(peran ? { role: peran } : {}),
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
      select: { id: true, role: true, username: true, full_name: true, nomor_induk: true, is_active: true, deleted_at: true },
      orderBy: status === "terhapus" ? { deleted_at: "desc" } : { full_name: "asc" },
      take: perlu ? 1000 : 300,
    }),
  );
  if (perlu) {
    const gaps = await getStudentGaps(semester?.id ?? null);
    const need = perlu === "kelas" ? gaps.withoutClass : gaps.withoutWa;
    users = users.filter((u) => need.has(u.id));
  }

  // Kelas siswa pada semester aktif
  const studentIds = status === "terhapus" ? [] : users.filter((u) => u.role === "siswa").map((u) => u.id);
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

  const href = (next: { peran?: string; status?: string }) => {
    const sp = new URLSearchParams();
    const r = next.peran ?? peran;
    const st = next.status ?? status;
    if (r) sp.set("peran", r);
    if (st) sp.set("status", st);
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
              Impor CSV
            </ButtonLink>
            <ButtonLink href="/admin/pengguna/baru">Tambah pengguna</ButtonLink>
          </>
        }
      />

      {params.dihapus || (typeof params.info === "string" && params.info in INFO) ? (
        <FormMessage className="mb-4" state={{ success: params.dihapus ? INFO.dihapus : INFO[params.info as string] }} />
      ) : null}

      {perlu ? (
        <p className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md bg-(--emas-kuning-muda) px-4 py-3 text-sm">
          <span className="font-semibold text-tinta">
            {PERLU[perlu]} ({users.length})
          </span>
          <Link href="/admin/pengguna?peran=siswa" className="font-semibold text-(--emas-tautan) hover:underline">
            Tampilkan semua siswa
          </Link>
        </p>
      ) : (
        <nav aria-label="Status akun" className="mb-3 flex gap-5 border-b border-garis">
          {STATUSES.map((st) => (
            <Link
              key={st.value}
              href={href({ status: st.value })}
              aria-current={status === st.value ? "page" : undefined}
              className={cn(
                "-mb-px inline-flex min-h-11 items-center border-b-2 text-[0.9375rem]",
                status === st.value ? "border-(--emas-kuning-tekan) font-semibold text-tinta" : "border-transparent text-tinta-2 hover:text-tinta",
              )}
            >
              {st.label}
            </Link>
          ))}
        </nav>
      )}

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <nav aria-label="Saring menurut peran" className="flex flex-wrap gap-1.5">
          {FILTERS.filter(f=> f.value!=='admin' || viewer.isSuperAdmin).map((f) => (
            <Link
              key={f.value}
              href={href({ peran: f.value })}
              aria-current={peran === f.value ? "page" : undefined}
              className={cn(
                "inline-flex min-h-11 items-center rounded-full md:min-h-9 border px-3.5 text-sm",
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
          {status ? <input type="hidden" name="status" value={status} /> : null}
          {perlu ? <input type="hidden" name="perlu" value={perlu} /> : null}
          <label htmlFor="cari" className="sr-only">
            Cari nama, username, NISN, atau NIP/NIK
          </label>
          <MagnifyingGlass aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-tinta-2" />
          <Input id="cari" name="q" defaultValue={q} placeholder="Cari nama, username, NISN/NIP" className="pl-9" />
        </form>
      </div>

      {users.length === 0 ? (
        <EmptyState
          icon={<UsersThree />}
          title={perlu ? "Tidak ada yang perlu dilengkapi" : q ? "Tidak ada yang cocok" : EMPTY[status].title}
          action={q || perlu || status ? undefined : <ButtonLink href="/admin/pengguna/baru">Tambah pengguna</ButtonLink>}
        >
          {perlu ? "Semua siswa aktif sudah lengkap untuk saringan ini." : q ? `Tidak ada pengguna dengan kata "${q}".` : EMPTY[status].text}
        </EmptyState>
      ) : status === "terhapus" ? (
        <>
          <p className="mb-3 max-w-[75ch] text-sm text-tinta-2">
            Akun di sini tidak bisa masuk dan tidak tampil di kelas. Pulihkan untuk mengembalikannya seperti semula. Hapus permanen hanya
            bisa untuk akun yang belum punya data akademik (pengumpulan, nilai, presensi, atau materi).
          </p>
          <Sheet className="divide-y divide-garis">
            {users.map((u) => (
              <div key={u.id} className="grid gap-3 px-4 py-3 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto] md:items-center">
                <span className="min-w-0">
                  <span className="block truncate font-medium">{u.full_name}</span>
                  <span className="block text-sm text-tinta-2">
                    {ROLE_LABEL[u.role as keyof typeof ROLE_LABEL]} · {u.username}
                    {u.nomor_induk ? <span className="angka"> · {u.nomor_induk}</span> : null}
                  </span>
                </span>
                <span className="angka text-sm text-tinta-2">{u.deleted_at ? `Dihapus ${formatDateTime(u.deleted_at)}` : null}</span>
                <span className="flex flex-wrap gap-2">
                  <ActionForm toast action={restoreUser.bind(null, u.id)} submitLabel="Pulihkan" submitVariant="kedua" submitSize="sm" className="grid gap-1" />
                  <ActionForm toast
                    action={hardDeleteUser.bind(null, u.id)}
                    submitLabel="Hapus permanen"
                    submitVariant="bahaya"
                    submitSize="sm"
                    className="grid gap-1"
                    confirmTitle={`Hapus ${u.full_name} permanen?`}
                    confirmText="Akun benar-benar dihapus dan tidak bisa dipulihkan lagi."
                  />
                </span>
              </div>
            ))}
          </Sheet>
        </>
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
