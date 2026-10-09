import type { Metadata } from "next";
import Link from "next/link";
import { CaretRight, WarningCircle } from "@phosphor-icons/react/dist/ssr";
import { requireRole } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { getActiveSemester } from "@/lib/data/queries";
import { PageHeader, SectionTitle, Sheet } from "@/components/ui/misc";
import { ButtonLink } from "@/components/ui/button";
import { firstName, formatDateTime } from "@/lib/format";
import { AUDIT_TABLE_LABEL, AUDIT_ACTION_LABEL } from "@/lib/audit-labels";

export const metadata: Metadata = { title: "Beranda Admin" };

export default async function AdminHome() {
  const viewer = await requireRole("admin");
  const supabase = await createClient();
  const semester = await getActiveSemester();

  const [profilesRes, classesRes, subjectsRes, linksRes, enrolledRes, logsRes] = await Promise.all([
    supabase.from("profiles").select("id, role").eq("is_active", true).is("deleted_at", null),
    semester
      ? supabase.from("classes").select("id").eq("semester_id", semester.id).is("deleted_at", null)
      : Promise.resolve({ data: [] as { id: string }[] }),
    supabase.from("subjects").select("id").is("deleted_at", null),
    supabase.from("parent_students").select("parent_id, student_id"),
    semester
      ? supabase.from("class_students").select("student_id, classes!inner(semester_id)").eq("classes.semester_id", semester.id)
      : Promise.resolve({ data: [] as { student_id: string }[] }),
    supabase.from("audit_logs").select("id, table_name, action, actor_id, created_at").order("created_at", { ascending: false }).limit(5),
  ]);

  const profiles = profilesRes.data ?? [];
  const count = (role: string) => profiles.filter((p) => p.role === role).length;
  const students = profiles.filter((p) => p.role === "siswa").map((p) => p.id);
  const parents = profiles.filter((p) => p.role === "ortu").map((p) => p.id);
  const enrolled = new Set((enrolledRes.data ?? []).map((r) => r.student_id));
  const linkedParents = new Set((linksRes.data ?? []).map((r) => r.parent_id));
  const withoutClass = students.filter((id) => !enrolled.has(id)).length;
  const parentsWithoutChild = parents.filter((id) => !linkedParents.has(id)).length;

  const actorIds = [...new Set((logsRes.data ?? []).map((l) => l.actor_id).filter(Boolean))] as string[];
  const { data: actors } = actorIds.length
    ? await supabase.from("people").select("id, full_name").in("id", actorIds)
    : { data: [] as { id: string; full_name: string }[] };
  const actorName = new Map((actors ?? []).map((a) => [a.id, a.full_name]));

  const summary = [
    { label: "Siswa aktif", value: count("siswa"), href: "/admin/pengguna?peran=siswa" },
    { label: "Guru", value: count("guru"), href: "/admin/pengguna?peran=guru" },
    { label: "Orang tua/wali", value: count("ortu"), href: "/admin/pengguna?peran=ortu" },
    { label: "Kelas semester ini", value: classesRes.data?.length ?? 0, href: "/admin/kelas" },
    { label: "Mata pelajaran", value: subjectsRes.data?.length ?? 0, href: "/admin/mapel" },
  ];

  const todos = [
    !semester && { text: "Belum ada semester aktif. Guru dan siswa belum bisa melihat kelas.", href: "/admin/semester", cta: "Atur semester" },
    withoutClass > 0 && { text: `${withoutClass} siswa belum masuk kelas di semester ini.`, href: "/admin/kelas", cta: "Atur kelas" },
    parentsWithoutChild > 0 && { text: `${parentsWithoutChild} akun orang tua belum tertaut dengan anak.`, href: "/admin/pengguna?peran=ortu", cta: "Lihat akun" },
  ].filter(Boolean) as { text: string; href: string; cta: string }[];

  return (
    <>
      <PageHeader
        title={`Assalamu'alaikum, ${firstName(viewer.fullName)}`}
        description={semester ? `Semester aktif: ${semester.periode} ${semester.tahun_ajaran}` : "Belum ada semester aktif."}
        actions={<ButtonLink href="/admin/pengguna/baru">Tambah pengguna</ButtonLink>}
      />

      {todos.length > 0 ? (
        <section className="mb-8">
          <SectionTitle>Perlu dibereskan</SectionTitle>
          <Sheet className="divide-y divide-garis">
            {todos.map((todo) => (
              <div key={todo.text} className="flex flex-wrap items-center gap-3 px-4 py-3.5">
                <WarningCircle aria-hidden className="size-5 shrink-0 text-merah" weight="bold" />
                <p className="min-w-0 flex-1">{todo.text}</p>
                <ButtonLink href={todo.href} variant="kedua" size="sm">
                  {todo.cta}
                </ButtonLink>
              </div>
            ))}
          </Sheet>
        </section>
      ) : null}

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <section>
          <SectionTitle>Data sekolah</SectionTitle>
          <Sheet className="divide-y divide-garis">
            {summary.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                className="flex min-h-12 items-center justify-between gap-3 px-4 py-3 hover:bg-lembar-2"
              >
                <span>{item.label}</span>
                <span className="flex items-center gap-2">
                  <span className="angka font-display text-lg font-bold">{item.value}</span>
                  <CaretRight aria-hidden className="size-4 text-tinta-2" />
                </span>
              </Link>
            ))}
          </Sheet>
        </section>

        <section>
          <SectionTitle action={<Link href="/admin/log" className="text-sm font-medium text-biru hover:underline">Lihat semua</Link>}>
            Perubahan terakhir
          </SectionTitle>
          {logsRes.data && logsRes.data.length > 0 ? (
            <Sheet className="divide-y divide-garis">
              {logsRes.data.map((log) => (
                <div key={log.id} className="grid gap-0.5 px-4 py-3">
                  <p>
                    <span className="font-medium">{log.actor_id ? (actorName.get(log.actor_id) ?? "Pengguna") : "Sistem"}</span>{" "}
                    {AUDIT_ACTION_LABEL[log.action] ?? log.action} {AUDIT_TABLE_LABEL[log.table_name] ?? log.table_name}
                  </p>
                  <p className="angka text-sm text-tinta-2">{formatDateTime(log.created_at)}</p>
                </div>
              ))}
            </Sheet>
          ) : (
            <p className="text-tinta-2">Belum ada perubahan tercatat.</p>
          )}
        </section>
      </div>
    </>
  );
}
