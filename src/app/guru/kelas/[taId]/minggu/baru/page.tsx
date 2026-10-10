import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/dal";
import { getSectionOptions } from "@/lib/data/queries";
import { BackLink, Sheet } from "@/components/ui/misc";
import { SectionForm } from "../section-form";

export const metadata: Metadata = { title: "Tambah minggu" };

export default async function NewSectionPage({ params }: PageProps<"/guru/kelas/[taId]/minggu/baru">) {
  await requireRole("guru");
  const { taId } = await params;
  const existing = await getSectionOptions(taId);
  return (
    <section className="grid gap-4">
      <BackLink href={`/guru/kelas/${taId}/minggu`}>Minggu</BackLink>
      <h2 className="font-display text-xl font-bold">Tambah minggu</h2>
      <Sheet className="max-w-2xl p-5 sm:p-6">
        <SectionForm taId={taId} suggestedTitle={`Minggu ke-${existing.length + 1} – `} />
      </Sheet>
    </section>
  );
}
