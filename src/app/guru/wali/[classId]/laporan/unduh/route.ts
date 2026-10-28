import type { NextRequest } from "next/server";
import { getViewer } from "@/lib/auth/dal";
import { getWaliClasses } from "@/lib/data/homeroom";
import { reportResponse } from "@/lib/report/download";

// Wali kelas hanya boleh membuat laporan untuk kelas yang diwalikan (R-25)
export async function GET(request: NextRequest, ctx: RouteContext<"/guru/wali/[classId]/laporan/unduh">) {
  const viewer = await getViewer();
  if (!viewer || viewer.role !== "guru") return new Response("Tidak diizinkan", { status: 403 });
  const { classId } = await ctx.params;
  const isWali = (await getWaliClasses(viewer.id)).some((c) => c.id === classId);
  if (!isWali) return new Response("Tidak diizinkan", { status: 403 });
  return reportResponse(classId, request.nextUrl.searchParams);
}
