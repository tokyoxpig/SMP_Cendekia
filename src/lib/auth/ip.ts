import "server-only";
import { headers } from "next/headers";

// Alamat IP untuk batas percobaan login (R-08). Header X-Real-IP / X-Forwarded-For
// hanya dipercaya bila aplikasi berada di belakang reverse proxy yang menimpanya
// (TRUST_PROXY=1); tanpa itu header bisa dipalsukan, jadi semua percobaan
// dihitung per username saja.
export async function clientIp() {
  if (process.env.TRUST_PROXY !== "1") return "-";
  const h = await headers();
  const ip = h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0];
  return ip?.trim().slice(0, 64) || "-";
}
