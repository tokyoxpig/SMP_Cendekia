// Aturan berkas (R-03, TR-05): PDF, DOCX, PPTX, JPG, PNG, maksimal 10 MB
export const MAX_FILE_BYTES = 10 * 1024 * 1024;

export const ALLOWED_MIME = [
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "image/jpeg",
  "image/png",
] as const;

export const ACCEPT_ATTR = ".pdf,.docx,.pptx,.jpg,.jpeg,.png";

const EXT_OK = /\.(pdf|docx|pptx|jpe?g|png)$/i;

export function checkFile(file: File): string | null {
  if (!EXT_OK.test(file.name) && !(ALLOWED_MIME as readonly string[]).includes(file.type)) {
    return "Jenis berkas belum didukung. Gunakan PDF, DOCX, PPTX, JPG, atau PNG.";
  }
  if (file.size > MAX_FILE_BYTES) {
    const mb = (file.size / (1024 * 1024)).toFixed(1).replace(".", ",");
    return `Berkas ${mb} MB melebihi batas 10 MB. Simpan di Google Drive atau OneDrive, lalu kirim tautannya.`;
  }
  return null;
}

// Nama berkas aman untuk path Storage
export function safeFileName(name: string) {
  const dot = name.lastIndexOf(".");
  const base = (dot > 0 ? name.slice(0, dot) : name)
    .normalize("NFKD")
    .replace(/[^\w.-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
  const ext = dot > 0 ? name.slice(dot).toLowerCase() : "";
  return `${base || "berkas"}${ext}`;
}

// Berkas yang bisa ditampilkan langsung di browser tanpa diunduh
export function isViewableFile(name: string | null | undefined) {
  return Boolean(name && /\.(pdf|jpe?g|png)$/i.test(name));
}

export function isHttpUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}
