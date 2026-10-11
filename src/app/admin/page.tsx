import type { Metadata } from "next";
import Link from "next/link";
import { WarningCircle } from "@phosphor-icons/react/dist/ssr";
import { requireRole } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { getActiveSemester } from "@/lib/data/queries";
import { PageHeader } from "@/components/ui/misc";
import { Block } from "@/components/emas/block";
import { StatCard } from "@/components/emas/stat-card";
import { CompositionDonut, LevelBars, StudentsPerYear } from "@/components/charts/admin-charts";

export const metadata: Metadata = { title: "Beranda Admin" };

type Enrollment = { student_id: string; class: { tingkat: number; semester: { tahun_ajaran: string; is_active: boolean } } };

// Dashboard admin: angka utama, perkembangan siswa per tahun, komposisi pengguna, siswa per jenjang
export default async function AdminHome() {
  await requireRole("admin");
  const supabase = await createClient();
  const semester = await getActiveSemester();

  const [profilesRes, classesRes, subjectsRes, enrollRes] = await Promise.all([
    supabase.from("profiles").select("id, role").eq("is_active", true).is("deleted_at", null),
    semester
      ? supabase.from("classes").select("id").eq("semester_id", semester.id).is("deleted_at", null)
      : Promise.resolve({ data: [] as { id: string }[] }),
    supabase.from("subjects").select("id").is("deleted_at", null),
    supabase
      .from("class_students")
      .select("student_id, class:classes!inner(tingkat, deleted_at, semester:semesters!inner(tahun_ajaran, is_active))")
      .is("class.deleted_at", null),
  ]);

  const profiles = profilesRes.data ?? [];
  const count = (role: string) => profiles.filter((p) => p.role === role).length;
  const enrollments = (enrollRes.data ?? []) as unknown as Enrollment[];

  // Siswa unik per tahun ajaran (gabungan semester Ganjil & Genap)
  const perYear = new Map<string, Set<string>>();
  for (const e of enrollments) {
    const year = e.class.semester.tahun_ajaran;
    if (!perYear.has(year)) perYear.set(year, new Set());
    perYear.get(year)!.add(e.student_id);
  }
  const yearPoints = [...perYear.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([label, set]) => ({ label, value: set.size }));

  // Siswa per jenjang pada semester aktif
  const active = enrollments.filter((e) => e.class.semester.is_active);
  const level = (t: number) => new Set(active.filter((e) => e.class.tingkat === t).map((e) => e.student_id)).size;
  const levelBars = [
    { label: "Kelas VII", value: level(7) },
    { label: "Kelas VIII", value: level(8) },
    { label: "Kelas IX", value: level(9) },
  ];

  const enrolled = new Set(active.map((e) => e.student_id));
  const withoutClass = profiles.filter((p) => p.role === "siswa" && !enrolled.has(p.id)).length;
  const todos = [
    !semester && { text: "Belum ada semester aktif. Guru dan siswa belum bisa melihat kelas.", href: "/admin/semester", cta: "Atur semester" },
    withoutClass > 0 && { text: `${withoutClass} siswa belum masuk kelas di semester ini.`, href: "/admin/kelas", cta: "Atur kelas" },
  ].filter(Boolean) as { text: string; href: string; cta: string }[];

  return (
    <>
      <PageHeader
        title="Beranda"
        description={semester ? `Semester aktif: ${semester.periode} ${semester.tahun_ajaran}` : "Belum ada semester aktif."}
      />

      <div className="grid gap-5">
        {todos.map((todo) => (
          <div key={todo.text} className="flex flex-wrap items-center gap-3 rounded-md border border-(--emas-kuning-tekan)/40 bg-(--emas-kuning-muda) px-4 py-3">
            <WarningCircle aria-hidden className="size-5 shrink-0 text-merah" weight="bold" />
            <p className="min-w-0 flex-1">{todo.text}</p>
            <Link href={todo.href} className="text-sm font-semibold text-(--emas-tautan) hover:underline">
              {todo.cta}
            </Link>
          </div>
        ))}

        {/* Empat kartu sama lebar, totalnya selebar grafik di bawah */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard label="Siswa aktif" value={String(count("siswa"))} href="/admin/pengguna?peran=siswa" />
          <StatCard label="Guru" value={String(count("guru"))} href="/admin/pengguna?peran=guru" />
          <StatCard label="Kelas semester ini" value={String(classesRes.data?.length ?? 0)} href="/admin/kelas" />
          <StatCard label="Mata pelajaran" value={String(subjectsRes.data?.length ?? 0)} href="/admin/mapel" />
        </div>

        <Block title="Perkembangan jumlah siswa" description="Jumlah siswa yang terdaftar di kelas pada tiap tahun ajaran.">
          <StudentsPerYear points={yearPoints} />
        </Block>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <Block fill title="Komposisi pengguna" description="Akun aktif menurut peran.">
            <CompositionDonut
              centerLabel="pengguna"
              parts={[
                { key: "siswa", label: "Siswa", count: count("siswa"), color: "var(--grafik-tugas, #1f4fa8)" },
                { key: "guru", label: "Guru", count: count("guru"), color: "var(--grafik-kuis, #b8901a)" },
                { key: "admin", label: "Admin", count: count("admin"), color: "var(--mapel-daun, #2f8f5b)" },
              ]}
            />
          </Block>
          <Block title="Siswa per jenjang" description={semester ? `Semester ${semester.periode} ${semester.tahun_ajaran}.` : "Belum ada semester aktif."}>
            <LevelBars bars={levelBars} />
          </Block>
        </div>
      </div>
    </>
  );
}
