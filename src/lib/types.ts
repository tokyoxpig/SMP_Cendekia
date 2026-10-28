import type { SubmissionType } from "@/lib/submission-types";
// Bentuk baris data yang dipakai antarmuka.
// (Bisa diganti dengan tipe hasil `supabase gen types` setelah project dibuat.)

export const SUBJECT_COLORS = ["daun", "laut", "senja", "bata", "ungu", "zaitun", "langit", "tanah"] as const;
export type SubjectColor = (typeof SUBJECT_COLORS)[number];

export const SUBJECT_COLOR_LABEL: Record<SubjectColor, string> = {
  daun: "Hijau daun",
  laut: "Biru laut",
  senja: "Jingga senja",
  bata: "Merah bata",
  ungu: "Ungu",
  zaitun: "Zaitun",
  langit: "Biru langit",
  tanah: "Cokelat tanah",
};

export type Subject = { id: string; kode: string; nama: string; color: SubjectColor };
export type ClassInfo = { id: string; nama: string; tingkat: number };

export type Course = {
  id: string;
  teacher_id: string;
  class: ClassInfo;
  subject: Subject;
  teacherName?: string;
};

export type Material = {
  id: string;
  ta_id: string;
  title: string;
  body: string | null;
  file_path: string | null;
  file_name: string | null;
  file_size: number | null;
  link_url: string | null;
  is_published: boolean;
  section_id: string | null;
  created_at: string;
  updated_at: string;
};

export type Task = {
  id: string;
  ta_id: string;
  title: string;
  instructions: string | null;
  opens_at: string;
  due_at: string;
  allow_late: boolean; // true = terima terlambat, false = tutup setelah tenggat
  submission_types: SubmissionType[]; // format pengumpulan yang diterima
  max_files: number; // 1-10 berkas per pengumpulan
  max_file_mb: number; // 1-10 MB per berkas
  nilai_tampil: boolean; // nilai dan komentar terlihat siswa (R-18)
  file_path: string | null;
  file_name: string | null;
  link_url: string | null;
  is_published: boolean;
  section_id: string | null;
  created_at: string;
};

export type SubmissionFile = { path: string; name: string; size: number };

// Pengumpulan tugas. Bagi siswa dibaca dari view v_pengumpulan_siswa: nilai,
// komentar, dan graded_at kosong selama guru belum menampilkan nilai.
export type Submission = {
  id: string;
  task_id: string;
  student_id: string;
  files: SubmissionFile[];
  link_url: string | null;
  text_answer: string | null;
  note: string | null;
  first_submitted_at: string; // dipakai menghitung Terlambat
  submitted_at: string; // terakhir diubah siswa
  returned_at: string | null; // dikembalikan guru untuk revisi
  dinilai: boolean; // sudah dinilai (walau nilainya tersembunyi)
  score: number | null;
  feedback: string | null;
  graded_at: string | null;
};

// Terlambat dihitung saat dibaca dari waktu pertama dikumpulkan, jadi ikut
// menyesuaikan bila guru memundurkan tenggat (US-07)
export function isLate(sub: Pick<Submission, "first_submitted_at">, task: Pick<Task, "due_at">) {
  return new Date(sub.first_submitted_at).getTime() > new Date(task.due_at).getTime();
}

// Dikembalikan untuk revisi dan siswa belum mengirim ulang
export function awaitingRevision(sub: Pick<Submission, "returned_at" | "submitted_at">) {
  return Boolean(sub.returned_at && new Date(sub.returned_at).getTime() > new Date(sub.submitted_at).getTime());
}

export type Quiz = {
  id: string;
  ta_id: string;
  title: string;
  description: string | null;
  duration_minutes: number;
  opens_at: string | null;
  closes_at: string | null;
  is_published: boolean;
  section_id: string | null;
  nilai_tampil: boolean; // nilai kuis terlihat siswa (bawaan tampil)
  created_at: string;
};

// R-20: soal pilihan ganda berisi 2 sampai 5 pilihan
export const PG_MAX_OPTIONS = 5;

// Satu minggu/topik dalam outline kelas-mapel
export type CourseSection = {
  id: string;
  ta_id: string;
  position: number;
  title: string;
  description: string | null;
  is_published: boolean;
};

export type QuizQuestion = {
  id: string;
  quiz_id: string;
  position: number;
  type: "pg" | "esai";
  prompt: string;
  options: string[] | null;
  correct_index: number | null; // dari tabel quiz_answer_keys, hanya untuk guru pengampu
  points: number;
};

export type QuizAttempt = {
  id: string;
  quiz_id: string;
  student_id: string;
  started_at: string;
  deadline_at: string;
  submitted_at: string | null;
  total_score: number | null;
  is_final: boolean;
};

export type AttendanceStatus = "hadir" | "sakit" | "izin" | "alpa";

export const ATTENDANCE_LABEL: Record<AttendanceStatus, string> = {
  hadir: "Hadir",
  sakit: "Sakit",
  izin: "Izin",
  alpa: "Alpa",
};

export type Meeting = { id: string; ta_id: string; number: number; meeting_date: string; topic: string | null };

export type Recap = {
  ta_id: string;
  student_id: string;
  nilai_tugas: number | null;
  nilai_kuis: number | null;
  // Rata-rata biasa semua tugas dan kuis, tanpa bobot (R-24)
  rata_rata: number | null;
  tugas_total: number;
  tugas_dikumpulkan: number;
  tugas_dinilai: number;
  kuis_total: number;
  kuis_dikerjakan: number;
};

export type Person = { id: string; full_name: string; nomor_induk?: string | null };
