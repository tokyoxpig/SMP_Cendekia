import type { Metadata } from "next";
import { CalendarBlank, Student } from "@phosphor-icons/react/dist/ssr";
import { requireRole } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { getActiveSemester, getClassRoster } from "@/lib/data/queries";
import { BackLink, EmptyState, PageHeader, SectionTitle, Sheet } from "@/components/ui/misc";
import { ActionForm } from "@/components/ui/action-form";
import { Field, Select } from "@/components/ui/field";
import { Button, ButtonLink } from "@/components/ui/button";
import { StatusChip } from "@/components/ui/status-chip";
import { copySemesterSetup, promoteClass } from "@/app/admin/actions";

export const metadata: Metadata = { title: "Salin semester dan kenaikan kelas" };

type Semester = { id: string; tahun_ajaran: string; periode: string; is_active: boolean };
type ClassRow = { id: string; nama: string; tingkat: number };

const label = (s: Pick<Semester, "periode" | "tahun_ajaran">) => `${s.periode} ${s.tahun_ajaran}`;

// US-18: menyiapkan semester aktif dari semester sebelumnya.
// Data semester lama tidak diubah (R-12), hanya disalin atau dipakai sebagai asal.
export default async function PromotionPage({ searchParams }: PageProps<"/admin/semester/kenaikan">) {
  await requireRole("admin");
  const sp = await searchParams;
  const active = await getActiveSemester();
  const back = <BackLink href="/admin/semester">Semester</BackLink>;

  if (!active) {
    return (
      <>
        <PageHeader back={back} title="Salin semester dan kenaikan kelas" />
        <EmptyState icon={<CalendarBlank />} title="Belum ada semester aktif" action={<ButtonLink href="/admin/semester">Atur semester</ButtonLink>}>
          Buat dan aktifkan semester tujuan terlebih dahulu, lalu kembali ke halaman ini.
        </EmptyState>
      </>
    );
  }

  const supabase = await createClient();
  const { data: semData } = await supabase
    .from("semesters")
    .select("id, tahun_ajaran, periode, is_active")
    .order("tahun_ajaran", { ascending: false })
    .order("periode", { ascending: false });
  const sources = ((semData ?? []) as Semester[]).filter((s) => !s.is_active);
  const source = sources.find((s) => s.id === sp.dari) ?? sources[0];

  if (!source) {
    return (
      <>
        <PageHeader back={back} title="Salin semester dan kenaikan kelas" />
        <EmptyState icon={<CalendarBlank />} title="Belum ada semester sebelumnya">
          Halaman ini dipakai saat berganti semester. Saat ini hanya ada semester aktif.
        </EmptyState>
      </>
    );
  }

  const sameYear = source.tahun_ajaran === active.tahun_ajaran;
  const [{ data: sourceClasses }, { data: targetClasses }] = await Promise.all([
    supabase.from("classes").select("id, nama, tingkat").eq("semester_id", source.id).is("deleted_at", null).order("nama"),
    supabase.from("classes").select("id, nama, tingkat").eq("semester_id", active.id).is("deleted_at", null).order("nama"),
  ]);
  const fromClasses = (sourceClasses ?? []) as ClassRow[];
  const toClasses = (targetClasses ?? []) as ClassRow[];
  const rosters = await Promise.all(fromClasses.map((c) => getClassRoster(c.id)));

  // Siswa yang sudah punya kelas di semester aktif akan dilewati
  const studentIds = rosters.flat().map((s) => s.id);
  const placed = new Map<string, string>();
  if (studentIds.length) {
    const { data } = await supabase
      .from("class_students")
      .select("student_id, classes!inner(nama, semester_id)")
      .eq("classes.semester_id", active.id)
      .in("student_id", studentIds);
    for (const r of (data ?? []) as unknown as { student_id: string; classes: { nama: string } }[]) placed.set(r.student_id, r.classes.nama);
  }

  const sourcePicker = (
    <form className="flex flex-wrap items-end gap-3">
      <Field label="Semester asal" htmlFor="dari">
        <Select id="dari" name="dari" defaultValue={source.id} className="w-56">
          {sources.map((s) => (
            <option key={s.id} value={s.id}>
              {label(s)}
            </option>
          ))}
        </Select>
      </Field>
      <Button type="submit" variant="kedua">
        Tampilkan
      </Button>
    </form>
  );

  return (
    <>
      <PageHeader
        back={back}
        title="Salin semester dan kenaikan kelas"
        description={`Semester tujuan adalah semester aktif: ${label(active)}. Data semester lama tetap tersimpan dan tidak berubah.`}
      />

      <div className="mb-6">{sourcePicker}</div>

      <div className="grid gap-8">
        <Sheet className="p-5">
          <SectionTitle>1. Salin kelas dan guru pengampu</SectionTitle>
          <p className="mb-4 max-w-[70ch] text-sm text-tinta-2">
            Kelas dari {label(source)} yang belum ada di semester aktif dibuat ulang dengan nama, tingkat, dan wali kelas yang sama.
            Guru pengampu tiap mata pelajaran ikut disalin dan masih bisa diubah di menu Pengampu. Yang sudah ada tidak ditimpa.
          </p>
          <ActionForm
            action={copySemesterSetup}
            submitLabel={`Salin dari ${label(source)}`}
            confirmText={`Salin kelas dan pengampu dari ${label(source)} ke ${label(active)}?`}
          >
            <input type="hidden" name="from_semester" value={source.id} />
            <label className="flex min-h-11 cursor-pointer items-start gap-3 text-[0.9375rem]">
              <input type="checkbox" name="with_students" value="1" defaultChecked={sameYear} className="mt-1 size-5 shrink-0 accent-(--biru)" />
              <span>
                Ikut salin anggota kelas
                <span className="block text-sm text-tinta-2">
                  Untuk Ganjil ke Genap di tahun ajaran yang sama. Untuk tahun ajaran baru, biarkan kosong dan pakai kenaikan kelas di bawah.
                </span>
              </span>
            </label>
          </ActionForm>
        </Sheet>

        <section>
          <SectionTitle>2. Kenaikan kelas</SectionTitle>
          <p className="mb-4 max-w-[70ch] text-sm text-tinta-2">
            {sameYear
              ? `${label(source)} masih satu tahun ajaran dengan semester aktif. Kenaikan kelas biasanya dijalankan saat pindah ke tahun ajaran baru.`
              : "Pilih kelas tujuan untuk tiap kelas asal. Centang siswa yang tidak naik lalu pilih kelas tempat mereka tinggal. Untuk kelas IX, pilih Lulus."}{" "}
            Siswa yang sudah punya kelas di semester aktif dilewati.
          </p>

          {fromClasses.length === 0 ? (
            <EmptyState icon={<Student />} title="Tidak ada kelas di semester asal">
              Pilih semester asal lain.
            </EmptyState>
          ) : toClasses.length === 0 ? (
            <EmptyState icon={<Student />} title="Semester aktif belum punya kelas" action={<ButtonLink href="/admin/kelas">Buat kelas</ButtonLink>}>
              Buat kelas tujuan dulu, atau salin kelas lewat langkah 1.
            </EmptyState>
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {fromClasses.map((c, i) => {
                const roster = rosters[i];
                const next = toClasses.filter((t) => t.tingkat === c.tingkat + 1);
                const same = toClasses.filter((t) => t.tingkat === c.tingkat);
                const others = toClasses.filter((t) => t.tingkat !== c.tingkat + 1);
                const pending = roster.filter((s) => !placed.has(s.id)).length;
                return (
                  <Sheet key={c.id} className="p-5">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-display text-lg font-bold">{c.nama}</h3>
                      <span className="text-sm text-tinta-2">
                        {roster.length} siswa{roster.length !== pending ? ` · ${roster.length - pending} sudah punya kelas` : ""}
                      </span>
                    </div>
                    {roster.length === 0 ? (
                      <p className="text-sm text-tinta-2">Tidak ada siswa aktif di kelas ini.</p>
                    ) : (
                      <ActionForm
                        action={promoteClass.bind(null, c.id)}
                        submitLabel="Jalankan kenaikan"
                        submitVariant="kedua"
                        confirmText={`Jalankan kenaikan kelas untuk ${c.nama}?`}
                      >
                        <div className="grid gap-4 sm:grid-cols-2">
                          <Field label="Kelas tujuan" htmlFor={`to-${c.id}`}>
                            <Select id={`to-${c.id}`} name="to_class" defaultValue={c.tingkat === 9 ? "lulus" : (next[0]?.id ?? "")}>
                              <option value="">Pilih kelas</option>
                              {c.tingkat === 9 ? <option value="lulus">Lulus (tidak dipindahkan)</option> : null}
                              {[...next, ...others].map((t) => (
                                <option key={t.id} value={t.id}>
                                  {t.nama}
                                </option>
                              ))}
                            </Select>
                          </Field>
                          <Field label="Kelas untuk yang tidak naik" htmlFor={`stay-${c.id}`}>
                            <Select id={`stay-${c.id}`} name="stay_class" defaultValue={same[0]?.id ?? ""}>
                              <option value="">Pilih kelas</option>
                              {toClasses.map((t) => (
                                <option key={t.id} value={t.id}>
                                  {t.nama}
                                </option>
                              ))}
                            </Select>
                          </Field>
                        </div>
                        <fieldset className="grid gap-1">
                          <legend className="mb-1 text-sm font-medium">Tandai siswa yang tidak naik</legend>
                          <ul className="grid max-h-72 gap-0.5 overflow-y-auto pr-1">
                            {roster.map((s) => (
                              <li key={s.id} className="flex items-center justify-between gap-3">
                                <label className="flex min-h-11 min-w-0 cursor-pointer items-center gap-3">
                                  <input
                                    type="checkbox"
                                    name="stay"
                                    value={s.id}
                                    disabled={placed.has(s.id)}
                                    className="size-5 shrink-0 accent-(--biru)"
                                  />
                                  <span className="truncate">{s.full_name}</span>
                                </label>
                                {placed.has(s.id) ? <StatusChip tone="sukses">Di {placed.get(s.id)}</StatusChip> : null}
                              </li>
                            ))}
                          </ul>
                        </fieldset>
                      </ActionForm>
                    )}
                  </Sheet>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </>
  );
}
