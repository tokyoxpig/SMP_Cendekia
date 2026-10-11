import Link from "next/link";
import { Motif, pickPattern } from "@/components/course-card";
import { subjectStyle } from "@/components/subject";
import type { Course } from "@/lib/types";
import { formatDateTime, formatRelative } from "@/lib/format";

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

// Sampul halaman mapel: motif warna mapel, breadcrumb berupa pil (atau chip), nama mapel, guru.
export function CourseHero({ course, chips = [], crumbs }: { course: Course; chips?: string[]; crumbs?: { href?: string; label: string }[] }) {
  return (
    <header
      className="relative isolate overflow-hidden rounded-panel bg-(--warna-mapel) text-white"
      style={subjectStyle(course.subject.color)}
    >
      <Motif id={`sampul-${course.id}`} kind={pickPattern(course.subject.kode)} />
      {/* Gelap di bawah agar teks putih selalu terbaca di warna mapel apa pun */}
      <div aria-hidden className="absolute inset-0 bg-linear-to-t from-black/75 via-black/35 to-black/0" />
      <div className="relative grid gap-3 px-5 pb-5 pt-20 sm:px-7 sm:pb-6 sm:pt-28">
        {crumbs?.length ? (
          <nav aria-label="Lokasi halaman">
            <ol className="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
              {crumbs.map((c, i) => (
                <li key={`${c.label}-${i}`} className="flex items-center gap-1.5">
                  {c.href ? (
                    <Link href={c.href} className="rounded-full bg-white/90 px-2.5 py-0.5 text-tinta transition-colors duration-150 hover:bg-white hover:underline">
                      {c.label}
                    </Link>
                  ) : (
                    <span aria-current="page" className="rounded-full bg-white/90 px-2.5 py-0.5 text-tinta">
                      {c.label}
                    </span>
                  )}
                  {i < crumbs.length - 1 ? (
                    <span aria-hidden className="text-white/80">
                      /
                    </span>
                  ) : null}
                </li>
              ))}
            </ol>
          </nav>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {chips.map((c) => (
              <span key={c} className="rounded-full bg-white/90 px-2.5 py-0.5 text-xs font-semibold text-tinta">
                {c}
              </span>
            ))}
          </div>
        )}
        <h1 className="font-display text-2xl font-extrabold uppercase leading-tight tracking-wide sm:text-3xl">{course.subject.nama}</h1>
        {course.teacherName ? (
          <p className="flex items-center gap-2 text-sm font-medium">
            <span aria-hidden className="grid size-7 place-items-center rounded-full bg-white text-[0.6875rem] font-bold text-tinta">
              {initials(course.teacherName)}
            </span>
            {course.teacherName}
          </p>
        ) : null}
      </div>
    </header>
  );
}

type Person = { id: string; full_name: string; last_seen_at: string | null };

function PeopleGroup({ title, people, now }: { title: string; people: Person[]; now: Date }) {
  return (
    <section>
      <h2 className="mb-2 font-display text-base font-bold text-tinta">
        {title} <span className="angka font-normal text-tinta-2">({people.length})</span>
      </h2>
      {people.length ? (
        <div className="overflow-hidden rounded-panel border border-garis bg-lembar">
          <table className="w-full text-left">
            <thead className="bg-lembar-2 text-[0.8125rem] text-tinta-2">
              <tr>
                <th scope="col" className="w-12 py-2.5 pl-4 font-medium">No</th>
                <th scope="col" className="py-2.5 font-medium">Nama</th>
                <th scope="col" className="py-2.5 pr-4 text-right font-medium">Akses terakhir</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-garis">
              {people.map((p, i) => (
                <tr key={p.id}>
                  <td className="angka py-3 pl-4 text-sm text-tinta-2">{i + 1}</td>
                  <td className="py-3">
                    <span className="flex min-w-0 items-center gap-3">
                      <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-biru-muda text-xs font-bold text-biru">
                        {initials(p.full_name)}
                      </span>
                      <span className="truncate font-medium">{p.full_name}</span>
                    </span>
                  </td>
                  <td className="angka whitespace-nowrap py-3 pr-4 text-right text-sm text-tinta-2">
                    {p.last_seen_at ? (
                      <time dateTime={p.last_seen_at} title={formatDateTime(p.last_seen_at)}>
                        {formatRelative(p.last_seen_at, now)}
                      </time>
                    ) : (
                      "Belum pernah"
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-sm text-tinta-2">Belum ada.</p>
      )}
    </section>
  );
}

export function ParticipantList({ teachers, students }: { teachers: Person[]; students: Person[] }) {
  const now = new Date();
  return (
    <div className="grid gap-6">
      <PeopleGroup title="Guru pengampu" people={teachers} now={now} />
      <PeopleGroup title="Siswa" people={students} now={now} />
    </div>
  );
}
