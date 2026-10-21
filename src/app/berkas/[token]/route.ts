import type { NextRequest } from "next/server";
import { getFile } from "@/lib/storage";
import { verifyFileLink } from "@/lib/storage/token";
import { mimeOf, typeFromName } from "@/lib/storage/validate";

// Tautan sementara untuk driver disk (TR-07). Token dibuat server setelah hak
// akses diperiksa dan kedaluwarsa sendiri (bawaan 30 menit).
export async function GET(_request: NextRequest, ctx: RouteContext<"/berkas/[token]">) {
  const { token } = await ctx.params;
  const link = await verifyFileLink(token);
  if (!link) return new Response("Tautan berkas tidak berlaku atau sudah kedaluwarsa.", { status: 404 });
  const bytes = await getFile(link.bucket, link.key);
  if (!bytes) return new Response("Berkas tidak ditemukan.", { status: 404 });
  const type = typeFromName(link.downloadName ?? link.key);
  const filename = (link.downloadName ?? link.key.split("/").pop() ?? "berkas").replace(/["\r\n]/g, "");
  return new Response(bytes as BodyInit, {
    headers: {
      "Content-Type": type ? mimeOf(type) : "application/octet-stream",
      "Content-Disposition": `${link.downloadName ? "attachment" : "inline"}; filename="${encodeURIComponent(filename)}"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
