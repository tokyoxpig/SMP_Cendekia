import "server-only";
import { db } from "@/lib/auth/dal";
import type { AttendanceCount } from "@/lib/attendance";

// Rekap presensi dari view v_rekap_presensi (R-23): Hadir, Sakit, Izin, Alpa, dan
// total pertemuan sejak siswa masuk kelas. Database membatasi barisnya sesuai
// peran (siswa sendiri, guru pengampu, wali kelas, Admin).
export type PresenceRow = AttendanceCount & { ta_id: string; student_id: string };

type Filter = { taIds?: string[]; classId?: string; studentId?: string };

export async function getAttendanceRecap({ taIds, classId, studentId }: Filter): Promise<PresenceRow[]> {
  const rows = await db((tx) =>
    tx.$queryRaw<PresenceRow[]>`
      select ta_id::text, student_id::text, total::int, hadir::int, sakit::int, izin::int, alpa::int
      from public.v_rekap_presensi
      where (${taIds ?? null}::uuid[] is null or ta_id = any(${taIds ?? null}::uuid[]))
        and (${classId ?? null}::uuid is null or class_id = ${classId ?? null}::uuid)
        and (${studentId ?? null}::uuid is null or student_id = ${studentId ?? null}::uuid)`,
  );
  return rows;
}

// Peta "siswa:ruang mapel" -> hitungan, untuk tabel
export function recapByKey(rows: PresenceRow[]) {
  return new Map(rows.map((r) => [`${r.student_id}:${r.ta_id}`, r]));
}
