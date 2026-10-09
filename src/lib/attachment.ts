import "server-only";
import { isHttpUrl } from "@/lib/files";

export type Attachment = {
  file_path: string | null;
  file_name: string | null;
  file_size: number | null;
  link_url: string | null;
};

// Membaca lampiran dari FormData yang dikirim UploadForm.
// `prefix` memastikan path berkas memang berada di folder yang benar
// (mis. siswa tidak bisa menautkan berkas milik siswa lain).
export function readAttachment(
  formData: FormData,
  prefix: string,
  existing: Attachment | null,
): { value: Attachment; removedPath: string | null } | { error: string } {
  const mode = String(formData.get("mode") ?? "berkas");
  const rawLink = String(formData.get("link_url") ?? "").trim();
  const newPath = String(formData.get("file_path") ?? "");
  const keep = formData.get("keep_file") === "1";

  if (rawLink && !isHttpUrl(rawLink)) return { error: "Tautan harus diawali https://" };
  if (newPath && !newPath.startsWith(`${prefix}/`)) return { error: "Lokasi berkas tidak valid." };

  let file: Pick<Attachment, "file_path" | "file_name" | "file_size"> = { file_path: null, file_name: null, file_size: null };
  if (newPath) {
    file = {
      file_path: newPath,
      file_name: String(formData.get("file_name") ?? "").slice(0, 200) || null,
      file_size: Number(formData.get("file_size")) || null,
    };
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
