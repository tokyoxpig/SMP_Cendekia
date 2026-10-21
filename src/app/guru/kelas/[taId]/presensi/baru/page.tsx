import type { Metadata } from "next";
import { requireRole } from "@/lib/auth/dal";
import { getClassRoster, getCourse } from "@/lib/data/queries";
import { BackLink } from "@/components/ui/misc";
import { createMeetingWithAttendance } from "@/app/guru/actions";
import { todayWib } from "@/lib/format";
import type { AttendanceStatus } from "@/lib/types";
import { AttendanceSheet } from "../attendance-sheet";

export const metadata: Metadata = { title: "Isi presensi" };

// Presensi baru (US-10): semua siswa berstatus awal Hadir; pertemuan baru
// terbentuk setelah guru menekan Simpan.
export default async function NewAttendancePage({ params }: PageProps<"/guru/kelas/[taId]/presensi/baru">) {
  await requireRole("guru");
  const { taId } = await params;
  const course = await getCourse(taId);
  const roster = await getClassRoster(course.class.id);
  const today = todayWib();
  const initial: Record<string, AttendanceStatus> = Object.fromEntries(roster.map((s) => [s.id, "hadir" as const]));

  return (
    <section className="grid gap-4">
      <BackLink href={`/guru/kelas/${taId}/presensi`}>Daftar pertemuan</BackLink>
      <div>
        <h2 className="font-display text-xl font-bold">Presensi baru</h2>
        <p className="text-tinta-2">Semua siswa sudah ditandai Hadir. Ubah yang tidak hadir, lalu simpan. Pertemuan baru tercatat setelah disimpan.</p>
      </div>
      {roster.length === 0 ? (
        <p className="text-tinta-2">Belum ada siswa di kelas ini.</p>
      ) : (
        <AttendanceSheet
          students={roster}
          initial={initial}
          initialNotes={{}}
          topic=""
          date={{ defaultValue: today, max: today }}
          action={createMeetingWithAttendance.bind(null, taId)}
        />
      )}
    </section>
  );
}
