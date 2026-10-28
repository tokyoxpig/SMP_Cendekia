import "server-only";
import { isHttpUrl } from "@/lib/files";
import { verifyUpload } from "@/lib/storage/token";
import type { Bucket } from "@/lib/storage";

export type Attachment = {
  file_path: string | null;
  file_name: string | null;
  file_size: number | null;
  link_url: string | null;
};

// Membaca lampiran dari FormData yang dikirim UploadForm.
// Berkas baru hanya diterima lewat token dari rute unggah (/api/unggah): token itu
// membuktikan berkas sudah diperiksa server, milik pengguna ini, dan berada di
// folder yang benar (`prefix`), sehingga lokasi, nama, dan ukurannya tidak bisa
// dipalsukan dari browser.
export async function readAttachment(
  formData: FormData,
  bucket: Bucket,
  prefix: string,
  userId: string,
  existing: Attachment | null,
): Promise<{ value: Attachment; removedPath: string | null } | { error: string }> {
  const mode = String(formData.get("mode") ?? "berkas");
  const rawLink = String(formData.get("link_url") ?? "").trim();
  const token = String(formData.get("berkas_token") ?? "");
  const keep = formData.get("keep_file") === "1";

  if (rawLink && !isHttpUrl(rawLink)) return { error: "Tautan harus diawali https://" };

  let file: Pick<Attachment, "file_path" | "file_name" | "file_size"> = { file_path: null, file_name: null, file_size: null };
  if (token) {
    const upload = await verifyUpload(token);
    if (!upload || upload.userId !== userId || upload.bucket !== bucket || !upload.key.startsWith(`${prefix}/`)) {
      return { error: "Berkas tidak valid. Unggah ulang berkasnya." };
    }
    file = { file_path: upload.key, file_name: upload.name, file_size: upload.size };
  } else if (keep && existing?.file_path) {
    file = { file_path: existing.file_path, file_name: existing.file_name, file_size: existing.file_size };
  }

  const value: Attachment =
    mode === "tautan"
      ? { file_path: null, file_name: null, file_size: null, link_url: rawLink || null }
      : mode === "berkas"
        ? { ...file, link_url: null }
        : { ...file, link_url: rawLink || null };

  const removedPath = existing?.file_path && existing.file_path !== value.file_path ? existing.file_path : null;
  return { value, removedPath };
}
