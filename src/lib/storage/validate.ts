import "server-only";
import { unzipSync } from "fflate";

// Pemeriksaan isi berkas di server (R-13, TR-07): ekstensi saja tidak cukup,
// .exe yang diganti nama menjadi .pdf harus ditolak. Isi DOCX/PPTX hanya
// didaftar namanya (tidak diekstrak), jadi aman dari ZIP bom.

export type FileType = "pdf" | "docx" | "pptx" | "jpg" | "png";

const MIME: Record<FileType, string> = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  jpg: "image/jpeg",
  png: "image/png",
};

export function typeFromName(name: string): FileType | null {
  const ext = name.toLowerCase().match(/\.([a-z0-9]+)$/)?.[1];
  if (ext === "jpeg" || ext === "jpg") return "jpg";
  return ext === "pdf" || ext === "docx" || ext === "pptx" || ext === "png" ? ext : null;
}

export const mimeOf = (type: FileType) => MIME[type];

const startsWith = (bytes: Uint8Array, sig: number[]) => sig.every((b, i) => bytes[i] === b);

function zipEntries(bytes: Uint8Array) {
  const names: string[] = [];
  try {
    unzipSync(bytes, {
      filter: (file) => {
        names.push(file.name);
        return false;
      },
    });
  } catch {
    return null;
  }
  return names;
}

// true bila isi berkas sesuai dengan jenis dari ekstensinya
export function contentMatches(type: FileType, bytes: Uint8Array) {
  switch (type) {
    case "pdf":
      return new TextDecoder("latin1").decode(bytes.subarray(0, 1024)).includes("%PDF-");
    case "png":
      return startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    case "jpg":
      return startsWith(bytes, [0xff, 0xd8, 0xff]);
    case "docx":
    case "pptx": {
      if (!startsWith(bytes, [0x50, 0x4b, 0x03, 0x04])) return false;
      const names = zipEntries(bytes);
      const marker = type === "docx" ? "word/document.xml" : "ppt/presentation.xml";
      return Boolean(names?.includes("[Content_Types].xml") && names.includes(marker));
    }
  }
}
