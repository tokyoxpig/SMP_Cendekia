import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/dal";
import { BackLink, Sheet } from "@/components/ui/misc";
import { MaterialForm } from "../material-form";

export const metadata: Metadata = { title: "Tambah materi" };

export default async function NewMaterialPage({ params }: PageProps<"/guru/kelas/[taId]/materi/baru">) {
  await requireRole("guru");
  const { taId } = await params;
  return (
    <section className="grid gap-4">
      <BackLink href={`/guru/kelas/${taId}/materi`}>Daftar materi</BackLink>
      <h2 className="font-display text-xl font-bold">Tambah materi</h2>
      <Sheet className="max-w-2xl p-5 sm:p-6">
        <MaterialForm taId={taId} />
      </Sheet>
    </section>
  );
}
