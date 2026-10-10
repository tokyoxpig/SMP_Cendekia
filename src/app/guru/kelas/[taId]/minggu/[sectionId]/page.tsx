import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { BackLink, Sheet } from "@/components/ui/misc";
import { ActionForm } from "@/components/ui/action-form";
import { deleteSection } from "@/app/guru/actions";
import { SectionForm } from "../section-form";
import type { CourseSection } from "@/lib/types";

export const metadata: Metadata = { title: "Ubah minggu" };

export default async function EditSectionPage({ params }: PageProps<"/guru/kelas/[taId]/minggu/[sectionId]">) {
  await requireRole("guru");
  const { taId, sectionId } = await params;
  const supabase = await createClient();
  const { data } = await supabase
    .from("course_sections")
    .select("id, ta_id, position, title, description, is_published")
    .eq("id", sectionId)
    .eq("ta_id", taId)
    .maybeSingle();
  if (!data) notFound();
  const section = data as CourseSection;

  return (
    <section className="grid gap-4">
      <BackLink href={`/guru/kelas/${taId}/minggu`}>Minggu</BackLink>
      <h2 className="font-display text-xl font-bold">Ubah minggu</h2>
      <Sheet className="max-w-2xl p-5 sm:p-6">
        <SectionForm taId={taId} section={section} />
      </Sheet>
      <div className="max-w-2xl">
        <ActionForm
          action={deleteSection.bind(null, taId, sectionId)}
          submitLabel="Hapus minggu"
          submitVariant="bahaya"
          submitSize="sm"
          confirmText={`Hapus "${section.title}"? Materi, tugas, dan kuis di dalamnya tidak ikut terhapus, tetapi pindah ke bagian Umum.`}
        />
      </div>
    </section>
  );
}
