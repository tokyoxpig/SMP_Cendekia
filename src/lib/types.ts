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
  bobot_tugas: number;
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
  due_at: string;
  allow_late: boolean;
  submission_types: SubmissionType[]; // format pengumpulan yang diterima
  file_path: string | null;
  file_name: string | null;
  link_url: string | null;
  is_published: boolean;
  section_id: string | null;
  created_at: string;
};

export type Submission = {
  id: string;
  task_id: string;
  student_id: string;
  file_path: string | null;
  file_name: string | null;
  file_size: number | null;
  link_url: string | null;
  note: string | null;
  submitted_at: string;
  is_late: boolean;
  score: number | null;
  feedback: string | null;
  graded_at: string | null;
};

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
  shuffle_questions: boolean;
  shuffle_options: boolean;
  review_mode: QuizReviewMode;
  created_at: string;
};

// Yang dilihat siswa setelah mengerjakan kuis
export type QuizReviewMode = "nilai" | "setelah_tutup" | "langsung";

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
  correct_index: number | null;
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
  bobot_tugas: number;
  nilai_tugas: number | null;
  nilai_kuis: number | null;
  nilai_akhir: number | null;
  tugas_total: number;
  tugas_dikumpulkan: number;
  tugas_dinilai: number;
  kuis_total: number;
  kuis_dikerjakan: number;
};

export type Person = { id: string; full_name: string; nomor_induk?: string | null };
