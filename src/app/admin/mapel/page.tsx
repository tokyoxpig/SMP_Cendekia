import type { Metadata } from "next";
import { BookBookmark } from "@phosphor-icons/react/dist/ssr";
import { db, requireRole } from "@/lib/auth/dal";
import { EmptyState, PageHeader, SectionTitle, Sheet } from "@/components/ui/misc";
import { ActionForm } from "@/components/ui/action-form";
import { Field, Input, Select } from "@/components/ui/field";
import { SubjectSwatch, subjectStyle } from "@/components/subject";
import { deleteSubject, saveSubject } from "@/app/admin/actions";
import { SUBJECT_COLORS, SUBJECT_COLOR_LABEL, type Subject } from "@/lib/types";

export const metadata: Metadata = { title: "Mata pelajaran" };

function SubjectFields({ subject }: { subject?: Subject }) {
  const prefix = subject?.id ?? "baru";
  return (
    <>
      <div className="grid grid-cols-[110px_minmax(0,1fr)] gap-4">
        <Field label="Kode" htmlFor={`kode-${prefix}`}>
          <Input id={`kode-${prefix}`} name="kode" defaultValue={subject?.kode} required maxLength={12} autoCapitalize="characters" />
        </Field>
        <Field label="Nama mata pelajaran" htmlFor={`nama-${prefix}`}>
          <Input id={`nama-${prefix}`} name="nama" defaultValue={subject?.nama} required maxLength={80} />
        </Field>
      </div>
      <Field label="Warna penanda" htmlFor={`color-${prefix}`} hint="Muncul sebagai strip di tepi daftar, membantu siswa mengenali mapel.">
        <Select id={`color-${prefix}`} name="color" defaultValue={subject?.color ?? "daun"}>
          {SUBJECT_COLORS.map((c) => (
            <option key={c} value={c}>
              {SUBJECT_COLOR_LABEL[c]}
            </option>
          ))}
        </Select>
      </Field>
    </>
  );
}

export default async function SubjectsPage() {
  await requireRole("admin");
  const subjects = (await db((tx) =>
    tx.subjects.findMany({ where: { deleted_at: null }, select: { id: true, kode: true, nama: true, color: true }, orderBy: { nama: "asc" } }),
  )) as Subject[];

  return (
    <>
      <PageHeader title="Mata pelajaran" description="Daftar mapel yang dipakai di semua kelas." />
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <section>
          {subjects.length === 0 ? (
            <EmptyState icon={<BookBookmark />} title="Belum ada mata pelajaran">
              Tambahkan mata pelajaran seperti IPA, Matematika, atau Bahasa Arab lewat formulir di samping.
            </EmptyState>
          ) : (
            <Sheet className="divide-y divide-garis overflow-hidden">
              {subjects.map((s) => (
                <details key={s.id} className="group">
                  <summary
                    className="flex min-h-12 cursor-pointer list-none items-center gap-3 py-3 pl-5 pr-4 hover:bg-lembar-2 [&::-webkit-details-marker]:hidden"
                    style={subjectStyle(s.color)}
                  >
                    <span aria-hidden className="size-2.5 shrink-0 rounded-full bg-(--warna-mapel)" />
                    <span className="flex-1 font-semibold text-tinta">{s.nama}</span>
                    <span className="w-20 text-[0.8125rem] font-semibold tracking-[0.02em] text-tinta-2">{s.kode}</span>
                    <span className="text-sm text-biru group-open:hidden">Ubah</span>
                    <span className="hidden text-sm text-tinta-2 group-open:inline">Tutup</span>
                  </summary>
                  <div className="border-t border-garis bg-kertas px-5 py-4">
                    <ActionForm toast action={saveSubject.bind(null, s.id)} submitLabel="Simpan" submitVariant="kedua">
                      <SubjectFields subject={s} />
                    </ActionForm>
                    <div className="mt-4">
                      <ActionForm toast
                        action={deleteSubject.bind(null, s.id)}
                        submitLabel="Hapus mapel"
                        submitVariant="polos"
                        submitSize="sm"
                        confirmText={`Hapus mapel ${s.nama}? Kelas yang sudah memakainya tetap menyimpan riwayatnya.`}
                      />
                    </div>
                  </div>
                </details>
              ))}
            </Sheet>
          )}
        </section>

        <Sheet className="h-fit p-5">
          <SectionTitle>Tambah mapel</SectionTitle>
          <ActionForm toast action={saveSubject.bind(null, null)} submitLabel="Tambah mapel" resetOnSuccess>
            <SubjectFields />
          </ActionForm>
          <div className="mt-5 flex flex-wrap gap-x-4 gap-y-2 border-t border-garis pt-4 text-sm text-tinta-2">
            {SUBJECT_COLORS.map((c) => (
              <span key={c} className="inline-flex items-center gap-1.5">
                <SubjectSwatch color={c} /> {SUBJECT_COLOR_LABEL[c]}
              </span>
            ))}
          </div>
        </Sheet>
      </div>
    </>
  );
}
