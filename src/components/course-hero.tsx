import Link from "next/link";
import { subjectStyle } from "@/components/subject";
import { SampulMotif, polaWarna } from "@/components/sampul";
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

// Kepala halaman mapel: blok warna mapel (digelapkan agar teks putih terbaca) dengan pola
// geometris yang sama seperti sampul kartunya, breadcrumb, nama mapel besar, dan guru pengampu.
export function CourseHero({ course, chips = [], crumbs }: { course: Course; chips?: string[]; crumbs?: { href?: string; label: string }[] }) {
  return (
    <header
      className="relative isolate -mx-4 -mt-5 grid gap-3 overflow-hidden px-4 pb-6 pt-5 text-white sm:-mx-6 sm:px-6 lg:mx-0 lg:mt-0 lg:rounded-panel lg:px-8 lg:pb-7 lg:pt-6"
      style={{ ...subjectStyle(course.subject.color), background: "color-mix(in oklab, var(--warna-mapel) 82%, black)" }}
    >
      <SampulMotif kunci={course.id} pola={polaWarna(course.subject.color, course.subject.kode)} lebar={1400} tinggi={240} kuat={0.8} className="absolute inset-0 -z-10 size-full" />
      {/* Bayangan lembut di sisi teks agar judul tetap terbaca di atas pola */}
      <span aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgb(0_0_0/0.28),rgb(0_0_0/0.08)_55%,transparent)]" />
      {crumbs?.length ? (
        <nav aria-label="Lokasi halaman">
          <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[0.875rem]">
            {crumbs.map((c, i) => (
              <li key={`${c.label}-${i}`} className="flex min-w-0 items-center gap-1.5">
                {c.href ? (
                  <Link href={c.href} className="inline-flex min-h-11 items-center font-semibold text-white/90 underline-offset-4 hover:text-white hover:underline md:min-h-0">
                    {c.label}
                  </Link>
                ) : (
                  <span aria-current="page" className="truncate text-white/80">
                    {c.label}
                  </span>
                )}
                {i < crumbs.length - 1 ? (
                  <span aria-hidden className="text-white/60">
                    /
                  </span>
                ) : null}
              </li>
            ))}
          </ol>
        </nav>
      ) : chips.length ? (
        <p className="text-[0.875rem] text-white/85">{chips.join(" · ")}</p>
      ) : null}
      <h1 className="text-[2rem] font-black leading-[1.05] tracking-[-0.025em] sm:text-[2.5rem]">{course.subject.nama}</h1>
      {course.teacherName ? (
        <p className="flex items-center gap-2.5 text-[0.9375rem] font-semibold">
          <span aria-hidden className="grid size-8 place-items-center rounded-full bg-white text-[0.75rem] font-black text-tinta">
            {initials(course.teacherName)}
          </span>
          {course.teacherName}
        </p>
      ) : null}
    </header>
  );
}

type Person = { id: string; full_name: string; last_seen_at: string | null };

function PeopleGroup({ title, people, now }: { title: string; people: Person[]; now: Date }) {
  return (
    <section>
      <h2 className="mb-2 text-[1.0625rem] font-extrabold text-tinta">
        {title} <span className="angka font-normal text-tinta-2">({people.length})</span>
      </h2>
      {people.length ? (
        // Daftar (bukan tabel) agar menyempit dengan rapi di HP (T-08)
        <ol className="divide-y divide-garis overflow-hidden rounded-panel bg-lembar">
          {people.map((p, i) => (
            <li key={p.id} className="grid grid-cols-[2rem_minmax(0,1fr)] items-center gap-x-3 gap-y-0.5 px-4 py-3 sm:grid-cols-[2.5rem_minmax(0,1fr)_auto]">
              <span className="angka text-sm text-tinta-2">{i + 1}</span>
              <span className="flex min-w-0 items-center gap-3">
                <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-biru-muda text-xs font-bold text-biru">
                  {initials(p.full_name)}
                </span>
                <span className="truncate font-medium">{p.full_name}</span>
              </span>
              <span className="angka col-start-2 text-sm text-tinta-2 sm:col-start-3 sm:whitespace-nowrap sm:text-right">
                <span className="sm:sr-only">Akses terakhir: </span>
                {p.last_seen_at ? (
                  <time dateTime={p.last_seen_at} title={formatDateTime(p.last_seen_at)}>
                    {formatRelative(p.last_seen_at, now)}
                  </time>
                ) : (
                  "Belum pernah"
                )}
              </span>
            </li>
          ))}
        </ol>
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
