import { Field, Select } from "@/components/ui/field";

// Pilihan minggu untuk materi/tugas/kuis. Kosong = bagian "Umum".
// `from="minggu"` membuat penyimpanan kembali ke halaman Minggu.
export function SectionField({
  sections,
  defaultValue,
  from,
}: {
  sections: { id: string; title: string }[];
  defaultValue?: string | null;
  from?: string;
}) {
  return (
    <>
      {from ? <input type="hidden" name="from" value={from} /> : null}
      <Field
        label="Minggu"
        htmlFor="section_id"
        hint={sections.length ? undefined : "Belum ada minggu. Buat lewat Beranda kelas (Mode ubah) agar isi kelas tersusun per pekan."}
      >
        <Select id="section_id" name="section_id" defaultValue={defaultValue ?? ""} className="sm:max-w-md">
          <option value="">Umum (tanpa minggu)</option>
          {sections.map((s) => (
            <option key={s.id} value={s.id}>
              {s.title}
            </option>
          ))}
        </Select>
      </Field>
    </>
  );
}
