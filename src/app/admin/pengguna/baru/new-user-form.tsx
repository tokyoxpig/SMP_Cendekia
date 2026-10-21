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
import { ROLES, ROLE_LABEL, type Role } from "@/lib/roles";

type Props = {
  classes: { id: string; nama: string }[];
  defaultRole: Role;
  allowAdmin: boolean;
};

// Setiap "Tambah pengguna lain" memasang ulang formulir sehingga hasil sebelumnya
// (berisi kata sandi awal) ikut hilang dari layar.
export function NewUserForm(props: Props) {
  const [round, setRound] = useState(0);
  return <UserForm key={round} {...props} onAgain={() => setRound((n) => n + 1)} />;
}

// allowAdmin: hanya Super Admin yang boleh membuat akun Admin (US-16)
// Kata sandi awal dibuat acak oleh server dan hanya tampil sekali (R-03)
function UserForm({ classes, defaultRole, allowAdmin, onAgain }: Props & { onAgain: () => void }) {
  const { state, pending, onSubmit } = useFormAction(createUser);
  const [role, setRole] = useState<Role>(defaultRole === "admin" && !allowAdmin ? "siswa" : defaultRole);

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

  const nomorLabel = role === "siswa" ? "NIS/NISN" : role === "guru" ? "NIP/NIY" : null;

  const roleInfo: Record<Role, string> = {
    siswa: "Belajar di kelas: membuka materi, mengirim tugas, mengerjakan kuis.",
    guru: "Mengampu kelas-mapel: membuat isi kelas dan menilai.",
    admin: "Mengelola pengguna, kelas, mapel, dan semester.",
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

            <Field label="Username" htmlFor="username" hint="Huruf kecil, angka, titik. Contoh: rizki.maulana">
              <Input id="username" name="username" required pattern="[a-z0-9._]{3,32}" autoCapitalize="none" spellCheck={false} autoComplete="off" />
            </Field>

            <div className="grid gap-5 sm:grid-cols-2">
              {nomorLabel ? (
                <Field label={nomorLabel} htmlFor="nomor_induk">
                  <Input id="nomor_induk" name="nomor_induk" inputMode="numeric" maxLength={40} />
                </Field>
              ) : null}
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
          </>
        }
        aside={
          <>
            <fieldset className="grid gap-2">
              <legend className="mb-1 text-sm font-medium text-tinta">Peran</legend>
              {/* Siswa paling sering dibuat, jadi di urutan pertama */}
              {(["siswa", "guru", "admin"] as const).filter((r) => ROLES.includes(r) && (r !== "admin" || allowAdmin)).map((r) => (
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
