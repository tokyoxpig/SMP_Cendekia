import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db, requireRole } from "@/lib/auth/dal";
import { getActiveSemester } from "@/lib/data/queries";
import { BackLink, PageHeader, SectionTitle, Sheet } from "@/components/ui/misc";
import { ActionForm } from "@/components/ui/action-form";
import { Field, Input, Select } from "@/components/ui/field";
import { StatusChip } from "@/components/ui/status-chip";
import { ADMIN_PASSWORD_NOTE, roleLabel, type Role } from "@/lib/roles";
import { formatWa } from "@/lib/phone";
import {
  resetPassword,
  saveGuardian,
  setStudentClass,
  setUserActive,
  softDeleteUser,
  updateProfile,
} from "@/app/admin/actions";

export const metadata: Metadata = { title: "Detail pengguna" };

type Profile = {
  id: string;
  role: Role;
  username: string;
  full_name: string;
  nomor_induk: string | null;
  gender: "L" | "P" | null;
  phone: string | null;
  is_active: boolean;
  deleted_at: string | null;
  is_super_admin: boolean;
};

export default async function UserDetailPage({ params }: PageProps<"/admin/pengguna/[id]">) {
  const viewer = await requireRole("admin");
  const { id } = await params;
  const [data] = await db((tx) =>
    tx.profiles.findMany({
      where: { id },
      select: { id: true, role: true, username: true, full_name: true, nomor_induk: true, gender: true, phone: true, is_active: true, deleted_at: true, is_super_admin: true },
    }),
  );
  // Akun di daftar Terhapus dikelola dari tab Terhapus (Pulihkan / Hapus permanen)
  if (!data || data.deleted_at) notFound();
  const user = data as Profile;
  const semester = await getActiveSemester();

  const header = (
    <PageHeader
      back={<BackLink href="/admin/pengguna">Pengguna</BackLink>}
      title={user.full_name}
      description={
        <span className="flex flex-wrap items-center gap-2">
          {roleLabel(user.role, user.is_super_admin)} <span aria-hidden>·</span> {user.username}
          {user.is_active ? <StatusChip tone="sukses">Aktif</StatusChip> : <StatusChip tone="merah">Nonaktif</StatusChip>}
        </span>
      }
    />
  );

  // Akun Admin lain hanya dikelola Super Admin (US-16)
  if (user.role === "admin" && user.id !== viewer.id && !viewer.isSuperAdmin) {
    return (
      <>
        {header}
        <Sheet className="max-w-2xl p-5">
          <p className="text-tinta-2">Akun Admin hanya bisa diubah, direset, atau dinonaktifkan oleh Super Admin.</p>
        </Sheet>
      </>
    );
  }

  return (
    <>
      {header}

      <div className="grid gap-6 lg:grid-cols-2">
        <Sheet className="p-5">
          <SectionTitle>Data pengguna</SectionTitle>
          <ActionForm toast action={updateProfile.bind(null, user.id)} submitLabel="Simpan perubahan">
            <Field label="Nama lengkap" htmlFor="full_name">
              <Input id="full_name" name="full_name" defaultValue={user.full_name} required maxLength={120} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label={user.role === "siswa" ? "NISN" : user.role === "guru" ? "NIP/NIY/NIK" : "Nomor induk"}
                htmlFor="nomor_induk"
                hint={user.role === "siswa" ? "Boleh kosong. Hanya angka, tidak boleh sama dengan siswa lain." : undefined}
              >
                <Input
                  id="nomor_induk"
                  name="nomor_induk"
                  defaultValue={user.nomor_induk ?? ""}
                  maxLength={user.role === "siswa" ? 20 : 40}
                  inputMode={user.role === "siswa" ? "numeric" : undefined}
                />
              </Field>
              <Field label="Jenis kelamin" htmlFor="gender">
                <Select id="gender" name="gender" defaultValue={user.gender ?? ""}>
                  <option value="">Tidak diisi</option>
                  <option value="L">Laki-laki</option>
                  <option value="P">Perempuan</option>
                </Select>
              </Field>
            </div>
            <Field label="Nomor HP" htmlFor="phone">
              <Input id="phone" name="phone" type="tel" defaultValue={user.phone ?? ""} maxLength={30} />
            </Field>
          </ActionForm>
        </Sheet>

        <div className="grid content-start gap-6">
          {user.role === "siswa" ? <StudentClassCard studentId={user.id} semesterId={semester?.id ?? null} /> : null}
          {user.role === "siswa" ? <GuardianCard studentId={user.id} /> : null}

          <Sheet className="p-5">
            <SectionTitle>Reset kata sandi</SectionTitle>
            {user.id === viewer.id && !viewer.isSuperAdmin ? (
              <p className="text-sm text-tinta-2">{ADMIN_PASSWORD_NOTE}</p>
            ) : user.id === viewer.id ? (
              <p className="text-sm text-tinta-2">
                Ganti kata sandimu sendiri lewat menu{" "}
                <Link href="/admin/akun" className="font-semibold text-(--emas-tautan) hover:underline">
                  Akun
                </Link>
                .
              </p>
            ) : user.role === "admin" ? (
              <p className="text-sm text-tinta-2">
                Kata sandi akun Admin direset lewat menu{" "}
                <Link href="/admin/akun-admin" className="font-semibold text-(--emas-tautan) hover:underline">
                  Akun Admin
                </Link>
                .
              </p>
            ) : (
              <>
                <p className="mb-3 text-sm text-tinta-2">
                  Dipakai bila pengguna lupa kata sandi. Sistem membuat kata sandi acak yang hanya tampil sekali; sampaikan langsung ke
                  pengguna.
                </p>
                <ActionForm toast
                  action={resetPassword.bind(null, user.id)}
                  submitLabel="Buat kata sandi baru"
                  submitVariant="kedua"
                  confirmTitle="Buat kata sandi baru?"
                  confirmText={`Kata sandi lama ${user.full_name} langsung tidak berlaku.`}
                />
              </>
            )}
          </Sheet>

          {user.id !== viewer.id ? (
            <Sheet className="p-5">
              <SectionTitle>Status akun</SectionTitle>
              <p className="mb-3 text-sm text-tinta-2">
                {user.is_active
                  ? "Akun yang dinonaktifkan tidak bisa masuk, tetapi datanya tetap tersimpan."
                  : "Akun ini tidak bisa masuk. Aktifkan kembali bila diperlukan."}
              </p>
              <div className="flex flex-wrap gap-3">
                <ActionForm toast
                  action={setUserActive.bind(null, user.id, !user.is_active)}
                  submitLabel={user.is_active ? "Nonaktifkan akun" : "Aktifkan akun"}
                  submitVariant={user.is_active ? "bahaya" : "utama"}
                  confirmText={user.is_active ? `Nonaktifkan akun ${user.full_name}?` : undefined}
                />
                <ActionForm toast
                  action={softDeleteUser.bind(null, user.id)}
                  submitLabel="Hapus pengguna"
                  submitVariant="polos"
                  confirmText={`Pindahkan ${user.full_name} ke daftar Terhapus? Akun tidak bisa masuk, riwayat nilai dan presensinya tetap tersimpan, dan akun bisa dipulihkan.`}
                />
              </div>
            </Sheet>
          ) : null}
        </div>
      </div>
    </>
  );
}

