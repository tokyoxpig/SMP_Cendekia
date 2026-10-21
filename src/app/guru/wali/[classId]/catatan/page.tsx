import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { getClassRoster } from "@/lib/data/queries";
import { requireWaliClass } from "@/lib/data/homeroom";
import { Sheet } from "@/components/ui/misc";
import { ActionForm } from "@/components/ui/action-form";
import { Textarea } from "@/components/ui/field";
import { saveWaliNotes } from "@/app/guru/actions";

export const metadata: Metadata = { title: "Perwalian: catatan" };

// Catatan wali kelas per siswa, tercetak di ringkasan laporan bila seksinya dipilih (R-25)
export default async function HomeroomNotesPage({ params }: PageProps<"/guru/wali/[classId]/catatan">) {
  const { classId } = await params;
  await requireWaliClass(classId);
  const supabase = await createClient();
  const [students, { data }] = await Promise.all([
    getClassRoster(classId),
    supabase.from("catatan_wali").select("student_id, catatan").eq("class_id", classId),
  ]);
  const noteOf = new Map(((data ?? []) as { student_id: string; catatan: string }[]).map((n) => [n.student_id, n.catatan]));

  if (!students.length) return <p className="text-tinta-2">Belum ada siswa di kelas ini.</p>;

  return (
    <div className="grid gap-3">
      <p className="max-w-[75ch] text-sm text-tinta-2">
        Tulis catatan perkembangan untuk tiap siswa. Catatan ikut tercetak di ringkasan laporan bila seksi Catatan wali kelas dipilih.
        Kosongkan kolom untuk menghapus catatan.
      </p>
      <Sheet className="p-4 sm:p-5">
        <ActionForm action={saveWaliNotes.bind(null, classId)} submitLabel="Simpan semua catatan" className="grid gap-5">
          <ul className="grid gap-4">
            {students.map((s) => (
              <li key={s.id} className="grid gap-1.5">
                <label htmlFor={`catatan_${s.id}`} className="text-sm font-medium">
                  {s.full_name}
                </label>
                <Textarea id={`catatan_${s.id}`} name={`catatan_${s.id}`} rows={2} maxLength={2000} defaultValue={noteOf.get(s.id) ?? ""} />
              </li>
            ))}
          </ul>
        </ActionForm>
      </Sheet>
    </div>
  );
}
