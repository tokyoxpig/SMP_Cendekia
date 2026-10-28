import type { AttendanceStatus } from "@/lib/types";

// Hitungan presensi per siswa (Hadir, Sakit, Izin, Alpa) dan jumlah pertemuan
export type AttendanceCount = Record<AttendanceStatus, number> & { total: number };

export function emptyCount(): AttendanceCount {
  return { hadir: 0, sakit: 0, izin: 0, alpa: 0, total: 0 };
}

export function addCount(into: AttendanceCount, from: AttendanceCount) {
  into.hadir += from.hadir;
  into.sakit += from.sakit;
  into.izin += from.izin;
  into.alpa += from.alpa;
  into.total += from.total;
  return into;
}

// R-23: persentase kehadiran = Hadir dibagi total pertemuan
export function hadirPercent(c: AttendanceCount) {
  return c.total ? Math.round((c.hadir / c.total) * 100) : null;
}
