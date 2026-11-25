"use client";

import Link from "next/link";
import { useState } from "react";
import { useFormAction } from "@/lib/use-form-action";
import { createUser } from "@/app/admin/actions";
import { Field, Input, Select } from "@/components/ui/field";
import { FormMessage } from "@/components/ui/form-message";
import { SubmitButton } from "@/components/ui/submit-button";
import { Button, ButtonLink, buttonClass } from "@/components/ui/button";
import { EditorLayout } from "@/components/editor-layout";
import { AccountListResult } from "@/components/account-list-result";
import { ROLE_LABEL } from "@/lib/roles";

type AccountRole = "siswa" | "guru";

type Props = {
  classes: { id: string; nama: string }[];
  defaultRole: AccountRole;
};

// Setiap "Tambah pengguna lain" memasang ulang formulir sehingga hasil sebelumnya
// (berisi kata sandi awal) ikut hilang dari layar.
export function NewUserForm(props: Props) {
  const [round, setRound] = useState(0);
  return <UserForm key={round} {...props} onAgain={() => setRound((n) => n + 1)} />;
}

// Username dibuat otomatis dengan aturan yang sama seperti impor CSV, kata sandi
// awal dibuat acak oleh server dan hanya tampil sekali (US-03, R-03).
// Akun Admin dibuat Super Admin lewat menu Akun Admin (US-16).
function UserForm({ classes, defaultRole, onAgain }: Props & { onAgain: () => void }) {
  const { state, pending, onSubmit } = useFormAction(createUser);
  const [role, setRole] = useState<AccountRole>(defaultRole);

  if (state?.data) {
    const created = state.data.accounts[0];
    return (
      <div className="grid gap-5">
        <FormMessage state={state} />
        <AccountListResult list={state.data} />
        <div className="flex flex-wrap items-center gap-3">
          <ButtonLink href={`/admin/pengguna/${created.id}`} variant="kedua">
            Buka data pengguna
          </ButtonLink>
          <Button variant="polos" onClick={onAgain}>
            Tambah pengguna lain
          </Button>
        </div>
      </div>
    );
  }

  const roleInfo: Record<AccountRole, string> = {
    siswa: "Belajar di kelas: membuka materi, mengirim tugas, mengerjakan kuis.",
    guru: "Mengampu kelas-mapel: membuat isi kelas dan menilai.",
  };

  return (
    <form onSubmit={onSubmit} className="grid gap-5">
      <FormMessage state={state} />

      <EditorLayout
        main={
          <>
            <Field label="Nama lengkap" htmlFor="full_name">
              <Input id="full_name" name="full_name" required maxLength={120} autoComplete="off" className="min-h-12 font-display text-lg font-semibold" />
            </Field>

            <div className="grid gap-5 sm:grid-cols-2">
              {role === "siswa" ? (
                <Field label="NISN" htmlFor="nomor_induk" hint="Boleh kosong. Bila diisi, NISN menjadi username." error={state?.fieldErrors?.nomor_induk}>
                  <Input id="nomor_induk" name="nomor_induk" inputMode="numeric" pattern="[0-9]{3,20}" maxLength={20} />
                </Field>
              ) : (
                <Field label="NIP/NIY/NIK" htmlFor="nomor_induk" hint="Boleh kosong.">
                  <Input id="nomor_induk" name="nomor_induk" maxLength={40} />
                </Field>
              )}
              <Field label="Jenis kelamin" htmlFor="gender">
                <Select id="gender" name="gender" defaultValue="">
                  <option value="">Tidak diisi</option>
                  <option value="L">Laki-laki</option>
                  <option value="P">Perempuan</option>
                </Select>
              </Field>
              {role === "guru" ? (
                <Field label="Nomor HP" htmlFor="phone" hint="Opsional, untuk dihubungi sekolah.">
                  <Input id="phone" name="phone" type="tel" inputMode="tel" maxLength={30} />
                </Field>
              ) : null}
            </div>

            {role === "siswa" ? (
              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="Nama wali" htmlFor="nama_wali" hint="Boleh kosong.">
                  <Input id="nama_wali" name="nama_wali" maxLength={120} autoComplete="off" />
                </Field>
                <Field label="Nomor WhatsApp wali" htmlFor="wa_wali" hint="Contoh: 081234567890." error={state?.fieldErrors?.wa_wali}>
                  <Input id="wa_wali" name="wa_wali" type="tel" inputMode="tel" maxLength={20} />
                </Field>
              </div>
            ) : null}

            <p className="text-sm text-tinta-2">
              Username dibuat otomatis: {role === "siswa" ? "NISN, atau nama depan.nama belakang bila NISN kosong" : "nama depan.nama belakang"},
              ditambah angka bila sudah dipakai.
            </p>
          </>
        }
        aside={
          <>
            <fieldset className="grid gap-2">
              <legend className="mb-1 text-sm font-medium text-tinta">Peran</legend>
              {/* Siswa paling sering dibuat, jadi di urutan pertama */}
              {(["siswa", "guru"] as const).map((r) => (
                <label
                  key={r}
                  className="flex cursor-pointer items-start gap-3 rounded-md border border-garis-kuat bg-lembar px-3 py-2.5 transition-colors duration-150 hover:border-tinta-2 has-checked:border-(--emas-kuning-tekan) has-checked:bg-(--emas-kuning-muda)"
                >
                  <input type="radio" name="role" value={r} checked={role === r} onChange={() => setRole(r)} className="mt-1 size-4 shrink-0 accent-(--emas-kuning-tekan)" />
                  <span className="grid gap-0.5">
                    <span className="text-sm font-semibold text-tinta">{ROLE_LABEL[r]}</span>
                    <span className="text-[0.8125rem] leading-snug text-tinta-2">{roleInfo[r]}</span>
                  </span>
                </label>
              ))}
            </fieldset>
            {role === "siswa" ? (
              <Field label="Kelas" htmlFor="class_id" hint={classes.length === 0 ? "Belum ada kelas di semester aktif." : "Bisa diatur nanti."}>
                <Select id="class_id" name="class_id" defaultValue="">
                  <option value="">Belum ditentukan</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nama}
                    </option>
                  ))}
                </Select>
              </Field>
            ) : null}
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-3">
        <SubmitButton pending={pending} pendingText="Membuat akun...">
          Buat akun
        </SubmitButton>
        <Link href="/admin/pengguna" className={buttonClass("polos")}>
          Batal
        </Link>
      </div>
    </form>
  );
}
