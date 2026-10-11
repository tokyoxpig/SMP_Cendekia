import type { Metadata } from "next";
import { BookOpenText } from "@phosphor-icons/react/dist/ssr";
import { EditorHeading } from "@/components/editor-layout";
import { requireRole } from "@/lib/auth/dal";
import { getSectionOptions } from "@/lib/data/queries";
import { BackLink, Sheet } from "@/components/ui/misc";
import { MaterialForm } from "../material-form";

export const metadata: Metadata = { title: "Tambah materi" };

export default async function NewMaterialPage({ params, searchParams }: PageProps<"/guru/kelas/[taId]/materi/baru">) {
  await requireRole("guru");
  const { taId } = await params;
  const minggu = (await searchParams).minggu;
  const fromWeek = typeof minggu === "string" ? minggu : null;
  const sections = await getSectionOptions(taId);
  return (
    <section className="grid gap-4">
      <BackLink href={`/guru/kelas/${taId}/minggu`}>Beranda kelas</BackLink>
      <EditorHeading icon={<BookOpenText weight="duotone" />} title="Materi baru" note="Bacaan, berkas, atau tautan untuk dipelajari siswa." />
      <Sheet className="p-5 sm:p-6">
        <MaterialForm taId={taId} sections={sections} defaultSection={fromWeek} from={fromWeek ? "minggu" : undefined} />
      </Sheet>
    </section>
  );
}
