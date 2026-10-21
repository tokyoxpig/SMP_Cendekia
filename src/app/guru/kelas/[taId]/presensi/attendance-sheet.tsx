"use client";

import { useMemo, useState } from "react";
import { useFormAction } from "@/lib/use-form-action";
import type { ActionState } from "@/lib/action-state";
import { FormMessage } from "@/components/ui/form-message";
import { SubmitButton } from "@/components/ui/submit-button";
import { Input } from "@/components/ui/field";
import { ATTENDANCE_LABEL, type AttendanceStatus } from "@/lib/types";
import { cn } from "@/lib/cn";

const OPTIONS: { value: AttendanceStatus; short: string; on: string }[] = [
  { value: "hadir", short: "H", on: "border-sukses bg-sukses text-white dark:text-[#07122b]" },
  { value: "sakit", short: "S", on: "border-tinta-2 bg-tinta-2 text-lembar" },
  { value: "izin", short: "I", on: "border-tinta-2 bg-tinta-2 text-lembar" },
  { value: "alpa", short: "A", on: "border-merah bg-merah text-white dark:text-[#07122b]" },
];

type Student = { id: string; full_name: string };

// Satu daftar per pertemuan: guru mengisi semua siswa tanpa membuka halaman tiap siswa.
// date: presensi baru, dengan pilihan tanggal (paling lambat hari ini) dan status
// awal Hadir untuk semua siswa (US-10).
export function AttendanceSheet({
  students,
  initial,
  initialNotes,
  topic,
  action,
  date,
}: {
  students: Student[];
  initial: Record<string, AttendanceStatus>;
  initialNotes: Record<string, string>;
  topic: string;
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  date?: { defaultValue: string; max: string };
}) {
  const { state, pending, onSubmit } = useFormAction(action);
  const [statuses, setStatuses] = useState<Record<string, AttendanceStatus | undefined>>(initial);

  const counts = useMemo(() => {
    const c: Record<AttendanceStatus, number> = { hadir: 0, sakit: 0, izin: 0, alpa: 0 };
    for (const s of Object.values(statuses)) if (s) c[s]++;
    return c;
  }, [statuses]);
  const unset = students.filter((s) => !statuses[s.id]).length;

  return (
    <form onSubmit={onSubmit} className="grid gap-4">
      <FormMessage state={state} />
      <div className="grid gap-4 sm:grid-cols-[12rem_minmax(0,1fr)]">
        {date ? (
          <div className="grid gap-1.5">
            <label htmlFor="meeting_date" className="text-sm font-medium">
              Tanggal
            </label>
            <Input id="meeting_date" name="meeting_date" type="date" defaultValue={date.defaultValue} max={date.max} required />
          </div>
        ) : null}
        <div className={date ? "grid gap-1.5" : "grid gap-1.5 sm:col-span-2"}>
          <label htmlFor="topic" className="text-sm font-medium">
            Topik pertemuan
          </label>
          <Input id="topic" name="topic" defaultValue={topic} maxLength={160} placeholder="Opsional" />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <p className="angka flex-1 text-sm text-tinta-2">
          Hadir {counts.hadir} · Sakit {counts.sakit} · Izin {counts.izin} · Alpa {counts.alpa}
          {unset ? ` · ${unset} belum diisi` : ""}
        </p>
        <button
          type="button"
          onClick={() =>
            setStatuses((prev) => {
              const next = { ...prev };
              for (const s of students) if (!next[s.id]) next[s.id] = "hadir";
              return next;
            })
          }
          className="min-h-10 cursor-pointer rounded-kontrol border border-garis-kuat bg-lembar px-3 text-sm hover:bg-lembar-2"
        >
          Tandai sisanya hadir
        </button>
      </div>

      <ol className="divide-y divide-garis rounded-panel border border-garis bg-lembar">
        {students.map((student, index) => {
          const current = statuses[student.id];
          return (
            <li key={student.id} className="grid gap-2 px-3 py-2.5 sm:px-4">
              <fieldset className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <legend className="sr-only">Status {student.full_name}</legend>
                <span className="flex min-w-0 flex-1 basis-48 items-center gap-3">
                  <span className="angka w-6 text-right text-sm text-tinta-2">{index + 1}</span>
                  <span className="truncate">{student.full_name}</span>
                </span>
                <span className="flex gap-1.5">
                  {OPTIONS.map((opt) => (
                    <label
                      key={opt.value}
                      title={ATTENDANCE_LABEL[opt.value]}
                      className={cn(
                        "grid size-11 cursor-pointer place-items-center rounded-kontrol border text-sm font-semibold transition-colors duration-100",
                        current === opt.value ? opt.on : "border-garis-kuat bg-lembar text-tinta-2 hover:border-tinta-2",
                      )}
                    >
                      <input
                        type="radio"
                        name={`status_${student.id}`}
                        value={opt.value}
                        checked={current === opt.value}
                        onChange={() => setStatuses((prev) => ({ ...prev, [student.id]: opt.value }))}
                        className="sr-only"
                        aria-label={ATTENDANCE_LABEL[opt.value]}
                      />
                      <span aria-hidden>{opt.short}</span>
                    </label>
                  ))}
                </span>
              </fieldset>
              {current === "sakit" || current === "izin" ? (
                <Input
                  name={`note_${student.id}`}
                  defaultValue={initialNotes[student.id] ?? ""}
                  aria-label={`Keterangan ${student.full_name}`}
                  placeholder="Keterangan (opsional)"
                  maxLength={120}
                  className="min-h-10 text-sm sm:ml-9 sm:w-auto"
                />
              ) : null}
            </li>
          );
        })}
      </ol>

      <p className="text-sm text-tinta-2">H = Hadir, S = Sakit, I = Izin, A = Alpa.</p>

      {/* Tombol simpan selalu terlihat di bawah layar saat menggulir daftar panjang di HP */}
      <div className="sticky bottom-[max(0.5rem,env(safe-area-inset-bottom))] z-10 -mx-1 rounded-panel bg-kertas/95 p-1 backdrop-blur-sm lg:bottom-4">
        <SubmitButton pending={pending} className="w-full sm:w-auto">Simpan presensi</SubmitButton>
      </div>
    </form>
  );
}
