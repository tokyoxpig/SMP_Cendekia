import Link from "next/link";
import { CaretLeft, CaretRight } from "@phosphor-icons/react/dist/ssr";
import { cn } from "@/lib/cn";

// Kalender bulan seperti blok "Calendar" di Dashboard EMAS3.
// Hari yang punya tenggat diberi titik (biru = tugas, kuning = kuis) dan bisa
// diklik untuk melihat daftarnya di bawah kalender.

export type DayEvent = { key: string; kind: "tugas" | "kuis"; title: string; href: string; time: string; course: string };

const WEEKDAYS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
const MONTHS = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

const pad = (n: number) => String(n).padStart(2, "0");

export function MonthCalendar({
  year,
  month,
  events,
  todayKey,
  selectedKey,
  dayHref,
  prevHref,
  nextHref,
}: {
  year: number;
  month: number; // 1-12
  events: Record<string, DayEvent[]>; // kunci YYYY-MM-DD (WIB)
  todayKey: string;
  selectedKey: string | null;
  dayHref: (key: string) => string;
  prevHref: string;
  nextHref: string;
}) {
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  // Senin = 0
  const lead = (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 6) % 7;
  const cells: (number | null)[] = [...Array(lead).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  const selected = selectedKey ? events[selectedKey] ?? [] : [];

  return (
    <div className="grid gap-3">
      <div className="flex items-center justify-between gap-2">
        <Link href={prevHref} aria-label="Bulan sebelumnya" className="grid size-8 place-items-center rounded-md text-tinta-2 hover:bg-lembar-2 hover:text-tinta">
          <CaretLeft aria-hidden className="size-4" />
        </Link>
        <p className="font-display font-bold text-tinta">
          {MONTHS[month - 1]} {year}
        </p>
        <Link href={nextHref} aria-label="Bulan berikutnya" className="grid size-8 place-items-center rounded-md text-tinta-2 hover:bg-lembar-2 hover:text-tinta">
          <CaretRight aria-hidden className="size-4" />
        </Link>
      </div>

      <table className="w-full table-fixed border-collapse text-center text-sm">
        <caption className="sr-only">
          Tenggat bulan {MONTHS[month - 1]} {year}
        </caption>
        <thead>
          <tr>
            {WEEKDAYS.map((d) => (
              <th key={d} scope="col" className="pb-1.5 text-xs font-semibold text-tinta-2">
                {d}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: cells.length / 7 }, (_, row) => (
            <tr key={row}>
              {cells.slice(row * 7, row * 7 + 7).map((day, i) => {
                if (!day) return <td key={i} />;
                const key = `${year}-${pad(month)}-${pad(day)}`;
                const list = events[key] ?? [];
                const isToday = key === todayKey;
                const isSelected = key === selectedKey;
                const body = (
                  <>
                    <span className="angka">{day}</span>
                    {list.length ? (
                      <span aria-hidden className="flex h-1.5 justify-center gap-0.5">
                        {list.slice(0, 3).map((e) => (
                          <span key={e.key} className={cn("size-1.5 rounded-full", e.kind === "tugas" ? "bg-biru" : "bg-(--emas-kuning-tekan)")} />
                        ))}
                      </span>
                    ) : (
                      <span aria-hidden className="h-1.5" />
                    )}
                  </>
                );
                const cellClass = cn(
                  "mx-auto grid h-10 w-full max-w-10 place-content-center gap-0.5 rounded-md",
                  isToday && "bg-(--emas-kuning) font-bold text-(--emas-on-kuning)",
                  isSelected && !isToday && "ring-2 ring-(--emas-kuning-tekan)",
                );
                return (
                  <td key={i} className="p-0.5">
                    {list.length ? (
                      <Link
                        href={dayHref(key)}
                        scroll={false}
                        aria-label={`${day} ${MONTHS[month - 1]}: ${list.length} tenggat`}
                        aria-current={isSelected ? "date" : undefined}
                        className={cn(cellClass, "font-semibold text-tinta hover:bg-lembar-2", isToday && "hover:bg-(--emas-kuning-tekan)")}
                      >
                        {body}
                      </Link>
                    ) : (
                      <span className={cn(cellClass, !isToday && "text-tinta-2")}>{body}</span>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>

      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-tinta-2">
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden className="size-2 rounded-full bg-biru" /> Tenggat tugas
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden className="size-2 rounded-full bg-(--emas-kuning-tekan)" /> Kuis ditutup
        </span>
      </div>

      {selectedKey && selected.length ? (
        <ul className="grid gap-1 border-t border-garis pt-3">
          {selected.map((e) => (
            <li key={e.key}>
              <Link href={e.href} className="grid rounded-md px-2 py-1.5 hover:bg-lembar-2">
                <span className="truncate text-sm font-semibold text-tinta">{e.title}</span>
                <span className="angka truncate text-xs text-tinta-2">
                  {e.time} · {e.kind === "tugas" ? "Tugas" : "Kuis"} · {e.course}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
