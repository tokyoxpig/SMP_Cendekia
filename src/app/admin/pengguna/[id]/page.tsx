import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { getActiveSemester } from "@/lib/data/queries";
import { BackLink, PageHeader, SectionTitle, Sheet } from "@/components/ui/misc";
import { ActionForm } from "@/components/ui/action-form";
import { Field, Input, Select } from "@/components/ui/field";
import { StatusChip } from "@/components/ui/status-chip";
import { FormMessage } from "@/components/ui/form-message";
import { ROLE_LABEL, type Role } from "@/lib/roles";
import {
  linkParent,
  resetPassword,
  setStudentClass,
  setUserActive,
  softDeleteUser,
  unlinkParent,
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
};

export default async function UserDetailPage({ params, searchParams }: PageProps<"/admin/pengguna/[id]">) {
  const viewer = await requireRole("admin");
  const { id } = await params;
  const sp = await searchParams;
  const supabase = await createClient();

  const { data } = await supabase
    .from("profiles")
    .select("id, role, username, full_name, nomor_induk, gender, phone, is_active, deleted_at")
    .eq("id", id)
    .maybeSingle();
  if (!data || data.deleted_at) notFound();
  const user = data as Profile;
  const semester = await getActiveSemester();

  return (
    <>
      <PageHeader
        back={<BackLink href="/admin/pengguna">Pengguna</BackLink>}
        title={user.full_name}
        description={
          <span className="flex flex-wrap items-center gap-2">
            {ROLE_LABEL[user.role]} <span aria-hidden>·</span> {user.username}
            {user.is_active ? <StatusChip tone="sukses">Aktif</StatusChip> : <StatusChip tone="merah">Nonaktif</StatusChip>}
          </span>
        }
      />

      {sp.baru ? (
        <FormMessage
          className="mb-6"
          state={{ success: `Akun dibuat. ${user.full_name} bisa masuk dengan username "${user.username}" dan kata sandi awal tadi.` }}
        />
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        <Sheet className="p-5">
          <SectionTitle>Data pengguna</SectionTitle>
          <ActionForm action={updateProfile.bind(null, user.id)} submitLabel="Simpan perubahan">
            <Field label="Nama lengkap" htmlFor="full_name">
              <Input id="full_name" name="full_name" defaultValue={user.full_name} required maxLength={120} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={user.role === "siswa" ? "NIS/NISN" : user.role === "guru" ? "NIP/NIY" : "Nomor induk"} htmlFor="nomor_induk">
                <Input id="nomor_induk" name="nomor_induk" defaultValue={user.nomor_induk ?? ""} maxLength={40} />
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
          {user.role === "siswa" ? <ParentsOfStudent studentId={user.id} /> : null}
          {user.role === "ortu" ? <ChildrenOfParent parentId={user.id} /> : null}

          <Sheet className="p-5">
            <SectionTitle>Ganti kata sandi</SectionTitle>
            <p className="mb-3 text-sm text-tinta-2">Dipakai bila pengguna lupa kata sandi. Sampaikan kata sandi baru secara langsung.</p>
            <ActionForm action={resetPassword.bind(null, user.id)} submitLabel="Simpan kata sandi baru" submitVariant="kedua" resetOnSuccess>
              <Field label="Kata sandi baru" htmlFor="password" hint="Minimal 8 karakter.">
                <Input id="password" name="password" minLength={8} required autoComplete="off" />
              </Field>
            </ActionForm>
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
                <ActionForm
                  action={setUserActive.bind(null, user.id, !user.is_active)}
                  submitLabel={user.is_active ? "Nonaktifkan akun" : "Aktifkan akun"}
                  submitVariant={user.is_active ? "bahaya" : "utama"}
                  confirmText={user.is_active ? `Nonaktifkan akun ${user.full_name}?` : undefined}
                />
                <ActionForm
                  action={softDeleteUser.bind(null, user.id)}
                  submitLabel="Hapus pengguna"
                  submitVariant="polos"
                  confirmText={`Hapus ${user.full_name} dari daftar? Riwayat nilai dan presensinya tetap tersimpan.`}
                />
              </div>
            </Sheet>
          ) : null}
        </div>
      </div>
    </>
  );
}

