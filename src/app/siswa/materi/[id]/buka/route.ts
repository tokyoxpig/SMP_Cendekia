import { redirect } from "next/navigation";
import { db, requireRole } from "@/lib/auth/dal";
import { fileUrl } from "@/lib/storage";
import { isViewableFile } from "@/lib/files";

// Buka materi langsung dari outline mapel: PDF/gambar tampil di browser,
// DOCX/PPTX diunduh, materi tautan diarahkan ke tautannya. URL bertanda tangan
// dibuat saat diklik, jadi tidak pernah kedaluwarsa walau halaman lama terbuka.
export async function GET(_req: Request, { params }: RouteContext<"/siswa/materi/[id]/buka">) {
  await requireRole("siswa");
  const { id } = await params;
  const [data] = await db((tx) => tx.materials.findMany({ where: { id }, select: { file_path: true, file_name: true, link_url: true } }));
  if (data?.file_path) {
    const url = isViewableFile(data.file_name ?? data.file_path)
      ? await fileUrl("materi", data.file_path)
      : await fileUrl("materi", data.file_path, { downloadName: data.file_name });
    if (url) redirect(url);
  }
  if (data?.link_url) redirect(data.link_url);
  redirect(`/siswa/materi/${id}`);
}
