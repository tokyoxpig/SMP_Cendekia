import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { signedUrl } from "@/lib/data/queries";
import { isViewableFile } from "@/lib/files";

// Buka materi langsung dari outline mapel: PDF/gambar tampil di browser,
// DOCX/PPTX diunduh, materi tautan diarahkan ke tautannya. URL bertanda tangan
// dibuat saat diklik, jadi tidak pernah kedaluwarsa walau halaman lama terbuka.
export async function GET(_req: Request, { params }: RouteContext<"/siswa/materi/[id]/buka">) {
  await requireRole("siswa");
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from("materials").select("file_path, file_name, link_url").eq("id", id).maybeSingle();
  if (data?.file_path) {
    const url = isViewableFile(data.file_name ?? data.file_path)
      ? await signedUrl("materi", data.file_path)
      : await signedUrl("materi", data.file_path, data.file_name);
    if (url) redirect(url);
  }
  if (data?.link_url) redirect(data.link_url);
  redirect(`/siswa/materi/${id}`);
}
