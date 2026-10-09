import type { Metadata } from "next";
import Link from "next/link";
import { LinkSimple, Paperclip } from "@phosphor-icons/react/dist/ssr";
import { requireRole } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { getCourse } from "@/lib/data/queries";
import { getStudentQuizzes, getStudentTasks } from "@/lib/data/student";
import { BackLink, Sheet } from "@/components/ui/misc";
import { TabList } from "@/components/subject";
import { subjectStyle } from "@/components/subject";
import { QuizRow, TaskRow } from "@/components/student/rows";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/cn";
import type { Material } from "@/lib/types";

export const metadata: Metadata = { title: "Mapel" };

const SECTIONS = [
  { key: "materi", label: "Materi" },
  { key: "tugas", label: "Tugas" },
  { key: "kuis", label: "Kuis" },
] as const;

export default async function StudentCoursePage({ params, searchParams }: PageProps<"/siswa/mapel/[taId]">) {
  const viewer = await requireRole("siswa");
  const { taId } = await params;
  const sp = await searchParams;
  const section = SECTIONS.find((s) => s.key === sp.bagian)?.key ?? "materi";
  const course = await getCourse(taId);
  const now = new Date();

  return (
    <>
      <header className="mb-4 grid gap-3">
        <BackLink href="/siswa/mapel">Mata pelajaran</BackLink>
        <div className="tab-mapel pl-4" style={subjectStyle(course.subject.color)}>
          <h1 className="font-display text-2xl font-extrabold sm:text-[1.75rem]">{course.subject.nama}</h1>
          <p className="text-tinta-2">{course.teacherName ?? "Guru"}</p>
        </div>
      </header>

      <nav aria-label="Bagian mapel" className="mb-6 flex gap-1 border-b border-garis">
        {SECTIONS.map((s) => (
          <Link
            key={s.key}
            href={s.key === "materi" ? `/siswa/mapel/${taId}` : `/siswa/mapel/${taId}?bagian=${s.key}`}
            aria-current={section === s.key ? "page" : undefined}
            className={cn(
              "-mb-px inline-flex min-h-11 items-center border-b-2 px-3.5",
              section === s.key ? "border-biru font-semibold text-biru" : "border-transparent text-tinta-2 hover:text-tinta",
            )}
          >
            {s.label}
          </Link>
        ))}
      </nav>

      {section === "materi" ? <Materials taId={taId} /> : null}
      {section === "tugas" ? <Tasks studentId={viewer.id} taId={taId} now={now} /> : null}
      {section === "kuis" ? <Quizzes studentId={viewer.id} taId={taId} /> : null}
    </>
  );
}

async function Materials({ taId }: { taId: string }) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("materials")
    .select("id, title, body, file_path, link_url, created_at")
    .eq("ta_id", taId)
    .order("created_at", { ascending: false });
  const materials = (data ?? []) as Material[];
  if (!materials.length) return <p className="text-tinta-2">Guru belum membagikan materi.</p>;
  return (
    <Sheet className="divide-y divide-garis overflow-hidden">
      {materials.map((m) => (
        <Link key={m.id} href={`/siswa/materi/${m.id}`} className="grid gap-0.5 px-4 py-3.5 hover:bg-lembar-2">
          <span className="font-medium">{m.title}</span>
          <span className="angka flex flex-wrap items-center gap-3 text-sm text-tinta-2">
            {formatDate(m.created_at)}
            {m.file_path ? (
              <span className="inline-flex items-center gap-1">
                <Paperclip aria-hidden className="size-3.5" /> Berkas
              </span>
            ) : null}
            {m.link_url ? (
              <span className="inline-flex items-center gap-1">
                <LinkSimple aria-hidden className="size-3.5" /> Tautan
              </span>
            ) : null}
          </span>
          {m.body ? <span className="line-clamp-2 text-sm text-tinta-2">{m.body}</span> : null}
        </Link>
      ))}
    </Sheet>
  );
}

async function Tasks({ studentId, taId, now }: { studentId: string; taId: string; now: Date }) {
  const tasks = (await getStudentTasks(studentId)).filter((t) => t.ta_id === taId).reverse();
  if (!tasks.length) return <p className="text-tinta-2">Belum ada tugas di mapel ini.</p>;
  return (
    <TabList>
      {tasks.map((t) => (
        <TaskRow key={t.id} task={t} now={now} href={`/siswa/tugas/${t.id}`} showCourse={false} />
      ))}
    </TabList>
  );
}

async function Quizzes({ studentId, taId }: { studentId: string; taId: string }) {
  const quizzes = (await getStudentQuizzes(studentId)).filter((q) => q.ta_id === taId);
  if (!quizzes.length) return <p className="text-tinta-2">Belum ada kuis di mapel ini.</p>;
  return (
    <TabList>
      {quizzes.map((q) => (
        <QuizRow key={q.id} quiz={q} href={`/siswa/kuis/${q.id}`} showCourse={false} />
      ))}
    </TabList>
  );
}
