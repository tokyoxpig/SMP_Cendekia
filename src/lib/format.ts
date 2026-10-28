// Semua waktu ditampilkan dalam WIB (Aceh), apa pun zona waktu server.
export const TIME_ZONE = "Asia/Jakarta";
const WIB_OFFSET = "+07:00";

const dateTimeFmt = new Intl.DateTimeFormat("id-ID", {
  timeZone: TIME_ZONE,
  weekday: "short",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

const dateFmt = new Intl.DateTimeFormat("id-ID", {
  timeZone: TIME_ZONE,
  day: "numeric",
  month: "short",
  year: "numeric",
});

const longDateFmt = new Intl.DateTimeFormat("id-ID", {
  timeZone: TIME_ZONE,
  weekday: "long",
  day: "numeric",
  month: "long",
});

const timeFmt = new Intl.DateTimeFormat("id-ID", {
  timeZone: TIME_ZONE,
  hour: "2-digit",
  minute: "2-digit",
});

export function formatDateTime(value: string | Date) {
  return dateTimeFmt.format(new Date(value));
}

export function formatDate(value: string | Date) {
  return dateFmt.format(new Date(value));
}

export function formatLongDate(value: string | Date) {
  return longDateFmt.format(new Date(value));
}

export function formatTime(value: string | Date) {
  return timeFmt.format(new Date(value));
}

// Tanggal (YYYY-MM-DD) di WIB, untuk membandingkan "hari ini" / "besok"
export function wibDay(date: Date) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(date);
}

const HOUR = 3600_000;
const DAY = 24 * HOUR;

// "hari ini 23.59", "besok 07.30", "Jumat 23.59", "lewat 2 hari"
export function describeDue(value: string, now: Date) {
  const due = new Date(value);
  const diff = due.getTime() - now.getTime();
  if (diff < 0) {
    const late = -diff;
    if (late < HOUR) return "baru saja lewat";
    if (late < DAY) return `lewat ${Math.floor(late / HOUR)} jam`;
    return `lewat ${Math.floor(late / DAY)} hari`;
  }
  const today = wibDay(now);
  const tomorrow = wibDay(new Date(now.getTime() + DAY));
  const dueDay = wibDay(due);
  if (dueDay === today) return `hari ini ${formatTime(due)}`;
  if (dueDay === tomorrow) return `besok ${formatTime(due)}`;
  if (diff < 6 * DAY) {
    const weekday = new Intl.DateTimeFormat("id-ID", { timeZone: TIME_ZONE, weekday: "long" }).format(due);
    return `${weekday} ${formatTime(due)}`;
  }
  return formatDateTime(due);
}

// Tenggat yang pantas diberi stabilo: belum lewat dan kurang dari 48 jam
export function isUrgent(value: string, now: Date) {
  const diff = new Date(value).getTime() - now.getTime();
  return diff >= 0 && diff <= 2 * DAY;
}

// Nilai untuk <input type="datetime-local"> dalam WIB
export function toWibInputValue(value: string | Date | null | undefined) {
  if (!value) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(value));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}

// Kebalikan dari toWibInputValue: "2026-10-10T23:59" (WIB) -> ISO UTC
export function fromWibInputValue(value: string | null | undefined) {
  if (!value) return null;
  const date = new Date(`${value}:00${WIB_OFFSET}`);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export function todayWib(now = new Date()) {
  return wibDay(now);
}

// Minggu berjalan di WIB, Senin sampai Minggu, sebagai "YYYY-MM-DD"
export function weekRangeWib(now = new Date()) {
  const today = new Date(`${wibDay(now)}T00:00:00Z`);
  const fromMonday = (today.getUTCDay() + 6) % 7;
  const start = new Date(today.getTime() - fromMonday * DAY);
  const end = new Date(start.getTime() + 6 * DAY);
  return { start: start.toISOString().slice(0, 10), end: end.toISOString().slice(0, 10) };
}

// Batas awal/akhir hari WIB dalam ISO UTC, untuk menyaring kolom timestamptz
export function wibDayStart(day: string) {
  return new Date(`${day}T00:00:00${WIB_OFFSET}`).toISOString();
}
export function wibDayEnd(day: string) {
  return new Date(`${day}T23:59:59.999${WIB_OFFSET}`).toISOString();
}

// "baru saja", "15 menit lalu", "2 jam lalu", "kemarin", "3 hari lalu", lalu tanggal
export function formatRelative(value: string | Date, now = new Date()) {
  const date = new Date(value);
  const diff = now.getTime() - date.getTime();
  if (diff < 60_000) return "baru saja";
  if (diff < HOUR) return `${Math.floor(diff / 60_000)} menit lalu`;
  if (diff < DAY && wibDay(date) === wibDay(now)) return `${Math.floor(diff / HOUR)} jam lalu`;
  if (wibDay(date) === wibDay(new Date(now.getTime() - DAY))) return "kemarin";
  if (diff < 7 * DAY) return `${Math.ceil(diff / DAY)} hari lalu`;
  return formatDate(date);
}

export function formatScore(value: number | string | null | undefined) {
  if (value === null || value === undefined || value === "") return "-";
  const n = Number(value);
  return Number.isInteger(n) ? String(n) : n.toFixed(1).replace(".", ",");
}

export function formatFileSize(bytes: number | null | undefined) {
  if (!bytes) return "";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`;
}

// Nama panggilan untuk salam. Gelar sapaan ikut disebut bersama nama depannya:
// "Ustad Hendra Saputra" -> "Ustad Hendra", "Rizki Maulana" -> "Rizki"
const SAPAAN = /^(ustad|ustadz|ustaz|ustazah|ustadzah|bapak|bpk\.?|ibu|bu|pak)$/i;
export function firstName(fullName: string) {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length > 1 && SAPAAN.test(parts[0])) return `${parts[0]} ${parts[1]}`;
  return parts[0] ?? fullName;
}

// Lama waktu yang mudah dibaca: "2 hari 3 jam", "5 jam 10 menit", "8 menit"
export function formatDuration(ms: number) {
  const minutes = Math.max(1, Math.floor(Math.abs(ms) / 60_000));
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const mins = minutes % 60;
  if (days) return hours ? `${days} hari ${hours} jam` : `${days} hari`;
  if (hours) return mins ? `${hours} jam ${mins} menit` : `${hours} jam`;
  return `${mins} menit`;
}
