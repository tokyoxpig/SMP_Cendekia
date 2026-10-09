"use client";

import { useState } from "react";
import { useFormAction } from "@/lib/use-form-action";
import { createUser } from "@/app/admin/actions";
import { Field, Input, Select } from "@/components/ui/field";
import { FormMessage } from "@/components/ui/form-message";
import { SubmitButton } from "@/components/ui/submit-button";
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

  return (
    <form onSubmit={onSubmit} className="grid gap-5">
      <FormMessage state={state} />

      <Field label="Peran" htmlFor="role">
        <Select id="role" name="role" value={role} onChange={(e) => setRole(e.target.value as Role)}>
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {ROLE_LABEL[r]}
            </option>
          ))}
        </Select>
      </Field>

      <Field label="Nama lengkap" htmlFor="full_name">
        <Input id="full_name" name="full_name" required maxLength={120} autoComplete="off" />
      </Field>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Username" htmlFor="username" hint="Huruf kecil, angka, titik. Contoh: rizki.maulana">
          <Input id="username" name="username" required pattern="[a-z0-9._]{3,32}" autoCapitalize="none" spellCheck={false} autoComplete="off" />
        </Field>
        <Field label="Kata sandi awal" htmlFor="password" hint="Minimal 8 karakter.">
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
              className="min-h-11 shrink-0 cursor-pointer rounded-kontrol border border-garis-kuat px-3 text-sm text-tinta-2 hover:bg-lembar-2 hover:text-tinta"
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
        {role === "ortu" || role === "guru" ? (
          <Field label="Nomor HP" htmlFor="phone" hint="Opsional, untuk dihubungi sekolah.">
            <Input id="phone" name="phone" type="tel" inputMode="tel" maxLength={30} />
          </Field>
        ) : null}
        {role === "siswa" ? (
          <Field
            label="Kelas"
            htmlFor="class_id"
            hint={classes.length === 0 ? "Belum ada kelas di semester aktif." : "Bisa diatur nanti."}
          >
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
      </div>

      {role === "ortu" ? (
        <p className="text-sm text-tinta-2">Setelah akun dibuat, tautkan dengan anaknya di halaman detail pengguna.</p>
      ) : null}

      <div>
        <SubmitButton pending={pending} pendingText="Membuat akun...">Buat akun</SubmitButton>
      </div>
    </form>
  );
}
