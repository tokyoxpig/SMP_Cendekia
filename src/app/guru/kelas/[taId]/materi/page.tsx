import type { Metadata } from "next";
import Link from "next/link";
import { BookOpenText, LinkSimple, Paperclip } from "@phosphor-icons/react/dist/ssr";
import { requireRole } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { EmptyState, Sheet } from "@/components/ui/misc";
import { ButtonLink } from "@/components/ui/button";
import { StatusChip } from "@/components/ui/status-chip";
import { FormMessage } from "@/components/ui/form-message";
import { formatDate } from "@/lib/format";
import type { Material } from "@/lib/types";

export const metadata: Metadata = { title: "Materi" };

export default async function TeacherMaterialsPage({ params, searchParams }: PageProps<"/guru/kelas/[taId]/materi">) {
  await requireRole("guru");
  const { taId } = await params;
  const sp = await searchParams;
  const supabase = await createClient();
  const { data } = await supabase
    .from("materials")
    .select("id, title, file_path, file_name, link_url, is_published, created_at")
    .eq("ta_id", taId)
    .order("created_at", { ascending: false });
  const materials = (data ?? []) as Material[];

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-tinta-2">{materials.length ? `${materials.length} materi` : "Belum ada materi"}</p>
        <ButtonLink href={`/guru/kelas/${taId}/materi/baru`}>Tambah materi</ButtonLink>
      </div>
      {sp.tersimpan ? <FormMessage className="mb-4" state={{ success: "Materi tersimpan." }} /> : null}
      {materials.length === 0 ? (
        <EmptyState
          icon={<BookOpenText />}
          title="Belum ada materi untuk kelas ini"
          action={<ButtonLink href={`/guru/kelas/${taId}/materi/baru`}>Tambah materi</ButtonLink>}
        >
          Unggah PDF, slide, atau tautan bacaan. Siswa di kelas ini langsung bisa membukanya.
        </EmptyState>
      ) : (
        <Sheet className="divide-y divide-garis overflow-hidden">
          {materials.map((m) => (
            <Link key={m.id} href={`/guru/kelas/${taId}/materi/${m.id}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3.5 hover:bg-lembar-2">
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{m.title}</span>
                <span className="angka flex items-center gap-3 text-sm text-tinta-2">
                  {formatDate(m.created_at)}
                  {m.file_path ? (
                    <span className="inline-flex items-center gap-1">
                      <Paperclip aria-hidden className="size-3.5" /> Berkas
                    </span>
                  ) : null}
                  {m.link_url ? (
                    <span className="inline-flex items-center gap-1">
                      <LinkSimple aria-hidden className="size-3.5" /> Tautan
                    </span>
                  ) : null}
                </span>
              </span>
              {!m.is_published ? <StatusChip>Draf</StatusChip> : null}
            </Link>
          ))}
        </Sheet>
      )}
    </section>
  );
}
