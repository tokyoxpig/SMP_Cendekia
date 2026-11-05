import type { Metadata } from "next";
import { FileArrowUp } from "@phosphor-icons/react/dist/ssr";
import { EditorHeading } from "@/components/editor-layout";
import { requireRole } from "@/lib/auth/dal";
import { getSectionOptions } from "@/lib/data/queries";
import { BackLink, Sheet } from "@/components/ui/misc";
import { ImportQuizForm } from "./import-form";

export const metadata: Metadata = { title: "Impor soal kuis" };

// Impor soal dari teks/berkas menjadi kuis draf baru. Layout [taId] sudah
// memastikan guru ini pengampu ruang mapelnya; RLS menjaga lagi saat menyimpan.
export default async function ImportQuizPage({ params, searchParams }: PageProps<"/guru/kelas/[taId]/kuis/impor">) {
  await requireRole("guru");
  const { taId } = await params;
  const minggu = (await searchParams).minggu;
  const sections = await getSectionOptions(taId);
  return (
    <section className="grid gap-4">
      <BackLink href={`/guru/kelas/${taId}/kuis`}>Daftar kuis</BackLink>
      <EditorHeading
        icon={<FileArrowUp weight="duotone" />}
        title="Impor soal kuis"
        note="Tempel soal atau pilih berkas .txt/.docx, periksa pratinjaunya, lalu simpan sebagai kuis draf. Jadwal dan durasi diatur sesudahnya."
      />
      <Sheet className="p-5 sm:p-6">
        <ImportQuizForm taId={taId} sections={sections} defaultSection={typeof minggu === "string" ? minggu : null} />
      </Sheet>
    </section>
  );
}
