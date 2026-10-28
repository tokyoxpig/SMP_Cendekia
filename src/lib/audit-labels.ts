export const AUDIT_TABLE_LABEL: Record<string, string> = {
  profiles: "data pengguna",
  semesters: "semester",
  subjects: "mata pelajaran",
  classes: "kelas",
  class_students: "anggota kelas",
  teaching_assignments: "guru pengampu",
  submissions: "pengumpulan/nilai tugas",
  quiz_attempts: "hasil kuis",
  quiz_answers: "jawaban/nilai kuis",
  attendance: "presensi",
  student_guardians: "data wali siswa",
  tahfiz_assignments: "penugasan ustadz tahfiz",
  hafalan: "hafalan tahfiz",
  // Event aplikasi (action = EVENT), dicatat lewat log_event()
  laporan: "pembuatan ringkasan laporan",
  akun_admin: "kegiatan akun Admin",
  akun: "reset kata sandi pengguna",
  daftar_akun: "pembuatan PDF daftar akun",
  // Dicatat fungsi login (T-05, R-08)
  login: "login Admin",
  penguncian: "penguncian login",
};

export const AUDIT_ACTION_LABEL: Record<string, string> = {
  INSERT: "menambah",
  UPDATE: "mengubah",
  DELETE: "menghapus",
  EVENT: "mencatat",
};