// Nama dan WhatsApp wali (R-26). Disimpan terpisah dan tidak pernah dikirim ke siswa.
async function GuardianCard({ studentId }: { studentId: string }) {
  const [data] = await db((tx) => tx.student_guardians.findMany({ where: { student_id: studentId }, select: { nama_wali: true, wa_wali: true } }));
  return (
    <Sheet className="p-5">
      <SectionTitle>Data wali</SectionTitle>
      <p className="mb-3 text-sm text-tinta-2">
        Dipakai wali kelas dan Admin untuk membuka WhatsApp wali saat membagikan ringkasan laporan. Siswa tidak bisa melihatnya.
      </p>
      <ActionForm toast action={saveGuardian.bind(null, studentId)} submitLabel="Simpan data wali" submitVariant="kedua">
        <Field label="Nama wali" htmlFor="nama_wali">
          <Input id="nama_wali" name="nama_wali" defaultValue={data?.nama_wali ?? ""} maxLength={120} />
        </Field>
        <Field label="Nomor WhatsApp wali" htmlFor="wa_wali" hint="Contoh: 081234567890. Disimpan dalam format 62.">
          <Input id="wa_wali" name="wa_wali" type="tel" inputMode="tel" defaultValue={data?.wa_wali ? formatWa(data.wa_wali) : ""} maxLength={20} />
        </Field>
      </ActionForm>
    </Sheet>
  );
}

async function StudentClassCard({ studentId, semesterId }: { studentId: string; semesterId: string | null }) {
  if (!semesterId) {
    return (
      <Sheet className="p-5">
        <SectionTitle>Kelas</SectionTitle>
        <p className="text-sm text-tinta-2">Belum ada semester aktif.</p>
      </Sheet>
    );
  }
  const [classes, [current]] = await db((tx) =>
    Promise.all([
      tx.classes.findMany({ where: { semester_id: semesterId, deleted_at: null }, select: { id: true, nama: true }, orderBy: { nama: "asc" } }),
      tx.class_students.findMany({ where: { student_id: studentId, classes: { semester_id: semesterId } }, select: { class_id: true }, take: 1 }),
    ]),
  );
  return (
    <Sheet className="p-5">
      <SectionTitle>Kelas semester ini</SectionTitle>
      <ActionForm toast action={setStudentClass.bind(null, studentId)} submitLabel="Simpan kelas" submitVariant="kedua">
        <Field label="Kelas" htmlFor="class_id">
          <Select id="class_id" name="class_id" defaultValue={current?.class_id ?? ""}>
            <option value="">Belum ditentukan</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nama}
              </option>
            ))}
          </Select>
        </Field>
      </ActionForm>
    </Sheet>
  );
}
