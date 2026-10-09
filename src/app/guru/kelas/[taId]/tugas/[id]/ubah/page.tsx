import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { BackLink, Sheet } from "@/components/ui/misc";
import { ActionForm } from "@/components/ui/action-form";
import { deleteTask } from "@/app/guru/actions";
import { TaskForm } from "../../task-form";
import type { Task } from "@/lib/types";

export const metadata: Metadata = { title: "Ubah tugas" };

export default async function EditTaskPage({ params }: PageProps<"/guru/kelas/[taId]/tugas/[id]/ubah">) {
  await requireRole("guru");
  const { taId, id } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from("tasks").select("*").eq("id", id).eq("ta_id", taId).maybeSingle();
  if (!data) notFound();
  const task = data as Task;
  return (
    <section className="grid gap-4">
      <BackLink href={`/guru/kelas/${taId}/tugas/${id}`}>Kembali ke tugas</BackLink>
      <h2 className="font-display text-xl font-bold">Ubah tugas</h2>
      <Sheet className="max-w-2xl p-5 sm:p-6">
        <TaskForm taId={taId} task={task} defaultDue="" />
      </Sheet>
      <div className="max-w-2xl">
        <ActionForm
          action={deleteTask.bind(null, taId, id)}
          submitLabel="Hapus tugas"
          submitVariant="bahaya"
          submitSize="sm"
          confirmText={`Hapus tugas "${task.title}"?`}
        />
      </div>
    </section>
  );
}
