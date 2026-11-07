// Data sekolah untuk halaman awal publik.
// Sumber: situs resmi sekolah https://www.smpislamcendekiadarussalam.sch.id/ (dicek 7 Nov 2026).
// Kolom yang bernilai null tidak ditampilkan.
export const SEKOLAH = {
  nama: "SMP Islam Cendekia Darussalam",
  wilayah: "Aceh Besar, Aceh",
  slogan: "Tumbuh Bersama untuk Generasi Emas",
  situs: "https://www.smpislamcendekiadarussalam.sch.id/",
  ppdb: "https://www.smpislamcendekiadarussalam.sch.id/p/ppdb-smp-islam-cendekia-darussalam.html",
  kontak: {
    alamat: "Jln. Lambaro Angan, Desa Li-Eue, Kec. Darussalam, Kabupaten Aceh Besar, Aceh 23733" as string | null,
    // Nomor telepon sekaligus WhatsApp sekolah
    telepon: "0813-7082-1981" as string | null,
    whatsapp: "6281370821981" as string | null,
    email: "smpislamcendekiadarussalam@gmail.com" as string | null,
  },
  sosial: [
    { nama: "Instagram", href: "https://www.instagram.com/smp_islamcendekiadarussalam/" },
    { nama: "YouTube", href: "https://www.youtube.com/@smpislamcendekiadarussalam" },
  ],
};