async function StudentClassCard({ studentId, semesterId }: { studentId: string; semesterId: string | null }) {
  const supabase = await createClient();
  if (!semesterId) {
    return (
      <Sheet className="p-5">
        <SectionTitle>Kelas</SectionTitle>
        <p className="text-sm text-tinta-2">Belum ada semester aktif.</p>
      </Sheet>
    );
  }
  const [{ data: classes }, { data: current }] = await Promise.all([
    supabase.from("classes").select("id, nama").eq("semester_id", semesterId).is("deleted_at", null).order("nama"),
    supabase
      .from("class_students")
      .select("class_id, classes!inner(semester_id)")
      .eq("student_id", studentId)
      .eq("classes.semester_id", semesterId)
      .maybeSingle(),
  ]);
  return (
    <Sheet className="p-5">
      <SectionTitle>Kelas semester ini</SectionTitle>
      <ActionForm action={setStudentClass.bind(null, studentId)} submitLabel="Simpan kelas" submitVariant="kedua">
        <Field label="Kelas" htmlFor="class_id">
          <Select id="class_id" name="class_id" defaultValue={current?.class_id ?? ""}>
            <option value="">Belum ditentukan</option>
            {(classes ?? []).map((c) => (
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

async function ParentsOfStudent({ studentId }: { studentId: string }) {
  const supabase = await createClient();
  const [{ data: links }, { data: parents }] = await Promise.all([
    supabase
      .from("parent_students")
      .select("hubungan, parent:profiles!parent_students_parent_id_fkey(id, full_name)")
      .eq("student_id", studentId),
    supabase.from("profiles").select("id, full_name").eq("role", "ortu").is("deleted_at", null).order("full_name"),
  ]);
  const rows = (links ?? []) as unknown as { hubungan: string; parent: { id: string; full_name: string } }[];
  const linked = new Set(rows.map((r) => r.parent.id));
  return (
    <Sheet className="p-5">
      <SectionTitle>Orang tua/wali</SectionTitle>
      {rows.length ? (
        <ul className="mb-4 divide-y divide-garis">
          {rows.map((r) => (
            <li key={r.parent.id} className="flex items-center justify-between gap-3 py-2">
              <span>
                {r.parent.full_name} <span className="text-tinta-2">({r.hubungan})</span>
              </span>
              <ActionForm
                action={unlinkParent.bind(null, r.parent.id, studentId)}
                submitLabel="Lepas"
                submitVariant="polos"
                submitSize="sm"
                hideMessage
                confirmText={`Lepas tautan ${r.parent.full_name}?`}
              />
            </li>
          ))}
        </ul>
      ) : (
        <p className="mb-4 text-sm text-tinta-2">Belum ada orang tua/wali yang tertaut.</p>
      )}
      <ActionForm action={linkParent} submitLabel="Tautkan" submitVariant="kedua" resetOnSuccess>
        <input type="hidden" name="student_id" value={studentId} />
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_140px]">
          <Field label="Akun orang tua/wali" htmlFor="parent_id">
            <Select id="parent_id" name="parent_id" required defaultValue="">
              <option value="" disabled>
                Pilih akun
              </option>
              {(parents ?? [])
                .filter((p) => !linked.has(p.id))
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.full_name}
                  </option>
                ))}
            </Select>
          </Field>
          <Field label="Hubungan" htmlFor="hubungan">
            <Select id="hubungan" name="hubungan" defaultValue="Wali">
              <option>Ayah</option>
              <option>Ibu</option>
              <option>Wali</option>
            </Select>
          </Field>
        </div>
      </ActionForm>
    </Sheet>
  );
}

async function ChildrenOfParent({ parentId }: { parentId: string }) {
  const supabase = await createClient();
  const [{ data: links }, { data: students }] = await Promise.all([
    supabase
      .from("parent_students")
      .select("hubungan, student:profiles!parent_students_student_id_fkey(id, full_name)")
      .eq("parent_id", parentId),
    supabase.from("profiles").select("id, full_name, nomor_induk").eq("role", "siswa").is("deleted_at", null).order("full_name"),
  ]);
  const rows = (links ?? []) as unknown as { hubungan: string; student: { id: string; full_name: string } }[];
  const linked = new Set(rows.map((r) => r.student.id));
  return (
    <Sheet className="p-5">
      <SectionTitle>Anak yang tertaut</SectionTitle>
      {rows.length ? (
        <ul className="mb-4 divide-y divide-garis">
          {rows.map((r) => (
            <li key={r.student.id} className="flex items-center justify-between gap-3 py-2">
              <span>
                {r.student.full_name} <span className="text-tinta-2">({r.hubungan})</span>
              </span>
              <ActionForm
                action={unlinkParent.bind(null, parentId, r.student.id)}
                submitLabel="Lepas"
                submitVariant="polos"
                submitSize="sm"
                hideMessage
                confirmText={`Lepas tautan dengan ${r.student.full_name}?`}
              />
            </li>
          ))}
        </ul>
      ) : (
        <p className="mb-4 text-sm text-tinta-2">Belum ada anak yang tertaut. Orang tua belum bisa melihat data apa pun.</p>
      )}
      <ActionForm action={linkParent} submitLabel="Tautkan" submitVariant="kedua" resetOnSuccess>
        <input type="hidden" name="parent_id" value={parentId} />
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_140px]">
          <Field label="Siswa" htmlFor="student_id">
            <Select id="student_id" name="student_id" required defaultValue="">
              <option value="" disabled>
                Pilih siswa
              </option>
              {(students ?? [])
                .filter((s) => !linked.has(s.id))
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.full_name}
                    {s.nomor_induk ? ` (${s.nomor_induk})` : ""}
                  </option>
                ))}
            </Select>
          </Field>
          <Field label="Hubungan" htmlFor="hubungan">
            <Select id="hubungan" name="hubungan" defaultValue="Ayah">
              <option>Ayah</option>
              <option>Ibu</option>
              <option>Wali</option>
            </Select>
          </Field>
        </div>
      </ActionForm>
    </Sheet>
  );
}
