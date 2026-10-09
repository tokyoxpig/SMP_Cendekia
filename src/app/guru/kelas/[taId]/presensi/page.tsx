import type { Metadata } from "next";
import Link from "next/link";
import { CaretRight } from "@phosphor-icons/react/dist/ssr";
import { requireRole } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { getClassRoster, getCourse } from "@/lib/data/queries";
import { SectionTitle, Sheet } from "@/components/ui/misc";
import { ActionForm } from "@/components/ui/action-form";
import { Field, Input } from "@/components/ui/field";
import { createMeeting } from "@/app/guru/actions";
import { formatDate, todayWib } from "@/lib/format";
import type { AttendanceStatus, Meeting } from "@/lib/types";

export const metadata: Metadata = { title: "Presensi" };

export default async function TeacherAttendancePage({ params }: PageProps<"/guru/kelas/[taId]/presensi">) {
  await requireRole("guru");
  const { taId } = await params;
  const course = await getCourse(taId);
  const supabase = await createClient();
  const [{ data: meetingsData }, roster] = await Promise.all([
    supabase.from("meetings").select("id, ta_id, number, meeting_date, topic").eq("ta_id", taId).order("number", { ascending: false }),
    getClassRoster(course.class.id),
  ]);
  const meetings = (meetingsData ?? []) as Meeting[];
  const { data: att } = meetings.length
    ? await supabase.from("attendance").select("meeting_id, student_id, status").in("meeting_id", meetings.map((m) => m.id))
    : { data: [] as { meeting_id: string; student_id: string; status: AttendanceStatus }[] };
  const rows = (att ?? []) as { meeting_id: string; student_id: string; status: AttendanceStatus }[];

  const perMeeting = (id: string) => rows.filter((r) => r.meeting_id === id);
  const recap = roster.map((s) => {
    const mine = rows.filter((r) => r.student_id === s.id);
    const c = { hadir: 0, sakit: 0, izin: 0, alpa: 0 } as Record<AttendanceStatus, number>;
    for (const r of mine) c[r.status]++;
    return { ...s, ...c };
  });

  return (
    <div className="grid gap-8">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <section>
          <SectionTitle>Pertemuan</SectionTitle>
          {meetings.length === 0 ? (
            <p className="rounded-panel border border-dashed border-garis-kuat px-4 py-6 text-center text-tinta-2">
              Belum ada pertemuan. Buat pertemuan untuk mulai mengisi presensi.
            </p>
          ) : (
            <Sheet className="divide-y divide-garis overflow-hidden">
              {meetings.map((m) => {
                const filled = perMeeting(m.id);
                const absent = filled.filter((r) => r.status === "alpa").length;
                return (
                  <Link key={m.id} href={`/guru/kelas/${taId}/presensi/${m.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-lembar-2">
                    <span className="angka w-10 font-display text-lg font-bold text-tinta-2">{m.number}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{m.topic ?? `Pertemuan ${m.number}`}</span>
                      <span className="angka text-sm text-tinta-2">
                        {formatDate(m.meeting_date)} · {filled.length}/{roster.length} terisi{absent ? ` · ${absent} alpa` : ""}
                      </span>
                    </span>
                    <CaretRight aria-hidden className="size-4 text-tinta-2" />
                  </Link>
                );
              })}
            </Sheet>
          )}
        </section>
        <Sheet className="h-fit p-5">
          <SectionTitle>Pertemuan baru</SectionTitle>
          <ActionForm action={createMeeting.bind(null, taId)} submitLabel="Buat dan isi presensi">
            <Field label="Tanggal" htmlFor="meeting_date">
              <Input id="meeting_date" name="meeting_date" type="date" defaultValue={todayWib()} required />
            </Field>
            <Field label="Topik" htmlFor="topic">
              <Input id="topic" name="topic" maxLength={160} placeholder="Opsional" />
            </Field>
          </ActionForm>
        </Sheet>
      </div>

      {meetings.length > 0 && roster.length > 0 ? (
        <section>
          <SectionTitle>Rekap kehadiran</SectionTitle>
          <Sheet className="overflow-x-auto">
            <table className="w-full min-w-[480px] text-left">
              <thead className="text-sm text-tinta-2">
                <tr className="border-b border-garis">
                  <th scope="col" className="px-4 py-2.5 font-medium">Nama</th>
                  <th scope="col" className="px-3 py-2.5 text-right font-medium">Hadir</th>
                  <th scope="col" className="px-3 py-2.5 text-right font-medium">Sakit</th>
                  <th scope="col" className="px-3 py-2.5 text-right font-medium">Izin</th>
                  <th scope="col" className="px-4 py-2.5 text-right font-medium">Alpa</th>
                </tr>
              </thead>
              <tbody className="angka divide-y divide-garis">
                {recap.map((r) => (
                  <tr key={r.id}>
                    <th scope="row" className="px-4 py-2.5 font-normal">{r.full_name}</th>
                    <td className="px-3 py-2.5 text-right">{r.hadir}</td>
                    <td className="px-3 py-2.5 text-right">{r.sakit}</td>
                    <td className="px-3 py-2.5 text-right">{r.izin}</td>
                    <td className={r.alpa ? "px-4 py-2.5 text-right font-semibold text-merah" : "px-4 py-2.5 text-right"}>{r.alpa}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Sheet>
        </section>
      ) : null}
    </div>
  );
}
