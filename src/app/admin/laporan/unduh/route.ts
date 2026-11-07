import type { NextRequest } from "next/server";
import { getViewer } from "@/lib/auth/dal";
import { reportResponse } from "@/lib/report/download";

// Admin boleh membuat ringkasan laporan untuk semua kelas (R-25)
export async function GET(request: NextRequest) {
  const viewer = await getViewer();
  if (!viewer || viewer.role !== "admin") return new Response("Tidak diizinkan", { status: 403 });
  const classId = request.nextUrl.searchParams.get("kelas");
  // ID kelas yang bukan UUID langsung ditolak, bukan dilempar ke database
  if (!classId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(classId)) {
    return new Response("Pilih kelas.", { status: 400 });
  }
  return reportResponse(classId, request.nextUrl.searchParams);
}
