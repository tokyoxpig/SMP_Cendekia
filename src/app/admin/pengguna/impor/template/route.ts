import { requireRole } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { getActiveSemester } from "@/lib/data/queries";

// Template CSV impor siswa. Pemisah titik koma (bawaan Excel berbahasa Indonesia)
// dan BOM UTF-8 agar huruf tetap benar saat dibuka di Excel. Contoh kelas memakai
// nama kelas yang benar-benar ada di semester aktif.
export async function GET() {
  await requireRole("admin");
  const semester = await getActiveSemester();
  const supabase = await createClient();
  const { data: classes } = semester
    ? await supabase.from("classes").select("nama").eq("semester_id", semester.id).is("deleted_at", null).order("nama").limit(2)
    : { data: [] as { nama: string }[] };
  const kelas1 = classes?.[0]?.nama ?? "VII-A";
  const kelas2 = classes?.[1]?.nama ?? kelas1;

  const rows = [
    ["nama", "username", "nis", "jenis_kelamin", "kelas", "kata_sandi"],
    ["Ahmad Fauzi", "ahmad.fauzi", "0091234561", "L", kelas1, ""],
    ["Siti Rahmah", "siti.rahmah", "0091234562", "P", kelas2, "bintang4821"],
  ];
  const csv = "\uFEFF" + rows.map((r) => r.join(";")).join("\r\n") + "\r\n";

  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="template-impor-siswa.csv"',
      "Cache-Control": "no-store",
    },
  });
}
