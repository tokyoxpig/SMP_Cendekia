import { NextResponse, type NextRequest } from "next/server";
import { getViewer } from "@/lib/auth/dal";
import { withUser } from "@/lib/db";
import { MAX_FILE_BYTES, safeFileName } from "@/lib/files";
import { putFile, type Bucket } from "@/lib/storage";
import { signUpload } from "@/lib/storage/token";
import { contentMatches, mimeOf, typeFromName } from "@/lib/storage/validate";

// Unggah satu berkas lewat server (TR-07). Rute ini tidak lewat proxy agar badan
// permintaan 10 MB tidak terpotong, jadi sesi dan hak akses diperiksa di sini.
// Badan permintaan = isi berkas; tujuan, id, dan nama di query string.
//   tujuan=materi&id=<ruang mapel>  : guru pengampu (materi dan lampiran tugas)
//   tujuan=tugas&id=<tugas>         : siswa di kelas itu, selama pengumpulan terbuka

const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function POST(request: NextRequest) {
  const viewer = await getViewer();
  if (!viewer) return bad("Sesi berakhir. Silakan masuk lagi.", 401);

  // Hanya dari halaman aplikasi sendiri
  const origin = request.headers.get("origin");
  if (origin && origin !== request.nextUrl.origin) return bad("Asal permintaan tidak dikenal.", 403);

  const params = request.nextUrl.searchParams;
  const bucket = params.get("tujuan") as Bucket | null;
  const targetId = params.get("id") ?? "";
  const name = (params.get("nama") ?? "").slice(0, 200);
  if ((bucket !== "materi" && bucket !== "tugas") || !/^[0-9a-f-]{36}$/i.test(targetId) || !name) return bad("Permintaan tidak lengkap.");

  const type = typeFromName(name);
  if (!type) return bad("Jenis berkas belum didukung. Gunakan PDF, DOCX, PPTX, JPG, atau PNG.");
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > MAX_FILE_BYTES) return bad("Berkas melebihi batas 10 MB. Kirim tautan sebagai gantinya.", 413);

  // Hak unggah diperiksa dengan sesi pengguna, jadi RLS ikut menjaga.
  // Batas ukuran: 10 MB untuk materi, batas tugas (1-10 MB) untuk jawaban siswa.
  let limitMb = 10;
  const allowed = await withUser(viewer.id, async (tx) => {
    if (bucket === "materi") {
      if (viewer.role !== "guru") return "Hanya guru pengampu yang bisa mengunggah materi.";
      const n = await tx.teaching_assignments.count({ where: { id: targetId, teacher_id: viewer.id, deleted_at: null } });
      return n ? null : "Ruang mapel tidak ditemukan.";
    }
    if (viewer.role !== "siswa") return "Hanya siswa yang bisa mengumpulkan tugas.";
    const [task] = await tx.tasks.findMany({
      where: { id: targetId, is_published: true },
      select: { opens_at: true, due_at: true, allow_late: true, max_file_mb: true },
    });
    if (!task) return "Tugas tidak ditemukan.";
    limitMb = task.max_file_mb;
    const now = Date.now();
    if (new Date(task.opens_at).getTime() > now) return "Tugas ini belum dibuka.";
    if (await tx.task_exemptions.count({ where: { task_id: targetId, student_id: viewer.id } })) return "Kamu dibebaskan dari tugas ini.";
    const [sub] = await tx.$queryRaw<{ dinilai: boolean; revisi: boolean }[]>`
      select dinilai, coalesce(returned_at > submitted_at, false) as revisi from public.v_pengumpulan_siswa where task_id = ${targetId}::uuid`;
    if (sub?.dinilai) return "Tugas ini sudah dinilai, jawaban tidak bisa diganti lagi.";
    if (!task.allow_late && !sub?.revisi && new Date(task.due_at).getTime() < now) return "Tenggat sudah lewat dan tugas ini tidak menerima pengumpulan terlambat.";
    return null;
  });
  if (allowed) return bad(allowed, 403);
  const limitBytes = Math.min(limitMb * 1024 * 1024, MAX_FILE_BYTES);
  const tooBig = `Berkas melebihi batas ${limitMb} MB. Kirim tautan sebagai gantinya bila tugas menerimanya.`;
  if (declared > limitBytes) return bad(tooBig, 413);

  const bytes = new Uint8Array(await request.arrayBuffer());
  if (bytes.byteLength === 0) return bad("Berkas kosong.");
  if (bytes.byteLength > limitBytes) return bad(tooBig, 413);
  if (!contentMatches(type, bytes)) return bad("Isi berkas tidak sesuai dengan jenisnya. Pastikan berkas asli PDF, DOCX, PPTX, JPG, atau PNG.");

  // Nama acak di penyimpanan; nama asli hanya disimpan sebagai keterangan
  const random = crypto.randomUUID();
  const key = bucket === "materi" ? `${targetId}/${random}-${safeFileName(name)}` : `${targetId}/${viewer.id}/${random}-${safeFileName(name)}`;
  try {
    await putFile(bucket, key, bytes, mimeOf(type));
  } catch {
    return bad("Berkas belum tersimpan. Coba lagi.", 502);
  }
  const token = await signUpload({ userId: viewer.id, bucket, key, name, size: bytes.byteLength });
  return NextResponse.json({ token });
}
