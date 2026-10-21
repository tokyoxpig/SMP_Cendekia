// Akun baru beserta kata sandi awalnya (R-03). Hanya hidup di memori selama satu
// respons Server Action: tidak disimpan di database, berkas, URL, maupun log.
export type NewAccount = {
  id: string;
  nama: string;
  username: string;
  kataSandi: string;
  keterangan: string; // kelas (siswa) atau peran
};

export type AccountList = {
  accounts: NewAccount[];
  gagal: string[]; // baris impor yang ditolak beserta alasannya
  catatan: string[]; // akun dibuat, tetapi ada yang perlu dilengkapi
  pdf: string | null; // PDF daftar akun dalam base64
  pdfName: string;
};
