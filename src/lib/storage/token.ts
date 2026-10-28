import "server-only";
import { SignJWT, jwtVerify } from "jose";
import type { Bucket } from "@/lib/storage";

// Token bertanda tangan untuk berkas:
// - "unggah": bukti dari server bahwa berkas sudah diperiksa dan disimpan, berisi
//   lokasi, nama, dan ukurannya. Server Action hanya menerima lampiran lewat token
//   ini, jadi metadata berkas tidak bisa dipalsukan dari browser.
// - "berkas": tautan sementara untuk driver disk.

function key() {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error("SESSION_SECRET belum diisi");
  return new TextEncoder().encode(secret);
}

export type UploadClaims = { userId: string; bucket: Bucket; key: string; name: string; size: number };

export async function signUpload(c: UploadClaims) {
  return new SignJWT({ b: c.bucket, k: c.key, n: c.name, s: c.size })
    .setProtectedHeader({ alg: "HS256" })
    .setAudience("unggah")
    .setSubject(c.userId)
    .setIssuedAt()
    .setExpirationTime("2h")
    .sign(key());
}

export async function verifyUpload(token: string): Promise<UploadClaims | null> {
  try {
    const { payload } = await jwtVerify(token, key(), { audience: "unggah", algorithms: ["HS256"] });
    const { b, k, n, s } = payload as { b?: unknown; k?: unknown; n?: unknown; s?: unknown };
    if ((b !== "materi" && b !== "tugas") || typeof k !== "string" || typeof n !== "string" || typeof s !== "number" || !payload.sub) return null;
    return { userId: payload.sub, bucket: b, key: k, name: n, size: s };
  } catch {
    return null;
  }
}

export type FileLink = { bucket: Bucket; key: string; downloadName: string | null };

export async function signFileLink(link: FileLink, expiresIn: number) {
  return new SignJWT({ b: link.bucket, k: link.key, d: link.downloadName })
    .setProtectedHeader({ alg: "HS256" })
    .setAudience("berkas")
    .setIssuedAt()
    .setExpirationTime(Math.floor(Date.now() / 1000) + expiresIn)
    .sign(key());
}

export async function verifyFileLink(token: string): Promise<FileLink | null> {
  try {
    const { payload } = await jwtVerify(token, key(), { audience: "berkas", algorithms: ["HS256"] });
    const { b, k, d } = payload as { b?: unknown; k?: unknown; d?: unknown };
    if ((b !== "materi" && b !== "tugas") || typeof k !== "string") return null;
    return { bucket: b, key: k, downloadName: typeof d === "string" ? d : null };
  } catch {
    return null;
  }
}
