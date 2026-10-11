import type { Metadata } from "next";
import { BookOpenText } from "@phosphor-icons/react/dist/ssr";
import { EditorHeading } from "@/components/editor-layout";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { getSectionOptions } from "@/lib/data/queries";
import { BackLink, Sheet } from "@/components/ui/misc";
import { ActionForm } from "@/components/ui/action-form";
import { deleteMaterial } from "@/app/guru/actions";
import { MaterialForm } from "../material-form";
import type { Material } from "@/lib/types";

export const metadata: Metadata = { title: "Ubah materi" };

export default async function EditMaterialPage({ params }: PageProps<"/guru/kelas/[taId]/materi/[id]">) {
  await requireRole("guru");
  const { taId, id } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from("materials").select("*").eq("id", id).eq("ta_id", taId).maybeSingle();
  if (!data) notFound();
  const material = data as Material;
  const sections = await getSectionOptions(taId);

  return (
    <section className="grid gap-4">
      <BackLink href={`/guru/kelas/${taId}/minggu`}>Beranda kelas</BackLink>
      <EditorHeading icon={<BookOpenText weight="duotone" />} title="Ubah materi" />
      <Sheet className="p-5 sm:p-6">
        <MaterialForm taId={taId} material={material} sections={sections} />
      </Sheet>
      <div>
        <ActionForm
          action={deleteMaterial.bind(null, taId, id)}
          submitLabel="Hapus materi"
          submitVariant="bahaya"
          submitSize="sm"
          confirmText={`Hapus materi "${material.title}"? Siswa tidak bisa membukanya lagi.`}
        />
      </div>
    </section>
  );
}
