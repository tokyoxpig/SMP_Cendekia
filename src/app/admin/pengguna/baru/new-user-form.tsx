"use client";

import Link from "next/link";
import { useState } from "react";
import { useFormAction } from "@/lib/use-form-action";
import { createUser } from "@/app/admin/actions";
import { Field, Input, Select } from "@/components/ui/field";
import { FormMessage } from "@/components/ui/form-message";
import { SubmitButton } from "@/components/ui/submit-button";
import { buttonClass } from "@/components/ui/button";
import { EditorLayout } from "@/components/editor-layout";
import { ROLES, ROLE_LABEL, type Role } from "@/lib/roles";

// Saran kata sandi awal yang mudah dibacakan, tanpa huruf yang mirip (l/1, O/0)
function suggestPassword() {
  const words = ["pena", "buku", "ilmu", "cahaya", "pelangi", "bintang", "samudra", "kitab", "rencong", "seulawah"];
  const word = words[Math.floor(Math.random() * words.length)];
  return `${word}${Math.floor(1000 + Math.random() * 9000)}`;
}

export function NewUserForm({ classes, defaultRole }: { classes: { id: string; nama: string }[]; defaultRole: Role }) {
  const { state, pending, onSubmit } = useFormAction(createUser);
  const [role, setRole] = useState<Role>(defaultRole);
  const [password, setPassword] = useState("");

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

            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Username" htmlFor="username" hint="Huruf kecil, angka, titik. Contoh: rizki.maulana">
                <Input id="username" name="username" required pattern="[a-z0-9._]{3,32}" autoCapitalize="none" spellCheck={false} autoComplete="off" />
              </Field>
              <Field label="Kata sandi awal" htmlFor="password" hint="Minimal 8 karakter. Minta pengguna menggantinya setelah masuk.">
                <div className="flex gap-2">
                  <Input
                    id="password"
                    name="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="off"
                    spellCheck={false}
                  />
                  <button
                    type="button"
                    onClick={() => setPassword(suggestPassword())}
                    className={buttonClass("kedua", "md", "shrink-0")}
                  >
                    Buatkan
                  </button>
                </div>
              </Field>
            </div>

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
              {(["siswa", "guru", "admin"] as const).filter((r) => ROLES.includes(r)).map((r) => (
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
