"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { useFormAction } from "@/lib/use-form-action";
import { saveHafalan } from "@/app/guru/actions";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { FormMessage } from "@/components/ui/form-message";
import { SubmitButton } from "@/components/ui/submit-button";
import { buttonClass } from "@/components/ui/button";
import { JENIS_HAFALAN, PREDIKAT, type HafalanEntry, type Surah } from "@/lib/tahfiz";
import type { Person } from "@/lib/types";

// Form setoran hafalan (US-22). Batas ayat mengikuti surah yang dipilih;
// database tetap menolak ayat yang melebihi jumlah ayat surah.
export function HafalanForm({
  classId,
  students,
  surahs,
  today,
  entry,
}: {
  classId: string;
  students: Person[];
  surahs: Surah[];
  today: string;
  entry?: HafalanEntry;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const [surah, setSurah] = useState<number>(entry?.surah ?? 0);
  const [mulai, setMulai] = useState<number>(entry?.ayat_mulai ?? 1);
  const max = surahs.find((s) => s.nomor === surah)?.jumlah_ayat;
  const { state, pending, onSubmit } = useFormAction(async (prev, formData) => {
    const result = await saveHafalan(classId, entry?.id ?? null, prev, formData);
    // Setelah mencatat, kosongkan untuk siswa berikutnya; tanggal, jenis, dan surah tetap
    if (result?.success && !entry) {
      formRef.current?.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>("[data-reset]").forEach((el) => (el.value = ""));
    }
    return result;
  });
  const err = (key: string) => state?.fieldErrors?.[key];

  return (
    <form ref={formRef} onSubmit={onSubmit} className="grid gap-4">
      <FormMessage state={state} />
      {entry ? (
        <p className="text-sm text-tinta-2">
          Mengubah setoran <span className="font-medium text-tinta">{entry.studentName}</span>
        </p>
      ) : (
        <Field label="Siswa" htmlFor="student_id" error={err("student_id")}>
          <Select id="student_id" name="student_id" required defaultValue="" data-reset>
            <option value="">Pilih siswa</option>
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.full_name}
              </option>
            ))}
          </Select>
        </Field>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Tanggal" htmlFor="tanggal" error={err("tanggal")}>
          <Input id="tanggal" name="tanggal" type="date" required max={today} defaultValue={entry?.tanggal ?? today} />
        </Field>
        <Field label="Jenis" htmlFor="jenis">
          <Select id="jenis" name="jenis" defaultValue={entry?.jenis ?? "setoran"}>
            {Object.entries(JENIS_HAFALAN).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <Field label="Surah" htmlFor="surah" error={err("surah")}>
        <Select
          id="surah"
          name="surah"
          required
          value={surah || ""}
          onChange={(e) => setSurah(Number(e.target.value))}
        >
          <option value="">Pilih surah</option>
          {surahs.map((s) => (
            <option key={s.nomor} value={s.nomor}>
              {s.nomor}. {s.nama_latin} ({s.jumlah_ayat} ayat)
            </option>
          ))}
        </Select>
      </Field>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Ayat dari" htmlFor="ayat_mulai" error={err("ayat_mulai")}>
          <Input
            id="ayat_mulai"
            name="ayat_mulai"
            type="number"
            inputMode="numeric"
            required
            min={1}
            max={max}
            defaultValue={entry?.ayat_mulai ?? 1}
            onChange={(e) => setMulai(Number(e.target.value) || 1)}
          />
        </Field>
        <Field label="Sampai ayat" htmlFor="ayat_selesai" error={err("ayat_selesai")} hint={max ? `Maksimal ${max}` : undefined}>
          <Input
            id="ayat_selesai"
            name="ayat_selesai"
            type="number"
            inputMode="numeric"
            required
            min={mulai}
            max={max}
            defaultValue={entry?.ayat_selesai ?? ""}
            data-reset
          />
        </Field>
      </div>
      <Field label="Predikat" htmlFor="predikat" error={err("predikat")}>
        <Select id="predikat" name="predikat" required defaultValue={entry?.predikat ?? ""}>
          <option value="">Pilih predikat</option>
          {PREDIKAT.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </Select>
      </Field>
      <Field label="Catatan" htmlFor="catatan" hint="Opsional, ikut tercetak di laporan orang tua.">
        <Textarea id="catatan" name="catatan" rows={2} maxLength={500} defaultValue={entry?.catatan ?? ""} data-reset />
      </Field>
      <div className="flex flex-wrap items-center gap-3">
        <SubmitButton pending={pending}>{entry ? "Simpan perubahan" : "Catat setoran"}</SubmitButton>
        {entry ? (
          <Link href={`/guru/tahfiz/${classId}`} className={buttonClass("polos")}>
            Batal
          </Link>
        ) : null}
      </div>
    </form>
  );
}
