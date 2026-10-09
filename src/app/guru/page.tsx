import type { Metadata } from "next";
import Link from "next/link";
import { requireRole } from "@/lib/auth/dal";
import { getTeacherQueue } from "@/lib/data/teacher";
import { getActiveSemester } from "@/lib/data/queries";
import { PageHeader, SectionTitle, Stabilo } from "@/components/ui/misc";
import { TabList, TabRow } from "@/components/subject";
import { StatusChip } from "@/components/ui/status-chip";
import { describeDue, firstName, formatLongDate, isUrgent } from "@/lib/format";

export const metadata: Metadata = { title: "Beranda Guru" };

export default async function TeacherHome() {
  const viewer = await requireRole("guru");
  const [{ courses, items, upcoming }, semester] = await Promise.all([getTeacherQueue(viewer.id), getActiveSemester()]);
  const now = new Date();
  const totalPending = items.reduce((s, i) => s + i.pending, 0);

  return (
    <>
      <PageHeader
        title={`Assalamu'alaikum, ${firstName(viewer.fullName)}`}
        description={`${formatLongDate(now)}${semester ? ` · Semester ${semester.periode} ${semester.tahun_ajaran}` : ""}`}
      />

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <section>
          <SectionTitle action={items.length ? <Link href="/guru/penilaian" className="text-sm font-medium text-biru hover:underline">Semua</Link> : undefined}>
            Perlu dinilai
          </SectionTitle>
          {items.length === 0 ? (
            <p className="rounded-panel border border-dashed border-garis-kuat px-4 py-6 text-tinta-2">
              Semua pekerjaan siswa sudah dinilai.
            </p>
          ) : (
            <>
              <p className="mb-3 text-sm text-tinta-2">
                <span className="angka">{totalPending}</span> pekerjaan siswa menunggu nilai.
              </p>
              <TabList>
                {items.slice(0, 6).map((item) => (
                  <TabRow
                    key={`${item.kind}-${item.id}`}
                    color={item.course.subject.color}
                    href={item.href}
                    aside={<StatusChip tone="stabilo">{item.pending}</StatusChip>}
                  >
                    <p className="font-medium">{item.title}</p>
                    <p className="text-sm text-tinta-2">
                      {item.kind === "tugas" ? "Tugas" : "Esai kuis"} · {item.course.subject.nama} {item.course.class.nama}
                    </p>
                  </TabRow>
                ))}
              </TabList>
            </>
          )}
        </section>

        <div className="grid content-start gap-8">
          <section>
            <SectionTitle>Tenggat 7 hari ke depan</SectionTitle>
            {upcoming.length === 0 ? (
              <p className="text-tinta-2">Tidak ada tugas yang jatuh tempo minggu ini.</p>
            ) : (
              <TabList>
                {upcoming.map((t) => {
                  const due = describeDue(t.due_at, now);
                  return (
                    <TabRow key={t.id} color={t.course.subject.color} href={`/guru/kelas/${t.course.id}/tugas/${t.id}`}>
                      <p className="font-medium">{t.title}</p>
                      <p className="angka text-sm text-tinta-2">
                        {t.course.class.nama} · {isUrgent(t.due_at, now) ? <Stabilo>{due}</Stabilo> : due}
                      </p>
                    </TabRow>
                  );
                })}
              </TabList>
            )}
          </section>

          <section>
            <SectionTitle action={<Link href="/guru/kelas" className="text-sm font-medium text-biru hover:underline">Semua</Link>}>
              Kelas saya
            </SectionTitle>
            {courses.length === 0 ? (
              <p className="text-tinta-2">Belum ada kelas yang diampu. Hubungi Tata Usaha.</p>
            ) : (
              <TabList>
                {courses.map((c) => (
                  <TabRow key={c.id} color={c.subject.color} href={`/guru/kelas/${c.id}/materi`}>
                    <p className="font-medium">
                      {c.subject.nama} <span className="font-normal text-tinta-2">{c.class.nama}</span>
                    </p>
                  </TabRow>
                ))}
              </TabList>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
