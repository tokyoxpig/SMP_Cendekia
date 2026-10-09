import type { AttendanceStatus } from "@/lib/types";

// Ringkasan kehadiran: angka per status + bagian hadir dalam persen.
// Tidak memakai bar berlatar: cukup angka yang mudah dibaca.
export function AttendanceSummary({ statuses }: { statuses: AttendanceStatus[] }) {
  const c = { hadir: 0, sakit: 0, izin: 0, alpa: 0 } as Record<AttendanceStatus, number>;
  for (const s of statuses) c[s]++;
  const total = statuses.length;
  const pct = total ? Math.round((c.hadir / total) * 100) : null;
  const items: { key: AttendanceStatus; label: string; className: string }[] = [
    { key: "hadir", label: "Hadir", className: "text-sukses" },
    { key: "sakit", label: "Sakit", className: "text-tinta" },
    { key: "izin", label: "Izin", className: "text-tinta" },
    { key: "alpa", label: "Alpa", className: c.alpa ? "text-merah" : "text-tinta" },
  ];
  return (
    <div className="grid gap-3">
      <p className="text-tinta-2">
        {pct === null ? (
          "Belum ada catatan presensi."
        ) : (
          <>
            Hadir <span className="angka font-display text-2xl font-extrabold text-tinta">{pct}%</span> dari{" "}
            <span className="angka">{total}</span> pertemuan
          </>
        )}
      </p>
      {total ? (
        <dl className="grid grid-cols-4 divide-x divide-garis rounded-panel border border-garis bg-lembar">
          {items.map((item) => (
            <div key={item.key} className="grid gap-0.5 px-3 py-2.5 text-center">
              <dt className="text-[0.8125rem] text-tinta-2">{item.label}</dt>
              <dd className={`angka font-display text-lg font-bold ${item.className}`}>{c[item.key]}</dd>
            </div>
          ))}
        </dl>
      ) : null}
    </div>
  );
}
