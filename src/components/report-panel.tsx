import { DownloadSimple, FilePdf, WhatsappLogo } from "@phosphor-icons/react/dist/ssr";
import { createClient } from "@/lib/supabase/server";
import { getClassRoster } from "@/lib/data/queries";
import { Sheet, SectionTitle } from "@/components/ui/misc";
import { Field, Input, Select } from "@/components/ui/field";
import { Button, buttonClass } from "@/components/ui/button";
import { formatDate, weekRangeWib } from "@/lib/format";
import { formatWa, waLink } from "@/lib/phone";
import { SCHOOL_NAME, SECTIONS } from "@/lib/report/data";
import { cn } from "@/lib/cn";

// Ringkasan laporan untuk orang tua (US-23) dan tombol WhatsApp wali (US-24).
// Dipakai di halaman Admin (semua kelas) dan wali kelas (kelasnya saja).
// Unduhan lewat form GET biasa ke route handler; tidak ada yang dikirim otomatis (TR-12).
export async function ReportPanel({
  classId,
  className,
  downloadPath,
  withClassParam = false,
}: {
  classId: string;
  className: string;
  downloadPath: string;
  withClassParam?: boolean;
}) {
  const supabase = await createClient();
  const students = await getClassRoster(classId);
  const { data } = students.length
    ? await supabase.from("student_guardians").select("student_id, nama_wali, wa_wali").in("student_id", students.map((s) => s.id))
    : { data: [] };
  const guardian = new Map(((data ?? []) as { student_id: string; nama_wali: string | null; wa_wali: string | null }[]).map((g) => [g.student_id, g]));
  const week = weekRangeWib();
  const weekLabel = `${formatDate(week.start)} sampai ${formatDate(week.end)}`;
  const allSections = Object.keys(SECTIONS);

  const quickHref = (studentId: string) => {
    const sp = new URLSearchParams();
    if (withClassParam) sp.set("kelas", classId);
    sp.set("siswa", studentId);
    sp.set("periode", "minggu-ini");
    for (const s of allSections) sp.append("seksi", s);
    return `${downloadPath}?${sp.toString()}`;
  };

  if (!students.length) return <p className="text-tinta-2">Belum ada siswa di kelas {className}.</p>;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
      <Sheet className="h-fit p-5">
        <SectionTitle>Buat ringkasan laporan</SectionTitle>
        <form method="get" action={downloadPath} className="grid gap-4">
          {withClassParam ? <input type="hidden" name="kelas" value={classId} /> : null}
          <Field label="Cakupan" htmlFor="siswa" hint="Semua siswa menghasilkan ZIP berisi satu PDF per siswa.">
            <Select id="siswa" name="siswa" defaultValue="semua">
              <option value="semua">Semua siswa {className} (ZIP)</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.full_name}
                </option>
              ))}
            </Select>
          </Field>

          <fieldset className="grid gap-2">
            <legend className="mb-1 text-sm font-medium">Periode</legend>
            <label className="flex min-h-11 cursor-pointer items-center gap-3">
              <input type="radio" name="periode" value="minggu-ini" defaultChecked className="size-5 shrink-0 accent-(--biru)" />
              <span>
                Minggu ini <span className="text-sm text-tinta-2">({weekLabel})</span>
              </span>
            </label>
            <label className="flex min-h-11 cursor-pointer items-center gap-3">
              <input type="radio" name="periode" value="rentang" className="size-5 shrink-0 accent-(--biru)" />
              <span>Rentang tanggal</span>
            </label>
            <div className="grid grid-cols-2 gap-3 pl-8">
              <Field label="Dari" htmlFor="dari">
                <Input id="dari" name="dari" type="date" defaultValue={week.start} />
              </Field>
              <Field label="Sampai" htmlFor="sampai">
                <Input id="sampai" name="sampai" type="date" defaultValue={week.end} />
              </Field>
            </div>
          </fieldset>

          <fieldset className="grid gap-1">
            <legend className="mb-1 text-sm font-medium">Seksi yang dicetak</legend>
            {Object.entries(SECTIONS).map(([value, label]) => (
              <label key={value} className="flex min-h-11 cursor-pointer items-center gap-3">
                <input type="checkbox" name="seksi" value={value} defaultChecked className="size-5 shrink-0 accent-(--biru)" />
                <span>{label}</span>
              </label>
            ))}
          </fieldset>

          <Button type="submit">
            <DownloadSimple aria-hidden /> Unduh laporan
          </Button>
          <p className="text-sm text-tinta-2">Pembuatan laporan tercatat di log aktivitas.</p>
        </form>
      </Sheet>

      <section>
        <SectionTitle>Bagikan ke wali murid</SectionTitle>
        <p className="-mt-1 mb-3 max-w-[70ch] text-sm text-tinta-2">
          Unduh PDF minggu ini, lalu tekan WhatsApp untuk membuka percakapan dengan wali. Lampirkan PDF-nya secara manual; sistem tidak
          mengirim pesan atau berkas otomatis.
        </p>
        <Sheet className="divide-y divide-garis">
          {students.map((s) => {
            const g = guardian.get(s.id);
            const message = `Assalamu'alaikum ${g?.nama_wali ?? "Bapak/Ibu"}, berikut ringkasan perkembangan ${s.full_name} (kelas ${className}) periode ${weekLabel} dari ${SCHOOL_NAME}. PDF kami lampirkan.`;
            return (
              <div key={s.id} className="grid gap-2 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                <div className="min-w-0">
                  <p className="truncate font-medium">{s.full_name}</p>
                  <p className="text-sm text-tinta-2">
                    {g?.wa_wali
                      ? `${g.nama_wali ?? "Wali"} · ${formatWa(g.wa_wali)}`
                      : "Nomor WhatsApp wali belum ada. Minta Admin melengkapinya di data siswa."}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {/* Unduhan berkas, bukan navigasi halaman, jadi memakai <a> */}
                  <a href={quickHref(s.id)} className={buttonClass("kedua", "sm")} download>
                    <FilePdf aria-hidden /> PDF minggu ini
                  </a>
                  {g?.wa_wali ? (
                    <a href={waLink(g.wa_wali, message)} target="_blank" rel="noopener noreferrer" className={buttonClass("utama", "sm")}>
                      <WhatsappLogo aria-hidden /> WhatsApp
                    </a>
                  ) : (
                    <span aria-disabled="true" className={cn(buttonClass("utama", "sm"), "pointer-events-none opacity-40")}>
                      <WhatsappLogo aria-hidden /> WhatsApp
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </Sheet>
      </section>
    </div>
  );
}
