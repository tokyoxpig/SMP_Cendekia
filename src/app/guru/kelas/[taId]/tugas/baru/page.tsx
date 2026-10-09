import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/dal";
import { BackLink, Sheet } from "@/components/ui/misc";
import { toWibInputValue } from "@/lib/format";
import { TaskForm } from "../task-form";

export const metadata: Metadata = { title: "Buat tugas" };

// Bawaan: tenggat satu minggu lagi pukul 23.59 WIB
function defaultDue() {
  const base = toWibInputValue(new Date(Date.now() + 7 * 24 * 3600_000));
  return `${base.slice(0, 10)}T23:59`;
}

export default async function NewTaskPage({ params }: PageProps<"/guru/kelas/[taId]/tugas/baru">) {
  await requireRole("guru");
  const { taId } = await params;
  return (
    <section className="grid gap-4">
      <BackLink href={`/guru/kelas/${taId}/tugas`}>Daftar tugas</BackLink>
      <h2 className="font-display text-xl font-bold">Buat tugas</h2>
      <Sheet className="max-w-2xl p-5 sm:p-6">
        <TaskForm taId={taId} defaultDue={defaultDue()} />
      </Sheet>
    </section>
  );
}
