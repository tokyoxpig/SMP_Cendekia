// Isi kurikulum dan daftar akun untuk data dummy satu semester (20 minggu).
// Dipakai oleh scripts/lib/data-semester.mjs. Semua nama dan isi hanya contoh.

// Minggu khusus yang sama untuk semua mapel
export const MINGGU_UTS = 10;
export const MINGGU_UAS_PERSIAPAN = 19;
export const MINGGU_UAS = 20;

// Setiap mapel: topik 20 minggu, tugas per minggu, tautan bacaan, dan tiga bank soal
// (kuis 1 minggu ke-5, UTS minggu ke-10, kuis 2 minggu ke-15). Soal: [pertanyaan, pilihan, indeks kunci]
// atau esai: [pertanyaan, null, contoh jawaban].
export const MAPEL = [
  {
    kode: "IPA", nama: "Ilmu Pengetahuan Alam", warna: "daun",
    topik: [
      "Pengenalan sistem organ manusia", "Sistem gerak: rangka", "Sistem gerak: otot dan sendi", "Sistem pencernaan: organ dan enzim",
      "Sistem pencernaan: gangguan dan kesehatan", "Sistem pernapasan", "Sistem peredaran darah", "Sistem ekskresi", "Ulangan harian dan pembahasan",
      "Ulangan Tengah Semester", "Getaran dan gelombang", "Gelombang bunyi", "Resonansi dan pemantulan bunyi", "Cahaya dan sifat-sifatnya",
      "Pemantulan cahaya pada cermin", "Pembiasan cahaya dan lensa", "Alat optik: mata dan kamera", "Rangkuman bab dan pembahasan",
      "Persiapan Ujian Akhir Semester", "Ujian Akhir Semester dan remedial",
    ],
    tugas: { 2: "Peta konsep sistem gerak", 4: "Laporan pengamatan kerja enzim ptialin", 6: "Menghitung frekuensi napas sebelum dan sesudah olahraga", 8: "Tabel perbandingan organ ekskresi", 11: "Latihan soal getaran dan gelombang", 13: "Percobaan sederhana pemantulan bunyi", 15: "Laporan percobaan pemantulan cahaya pada cermin datar", 17: "Presentasi alat optik" },
    tautan: { 6: "https://id.wikipedia.org/wiki/Sistem_pernapasan", 7: "https://id.wikipedia.org/wiki/Sistem_peredaran_darah", 11: "https://id.wikipedia.org/wiki/Gelombang", 12: "https://id.wikipedia.org/wiki/Bunyi", 14: "https://id.wikipedia.org/wiki/Cahaya" },
    bank: [
      [
        ["Tulang yang melindungi otak adalah ...", ["Tulang tengkorak", "Tulang rusuk", "Tulang belakang", "Tulang panggul"], 0],
        ["Hubungan antartulang yang memungkinkan gerak ke segala arah, misalnya pada bahu, disebut sendi ...", ["Peluru", "Engsel", "Putar", "Pelana"], 0],
        ["Enzim ptialin yang mengubah amilum menjadi maltosa dihasilkan oleh ...", ["Kelenjar ludah", "Lambung", "Pankreas", "Hati"], 0],
        ["Penyerapan sari makanan terutama terjadi di ...", ["Usus halus", "Lambung", "Usus besar", "Kerongkongan"], 0],
        ["Jelaskan perbedaan otot polos dan otot lurik beserta contohnya.", null, "Otot lurik bekerja sesuai kehendak dan melekat pada rangka, contohnya otot lengan. Otot polos bekerja di luar kehendak dan ada di organ dalam, contohnya otot lambung dan usus."],
      ],
      [
        ["Pertukaran oksigen dan karbon dioksida terjadi di ...", ["Alveolus", "Bronkus", "Trakea", "Laring"], 0],
        ["Sel darah yang berperan dalam pembekuan darah adalah ...", ["Keping darah (trombosit)", "Sel darah merah", "Sel darah putih", "Plasma darah"], 0],
        ["Organ ekskresi yang menyaring darah dan membentuk urin adalah ...", ["Ginjal", "Hati", "Paru-paru", "Kulit"], 0],
        ["Pembuluh yang membawa darah kaya oksigen dari jantung ke seluruh tubuh adalah ...", ["Aorta", "Vena kava", "Arteri paru-paru", "Vena paru-paru"], 0],
        ["Mengapa olahraga membuat napas dan denyut jantung menjadi lebih cepat?", null, "Saat berolahraga otot membutuhkan lebih banyak energi sehingga butuh lebih banyak oksigen. Napas dan denyut jantung dipercepat agar oksigen cepat diedarkan ke otot dan karbon dioksida cepat dibuang."],
      ],
      [
        ["Banyaknya getaran dalam satu detik disebut ...", ["Frekuensi", "Periode", "Amplitudo", "Panjang gelombang"], 0],
        ["Bunyi tidak dapat merambat melalui ...", ["Ruang hampa", "Udara", "Air", "Besi"], 0],
        ["Sifat bayangan pada cermin datar adalah ...", ["Maya, tegak, sama besar", "Nyata, terbalik, diperkecil", "Nyata, tegak, diperbesar", "Maya, terbalik, diperkecil"], 0],
        ["Lensa yang membantu penderita rabun dekat (hipermetropi) adalah lensa ...", ["Cembung", "Cekung", "Silinder", "Datar"], 0],
        ["Jelaskan mengapa kita mendengar gema di ruangan besar yang kosong.", null, "Gema terjadi karena bunyi memantul dari dinding dan kembali ke telinga setelah bunyi asli selesai, sehingga terdengar seperti bunyi yang diulang."],
      ],
    ],
  },
  {
    kode: "MTK", nama: "Matematika", warna: "laut",
    topik: [
      "Relasi dan fungsi", "Notasi dan nilai fungsi", "Grafik fungsi", "Gradien garis lurus", "Persamaan garis lurus", "Garis sejajar dan tegak lurus",
      "Menyusun persamaan garis", "SPLDV: metode grafik", "SPLDV: metode substitusi", "Ulangan Tengah Semester", "SPLDV: metode eliminasi",
      "Soal cerita SPLDV", "Teorema Pythagoras", "Tripel Pythagoras", "Pythagoras pada soal cerita", "Pythagoras pada bangun datar",
      "Latihan terpadu", "Rangkuman bab dan pembahasan", "Persiapan Ujian Akhir Semester", "Ujian Akhir Semester dan remedial",
    ],
    tugas: { 2: "Latihan relasi dan fungsi", 4: "Soal gradien garis", 6: "Menggambar grafik persamaan garis", 8: "Latihan SPLDV metode grafik", 11: "SPLDV eliminasi: soal cerita", 13: "Latihan teorema Pythagoras", 15: "Mengukur tinggi tiang dengan Pythagoras", 17: "Latihan terpadu SPLDV dan Pythagoras" },
    tautan: { 1: "https://id.wikipedia.org/wiki/Fungsi_(matematika)", 13: "https://id.wikipedia.org/wiki/Teorema_Pythagoras" },
    bank: [
      [
        ["Diketahui f(x) = 2x + 3. Nilai f(4) adalah ...", ["11", "8", "14", "9"], 0],
        ["Gradien garis yang melalui titik (0, 0) dan (2, 6) adalah ...", ["3", "2", "6", "1/3"], 0],
        ["Banyaknya pemetaan dari himpunan A = {1, 2} ke B = {a, b, c} adalah ...", ["9", "6", "8", "5"], 0],
        ["Domain dari fungsi {(1, 2), (2, 3), (3, 4)} adalah ...", ["{1, 2, 3}", "{2, 3, 4}", "{1, 2, 3, 4}", "{1, 4}"], 0],
        ["Jelaskan apa yang dimaksud fungsi dan beri satu contoh dari kehidupan sehari-hari.", null, "Fungsi adalah relasi yang memasangkan setiap anggota domain dengan tepat satu anggota kodomain. Contohnya setiap siswa memiliki tepat satu nomor induk."],
      ],
      [
        ["Persamaan garis yang bergradien 2 dan melalui titik (0, 3) adalah ...", ["y = 2x + 3", "y = 3x + 2", "y = 2x - 3", "y = x + 5"], 0],
        ["Garis y = 3x + 1 sejajar dengan garis ...", ["y = 3x - 5", "y = -3x + 1", "y = x/3 + 1", "y = -x/3"], 0],
        ["Gradien garis 4x - 2y = 8 adalah ...", ["2", "4", "-2", "1/2"], 0],
        ["Titik potong garis y = 2x - 6 dengan sumbu X adalah ...", ["(3, 0)", "(0, -6)", "(-3, 0)", "(6, 0)"], 0],
        ["Garis p melalui titik A(1, 2) dan B(3, 8). Tentukan gradien dan persamaan garisnya.", null, "Gradien = (8 - 2)/(3 - 1) = 3. Persamaan garis: y - 2 = 3(x - 1), sehingga y = 3x - 1."],
      ],
      [
        ["Penyelesaian dari x + y = 5 dan x - y = 1 adalah ...", ["x = 3, y = 2", "x = 2, y = 3", "x = 4, y = 1", "x = 1, y = 4"], 0],
        ["Sisi miring segitiga siku-siku dengan sisi tegak 6 cm dan 8 cm adalah ...", ["10 cm", "14 cm", "12 cm", "9 cm"], 0],
        ["Berikut yang merupakan tripel Pythagoras adalah ...", ["5, 12, 13", "4, 5, 6", "6, 7, 8", "7, 8, 9"], 0],
        ["Harga 2 buku dan 1 pensil Rp11.000, sedangkan 1 buku dan 1 pensil Rp7.000. Harga 1 buku adalah ...", ["Rp4.000", "Rp3.000", "Rp5.000", "Rp2.000"], 0],
        ["Tangga sepanjang 5 m disandarkan ke dinding dengan kaki tangga 3 m dari dinding. Berapa tinggi ujung tangga?", null, "Tinggi = akar (5 kuadrat - 3 kuadrat) = akar (25 - 9) = akar 16 = 4 meter."],
      ],
    ],
  },
  {
    kode: "BIND", nama: "Bahasa Indonesia", warna: "senja",
    topik: [
      "Menyimak teks laporan hasil observasi", "Struktur teks laporan hasil observasi", "Kata baku dan tidak baku", "Menyusun laporan hasil observasi",
      "Kalimat efektif", "Teks prosedur: struktur dan ciri", "Menulis teks prosedur", "Kalimat perintah dan kata kerja", "Ulangan harian dan pembahasan",
      "Ulangan Tengah Semester", "Cerpen: unsur intrinsik", "Alur dan latar", "Tokoh dan penokohan", "Menulis cerpen", "Puisi: diksi dan majas",
      "Menulis puisi", "Membaca puisi", "Rangkuman bab dan pembahasan", "Persiapan Ujian Akhir Semester", "Ujian Akhir Semester dan remedial",
    ],
    tugas: { 2: "Ringkasan teks laporan hasil observasi", 4: "Menulis laporan observasi lingkungan sekolah", 6: "Latihan kalimat efektif", 8: "Menulis teks prosedur membuat jajanan", 11: "Identifikasi unsur intrinsik cerpen", 13: "Analisis tokoh dan penokohan", 15: "Menulis cerpen tentang kehidupan di sekolah", 17: "Membuat puisi bertema alam Aceh" },
    tautan: {},
    bank: [
      [
        ["Bagian teks laporan hasil observasi yang berisi pernyataan umum tentang objek disebut ...", ["Definisi umum", "Deskripsi bagian", "Deskripsi manfaat", "Simpulan"], 0],
        ["Kata baku yang benar adalah ...", ["Analisis", "Analisa", "Anasisis", "Analisys"], 0],
        ["Kalimat efektif adalah kalimat yang ...", ["Hemat dan jelas", "Panjang dan rumit", "Memuat kata mubazir", "Bertele-tele"], 0],
        ["Ciri teks laporan hasil observasi adalah ...", ["Berdasarkan fakta hasil pengamatan", "Berisi opini pribadi", "Berisi dongeng", "Penuh kata kiasan"], 0],
        ["Tuliskan satu contoh pernyataan umum untuk teks laporan tentang kucing.", null, "Kucing adalah hewan mamalia berkaki empat yang sering dipelihara manusia sebagai hewan peliharaan."],
      ],
      [
        ["Teks prosedur berisi ...", ["Langkah-langkah melakukan sesuatu", "Cerita khayalan", "Pendapat tentang masalah", "Laporan pengamatan"], 0],
        ["Kata penghubung urutan yang lazim dipakai pada teks prosedur adalah ...", ["Pertama, kemudian, selanjutnya", "Karena, sebab, oleh karena itu", "Walaupun, meskipun, tetapi", "Jika, andaikan, seandainya"], 0],
        ["Kalimat perintah yang tepat untuk teks prosedur adalah ...", ["Tuangkan air panas ke dalam gelas.", "Air panas itu sangat berbahaya.", "Ibu sedang memasak air.", "Apakah airnya sudah mendidih?"], 0],
        ["Bagian awal teks prosedur biasanya memuat ...", ["Tujuan dan bahan", "Kesimpulan", "Daftar pustaka", "Amanat"], 0],
        ["Tuliskan tiga langkah membuat teh manis hangat dengan kalimat perintah.", null, "1. Panaskan air hingga mendidih. 2. Tuang air panas ke gelas berisi kantong teh. 3. Tambahkan gula lalu aduk hingga larut."],
      ],
      [
        ["Unsur intrinsik cerpen yang menunjukkan waktu dan tempat kejadian disebut ...", ["Latar", "Alur", "Tema", "Amanat"], 0],
        ["Tokoh yang berkonflik dengan tokoh utama disebut tokoh ...", ["Antagonis", "Protagonis", "Tritagonis", "Figuran"], 0],
        ["Majas yang membandingkan dua hal secara langsung dengan kata seperti, bagai, atau laksana adalah ...", ["Simile", "Metafora", "Hiperbola", "Personifikasi"], 0],
        ["Pesan moral yang ingin disampaikan pengarang disebut ...", ["Amanat", "Tema", "Latar", "Sudut pandang"], 0],
        ["Jelaskan perbedaan tema dan amanat dalam sebuah cerpen.", null, "Tema adalah gagasan pokok yang mendasari cerita, sedangkan amanat adalah pesan atau pelajaran yang ingin disampaikan pengarang kepada pembaca."],
      ],
    ],
  },
  {
    kode: "BARAB", nama: "Bahasa Arab", warna: "ungu",
    topik: [
      "Mufradat madrasah (sekolah)", "Mufradat kegiatan sehari-hari", "Isim isyarah: hadza dan hadzihi", "Dhamir: anta, anti, huwa, hiya", "Hiwar kegiatan sehari-hari",
      "Fi'il madhi", "Fi'il mudhari'", "Jam dan waktu (as-sa'ah)", "Ulangan harian dan pembahasan", "Ulangan Tengah Semester", "Mufradat keluarga (al-usrah)",
      "Sifat (na'at) dan benda", "Hiwar tentang keluarga", "Mufradat rumah (al-bait)", "Huruf jar: fi, min, ila, 'ala", "Hiwar di rumah",
      "Qira'ah dan kitabah", "Rangkuman bab dan pembahasan", "Persiapan Ujian Akhir Semester", "Ujian Akhir Semester dan remedial",
    ],
    tugas: { 2: "Menulis mufradat kegiatan harian", 4: "Latihan dhamir", 6: "Hiwar: perkenalan diri", 8: "Latihan fi'il madhi dan mudhari'", 11: "Kartu kosakata keluarga", 13: "Menyusun kalimat tentang anggota keluarga", 15: "Latihan huruf jar", 17: "Membuat hiwar di rumah (berpasangan)" },
    tautan: {},
    bank: [
      [
        ["Arti kata مَدْرَسَةٌ adalah ...", ["Sekolah", "Rumah", "Masjid", "Pasar"], 0],
        ["Bahasa Arab dari \"guru (laki-laki)\" adalah ...", ["مُعَلِّمٌ", "طَالِبٌ", "كِتَابٌ", "بَابٌ"], 0],
        ["Dhamir untuk \"dia (perempuan)\" adalah ...", ["هِيَ", "هُوَ", "أَنْتَ", "أَنَا"], 0],
        ["Kata هَذَا digunakan untuk menunjuk benda yang ...", ["Dekat dan mudzakkar", "Dekat dan muannats", "Jauh dan mudzakkar", "Jauh dan muannats"], 0],
        ["Tuliskan tiga benda di kelas dalam bahasa Arab beserta artinya.", null, "كِتَابٌ = buku, قَلَمٌ = pena, كُرْسِيٌّ = kursi."],
      ],
      [
        ["Fi'il madhi dari kata يَكْتُبُ adalah ...", ["كَتَبَ", "كَاتِبٌ", "مَكْتُوبٌ", "كِتَابَةٌ"], 0],
        ["Arti kalimat ذَهَبَ الطَّالِبُ إِلَى الْمَدْرَسَةِ adalah ...", ["Siswa itu pergi ke sekolah", "Siswa itu pulang dari sekolah", "Guru itu pergi ke pasar", "Siswa itu menulis di sekolah"], 0],
        ["Arti kata السَّاعَةُ adalah ...", ["Jam", "Hari", "Bulan", "Tahun"], 0],
        ["Arti kata صَبَاحٌ adalah ...", ["Pagi", "Siang", "Sore", "Malam"], 0],
        ["Sebutkan tiga kata kerja (fi'il) bahasa Arab beserta artinya.", null, "كَتَبَ = menulis, قَرَأَ = membaca, ذَهَبَ = pergi."],
      ],
      [
        ["Arti kata أُمٌّ adalah ...", ["Ibu", "Ayah", "Kakak", "Adik"], 0],
        ["Arti kata أَبٌ adalah ...", ["Ayah", "Ibu", "Kakek", "Paman"], 0],
        ["Huruf jar yang berarti \"di dalam\" adalah ...", ["فِي", "مِنْ", "إِلَى", "عَلَى"], 0],
        ["Arti kalimat الْكِتَابُ عَلَى الْمَكْتَبِ adalah ...", ["Buku di atas meja", "Buku di dalam tas", "Buku dari sekolah", "Buku untuk guru"], 0],
        ["Sebutkan tiga anggota keluarga dalam bahasa Arab beserta artinya.", null, "أَبٌ = ayah, أُمٌّ = ibu, أَخٌ = saudara laki-laki."],
      ],
    ],
  },
  {
    kode: "BING", nama: "Bahasa Inggris", warna: "langit",
    topik: [
      "Greeting and introduction (review)", "Descriptive text: people", "Descriptive text: structure", "Adjectives and degrees of comparison", "Descriptive text: places",
      "Procedure text: steps", "Imperative sentences", "Writing a procedure text", "Review and discussion", "Mid-semester test", "Simple past tense",
      "Recount text: structure", "Irregular verbs", "Writing a recount text", "Announcement text", "Modal verbs: can, must, should", "Giving advice",
      "Chapter review", "Preparing for the final test", "Final test and remedial",
    ],
    tugas: { 2: "Describing my friend (writing)", 4: "Exercise: comparison of adjectives", 6: "Describing my favorite place", 8: "Writing a procedure text", 11: "Exercise: simple past tense", 13: "Irregular verbs worksheet", 15: "Write a recount: my holiday", 17: "Make an announcement poster" },
    tautan: {},
    bank: [
      [
        ["\"She has long black hair and brown eyes.\" This sentence describes her ...", ["appearance", "hobby", "job", "address"], 0],
        ["The comparative form of \"tall\" is ...", ["taller", "tallest", "more tall", "most tall"], 0],
        ["Which sentence is correct?", ["Budi is taller than Andi.", "Budi is more taller than Andi.", "Budi is tallest than Andi.", "Budi is the taller than Andi."], 0],
        ["The part of a descriptive text that introduces the object is called ...", ["identification", "description", "conclusion", "orientation"], 0],
        ["Describe your best friend in three sentences.", null, "My best friend is Rafi. He is tall and has short black hair. He is kind and always helps me."],
      ],
      [
        ["Which one is an imperative sentence?", ["Open the box carefully.", "The box is open.", "She opens the box.", "Is the box open?"], 0],
        ["\"First, boil the water.\" The word \"first\" shows ...", ["order of steps", "place", "reason", "contrast"], 0],
        ["A procedure text tells us ...", ["how to do or make something", "a past event", "a person's description", "an announcement"], 0],
        ["The materials for making tea are ...", ["tea bag, hot water, and sugar", "a pencil and paper", "a hammer and nails", "a bag and shoes"], 0],
        ["Write three steps of how to make instant noodles.", null, "First, boil the water. Then, put the noodles and the seasoning into the bowl. Finally, pour the hot water and wait for three minutes."],
      ],
      [
        ["The past form of \"go\" is ...", ["went", "goed", "gone", "going"], 0],
        ["\"Yesterday, I ... to the library.\"", ["went", "go", "goes", "going"], 0],
        ["In a recount text, the events are arranged ...", ["chronologically", "randomly", "by size", "by color"], 0],
        ["Which sentence is in the simple past tense?", ["They visited Banda Aceh last week.", "They visit Banda Aceh every week.", "They are visiting Banda Aceh.", "They will visit Banda Aceh."], 0],
        ["Tell about your last weekend in three sentences.", null, "Last Saturday I went to the beach with my family. We played football and ate fried fish. I came home at five o'clock."],
      ],
    ],
  },
  {
    kode: "PKN", nama: "Pendidikan Pancasila", warna: "bata",
    topik: [
      "Pancasila sebagai dasar negara (pengulangan)", "Sejarah lahirnya UUD 1945", "Isi Pembukaan UUD 1945", "Alinea Pembukaan UUD 1945", "Pokok-pokok UUD 1945",
      "Hak dan kewajiban warga negara", "Hak dan kewajiban di lingkungan sekolah", "Norma dan peraturan", "Ulangan harian dan pembahasan", "Ulangan Tengah Semester",
      "Keragaman suku bangsa", "Bhinneka Tunggal Ika", "Menghargai perbedaan", "Kerja sama dan gotong royong", "Persatuan dalam keragaman Aceh",
      "Proyek: kampanye toleransi", "Presentasi proyek", "Rangkuman bab dan pembahasan", "Persiapan Ujian Akhir Semester", "Ujian Akhir Semester dan remedial",
    ],
    tugas: { 2: "Ringkasan sejarah lahirnya UUD 1945", 4: "Mengidentifikasi isi alinea Pembukaan UUD 1945", 6: "Daftar hak dan kewajiban siswa", 8: "Contoh penerapan norma di sekolah", 11: "Peta keragaman suku di Aceh", 13: "Esai singkat: Bhinneka Tunggal Ika", 15: "Wawancara tokoh masyarakat tentang gotong royong", 17: "Poster kampanye toleransi" },
    tautan: { 1: "https://id.wikipedia.org/wiki/Pancasila", 12: "https://id.wikipedia.org/wiki/Bhinneka_Tunggal_Ika" },
    bank: [
      [
        ["UUD 1945 disahkan oleh PPKI pada tanggal ...", ["18 Agustus 1945", "17 Agustus 1945", "1 Juni 1945", "22 Juni 1945"], 0],
        ["Alinea ketiga Pembukaan UUD 1945 menyatakan bahwa kemerdekaan Indonesia dicapai atas ...", ["Berkat rahmat Allah Yang Maha Kuasa", "Perjuangan satu golongan saja", "Bantuan bangsa lain", "Perjanjian internasional"], 0],
        ["Pembukaan UUD 1945 terdiri atas ...", ["4 alinea", "3 alinea", "5 alinea", "2 alinea"], 0],
        ["Salah satu tujuan negara dalam alinea keempat adalah ...", ["Melindungi segenap bangsa Indonesia", "Menguasai negara lain", "Membentuk kerajaan", "Menghapus agama"], 0],
        ["Sebutkan dua kewajiban siswa di sekolah dan alasannya.", null, "Siswa wajib menaati tata tertib agar suasana belajar tertib, dan wajib menjaga kebersihan agar lingkungan sekolah nyaman."],
      ],
      [
        ["Hak dan kewajiban harus dilaksanakan secara ...", ["Seimbang", "Sebelah pihak", "Terpisah", "Sesuka hati"], 0],
        ["Memperoleh pendidikan merupakan ...", ["Hak", "Kewajiban", "Larangan", "Tugas"], 0],
        ["Norma yang bersumber dari ajaran agama disebut norma ...", ["Agama", "Kesopanan", "Hukum", "Kesusilaan"], 0],
        ["Membayar pajak merupakan contoh ...", ["Kewajiban warga negara", "Hak warga negara", "Hak istimewa", "Larangan negara"], 0],
        ["Jelaskan perbedaan hak dan kewajiban dengan satu contoh masing-masing.", null, "Hak adalah sesuatu yang kita terima, contohnya hak mendapat pendidikan. Kewajiban adalah sesuatu yang harus kita lakukan, contohnya menaati peraturan sekolah."],
      ],
      [
        ["Semboyan Bhinneka Tunggal Ika berarti ...", ["Berbeda-beda tetapi tetap satu", "Satu untuk semua", "Bersatu kita teguh", "Maju terus pantang mundur"], 0],
        ["Semboyan Bhinneka Tunggal Ika tertulis pada ...", ["Lambang negara Garuda Pancasila", "Bendera Merah Putih", "Peta Indonesia", "Seragam sekolah"], 0],
        ["Sikap yang mencerminkan toleransi adalah ...", ["Menghormati teman yang berbeda suku", "Mengejek logat teman", "Memilih teman sesuku saja", "Menolak bekerja sama"], 0],
        ["Gotong royong membersihkan meunasah di kampung mencerminkan Pancasila sila ke ...", ["Tiga", "Satu", "Dua", "Empat"], 0],
        ["Berikan satu contoh sikap menghargai perbedaan di lingkungan sekolahmu.", null, "Saya tetap berteman dan bekerja kelompok dengan teman dari suku berbeda serta menghargai pendapat mereka."],
      ],
    ],
  },
  {
    kode: "IPS", nama: "Ilmu Pengetahuan Sosial", warna: "tanah",
    topik: [
      "Ruang dan konektivitas antarruang", "Letak geografis Indonesia", "Kondisi geografis dan kehidupan masyarakat", "Potensi sumber daya alam Aceh", "Konektivitas antarwilayah",
      "Interaksi sosial", "Bentuk-bentuk interaksi sosial", "Perubahan sosial di masyarakat", "Ulangan harian dan pembahasan", "Ulangan Tengah Semester",
      "Kegiatan ekonomi: produksi, distribusi, konsumsi", "Pelaku ekonomi", "Permintaan dan penawaran", "Harga di pasar", "Perdagangan antardaerah",
      "Proyek: survei pasar", "Presentasi proyek", "Rangkuman bab dan pembahasan", "Persiapan Ujian Akhir Semester", "Ujian Akhir Semester dan remedial",
    ],
    tugas: { 2: "Peta konsep letak Indonesia", 4: "Daftar potensi sumber daya alam daerahku", 6: "Catatan pengamatan interaksi sosial", 8: "Esai perubahan sosial di desa", 11: "Tabel produksi, distribusi, dan konsumsi", 13: "Latihan permintaan dan penawaran", 15: "Survei harga di pasar tradisional", 17: "Laporan survei pasar (kelompok)" },
    tautan: { 6: "https://id.wikipedia.org/wiki/Interaksi_sosial" },
    bank: [
      [
        ["Secara astronomis Indonesia terletak di antara ...", ["6° LU - 11° LS", "0° - 6° LU", "11° LU - 6° LS", "20° LU - 11° LS"], 0],
        ["Indonesia terletak di antara dua benua, yaitu ...", ["Asia dan Australia", "Eropa dan Afrika", "Amerika dan Asia", "Afrika dan Australia"], 0],
        ["Hasil perkebunan Aceh yang terkenal adalah ...", ["Kopi Gayo", "Teh Puncak", "Apel Malang", "Salak Pondoh"], 0],
        ["Selat di sebelah timur Aceh yang penting bagi pelayaran dunia adalah ...", ["Selat Malaka", "Selat Sunda", "Selat Bali", "Selat Makassar"], 0],
        ["Jelaskan dua keuntungan letak strategis Indonesia.", null, "Indonesia dilalui jalur perdagangan dunia sehingga ekonomi berkembang, dan berada di iklim tropis sehingga tanahnya subur dan cocok untuk pertanian."],
      ],
      [
        ["Interaksi sosial terjadi apabila ada ...", ["Kontak dan komunikasi", "Hubungan darah", "Kekuasaan", "Benda mati"], 0],
        ["Kerja sama warga membangun jembatan termasuk bentuk interaksi ...", ["Asosiatif", "Disosiatif", "Persaingan", "Pertentangan"], 0],
        ["Persaingan sehat antarsiswa untuk menjadi juara kelas disebut ...", ["Kompetisi", "Kooperasi", "Akomodasi", "Asimilasi"], 0],
        ["Perubahan sosial yang berlangsung sangat cepat disebut ...", ["Revolusi", "Evolusi", "Tradisi", "Adaptasi"], 0],
        ["Berikan dua contoh interaksi sosial asosiatif di lingkungan rumahmu.", null, "Warga bergotong royong membersihkan lingkungan dan bermusyawarah saat menyelesaikan masalah."],
      ],
      [
        ["Kegiatan menghasilkan barang atau jasa disebut ...", ["Produksi", "Konsumsi", "Distribusi", "Investasi"], 0],
        ["Jika permintaan naik sedangkan penawaran tetap, harga cenderung ...", ["Naik", "Turun", "Tetap", "Menjadi nol"], 0],
        ["Pelaku ekonomi yang memakai barang dan jasa untuk memenuhi kebutuhan adalah ...", ["Rumah tangga", "Perusahaan", "Pemerintah", "Bank"], 0],
        ["Tempat bertemunya penjual dan pembeli disebut ...", ["Pasar", "Bank", "Koperasi", "Gudang"], 0],
        ["Mengapa harga cabai naik ketika musim hujan berkepanjangan?", null, "Hujan panjang membuat panen cabai gagal sehingga penawaran berkurang, sedangkan permintaan tetap, maka harga naik."],
      ],
    ],
  },
  {
    kode: "QH", nama: "Al-Qur'an Hadits", warna: "zaitun",
    topik: [
      "Adab membaca Al-Qur'an", "Hukum nun mati dan tanwin: idzhar", "Idgham bighunnah dan bilaghunnah", "Iqlab dan ikhfa'", "Hukum mim mati", "Mad thabi'i",
      "Mad far'i: wajib muttasil", "Hadits tentang menuntut ilmu", "Ulangan harian dan pembahasan", "Ulangan Tengah Semester", "Surah Al-Ma'un: makna dan kandungan",
      "Peduli pada anak yatim", "Hadits tentang kasih sayang", "Surah Al-Humazah", "Larangan mencela dan mengumpat", "Hadits tentang menjaga lisan",
      "Praktik membaca tartil", "Rangkuman bab dan pembahasan", "Persiapan Ujian Akhir Semester", "Ujian Akhir Semester dan remedial",
    ],
    tugas: { 2: "Menulis contoh bacaan idzhar", 4: "Latihan hukum nun mati dan tanwin", 6: "Menandai hukum mim mati pada ayat pilihan", 8: "Terjemah dan hafalan hadits menuntut ilmu", 11: "Ringkasan Surah Al-Ma'un", 13: "Refleksi: peduli anak yatim", 15: "Menandai hukum tajwid Surah Al-Humazah", 17: "Setoran bacaan tartil (tautan rekaman)" },
    tautan: { 2: "https://id.wikipedia.org/wiki/Tajwid" },
    bank: [
      [
        ["Hukum bacaan nun mati bertemu huruf ب adalah ...", ["Iqlab", "Idzhar", "Idgham", "Ikhfa'"], 0],
        ["Huruf idzhar halqi berjumlah ...", ["6", "4", "15", "5"], 0],
        ["Mad yang panjangnya 2 harakat disebut mad ...", ["Thabi'i", "Wajib muttasil", "Jaiz munfasil", "Lazim"], 0],
        ["Dengung pada idgham bighunnah ditahan sekitar ...", ["2 harakat", "4 harakat", "6 harakat", "1 harakat"], 0],
        ["Sebutkan huruf-huruf idzhar halqi dan satu contoh bacaannya.", null, "Huruf idzhar halqi: hamzah, ha, 'ain, ha, ghain, kha. Contoh: مَنْ آمَنَ."],
      ],
      [
        ["Mim mati bertemu huruf ب dibaca ...", ["Ikhfa' syafawi", "Idzhar syafawi", "Idgham mimi", "Iqlab"], 0],
        ["Mad wajib muttasil terjadi jika mad thabi'i bertemu hamzah dalam ...", ["Satu kata", "Dua kata", "Satu ayat", "Satu surah"], 0],
        ["Sebelum membaca Al-Qur'an kita dianjurkan membaca ...", ["Ta'awudz", "Hamdalah saja", "Salam", "Syahadat"], 0],
        ["Hadits \"Menuntut ilmu itu wajib bagi setiap muslim\" menunjukkan pentingnya ...", ["Belajar", "Berdagang", "Berolahraga", "Berwisata"], 0],
        ["Jelaskan mengapa kita harus menjaga adab ketika membaca Al-Qur'an.", null, "Karena Al-Qur'an adalah kalam Allah yang mulia, sehingga harus dibaca dengan suci, tenang, dan penuh hormat."],
      ],
      [
        ["Surah Al-Ma'un menyebut orang yang mendustakan agama adalah yang ...", ["Menghardik anak yatim", "Rajin berinfak", "Rajin belajar", "Menolong tetangga"], 0],
        ["Jumlah ayat Surah Al-Ma'un adalah ...", ["7", "5", "9", "11"], 0],
        ["Surah Al-Humazah berisi ancaman bagi ...", ["Pengumpat dan pencela", "Penolong", "Pemaaf", "Penyabar"], 0],
        ["Hadits \"berkata baik atau diam\" mengajarkan kita untuk ...", ["Menjaga lisan", "Menjaga makanan", "Menjaga waktu", "Menjaga harta"], 0],
        ["Bagaimana sikapmu terhadap anak yatim sesuai pesan Surah Al-Ma'un?", null, "Saya akan menyayangi dan membantu anak yatim, tidak menghardik mereka, dan mengajak teman ikut berbagi."],
      ],
    ],
  },
];

// ---------------------------------------------------------------
// Akun. Nama pengguna akun lama (docs/AKUN-UJI.md) dipertahankan.
// ---------------------------------------------------------------
export const ADMIN = [
  { username: "superadmin", nama: "Kepala Sekolah", super: true, hp: "6281260010001" },
  { username: "admin", nama: "Admin Tata Usaha", hp: "6281260010002" },
  { username: "admin.kurikulum", nama: "Admin Kurikulum", hp: "6281260010003" },
];

// mengampu: [kodeMapel, kelas] ; wali: kelas yang diwalikan; tahfiz: kelas yang dibina
export const GURU = [
  { username: "hendra.saputra", nama: "Ustad Hendra Saputra", nip: "198703122014", jk: "L", wali: "VIII-A", tahfiz: ["VIII-A"] },
  { username: "rahmi.fitria", nama: "Ustazah Rahmi Fitria", nip: "199105082016", jk: "P", wali: "VIII-B", tahfiz: [] },
  { username: "fauzan.akbar", nama: "Ustad Fauzan Akbar", nip: "198911232015", jk: "L", tahfiz: ["VIII-B"] },
  { username: "nurhayati.ismail", nama: "Ustazah Nurhayati Ismail", nip: "199202142017", jk: "P", tahfiz: [] },
  { username: "marzuki.daud", nama: "Ustad Marzuki Daud", nip: "198508302012", jk: "L", tahfiz: [] },
  { username: "mutia.rahmah", nama: "Ustazah Mutia Rahmah", nip: "199307192018", jk: "P", tahfiz: ["VIII-A", "VIII-B"] },
];

// [kodeMapel, kelas, usernameGuru]
export const PENGAMPU = [
  ["IPA", "VIII-A", "hendra.saputra"], ["IPA", "VIII-B", "hendra.saputra"],
  ["MTK", "VIII-A", "rahmi.fitria"], ["MTK", "VIII-B", "rahmi.fitria"], ["BARAB", "VIII-A", "rahmi.fitria"],
  ["BIND", "VIII-A", "fauzan.akbar"], ["BIND", "VIII-B", "fauzan.akbar"], ["PKN", "VIII-A", "fauzan.akbar"],
  ["BING", "VIII-A", "nurhayati.ismail"], ["BING", "VIII-B", "nurhayati.ismail"],
  ["IPS", "VIII-A", "marzuki.daud"], ["IPS", "VIII-B", "marzuki.daud"], ["PKN", "VIII-B", "marzuki.daud"],
  ["QH", "VIII-A", "mutia.rahmah"], ["QH", "VIII-B", "mutia.rahmah"], ["BARAB", "VIII-B", "mutia.rahmah"],
];

// [username, nama, jk]. Enam pertama tiap kelas adalah akun lama.
export const SISWA = {
  "VIII-A": [
    ["rizki.maulana", "Rizki Maulana", "L"], ["cut.aisyah", "Cut Nyak Aisyah", "P"], ["teuku.fadhil", "Teuku Fadhil", "L"],
    ["nurul.hidayah", "Nurul Hidayah", "P"], ["muhammad.iqbal", "Muhammad Iqbal", "L"], ["cut.intan", "Cut Intan Sari", "P"],
    ["muhammad.rafli", "Muhammad Rafli", "L"], ["cut.sarah", "Cut Sarah Maulida", "P"], ["teuku.alfarizi", "Teuku Alfarizi", "L"],
    ["nadia.khairunnisa", "Nadia Khairunnisa", "P"], ["fachrul.razi", "Fachrul Razi", "L"], ["safira.ramadhani", "Safira Ramadhani", "P"],
    ["aulia.rahman", "Aulia Rahman", "L"], ["keumala.dewi", "Keumala Dewi", "P"], ["ilham.syahputra", "Ilham Syahputra", "L"],
    ["mutia.zahara", "Mutia Zahara", "P"], ["rayhan.fadilla", "Rayhan Fadilla", "L"], ["salsabila.anwar", "Salsabila Anwar", "P"],
    ["ridwan.hakim", "Ridwan Hakim", "L"], ["cut.nabila", "Cut Nabila Zulfa", "P"],
  ],
  "VIII-B": [
    ["syahrul.ramadhan", "Syahrul Ramadhan", "L"], ["putri.nabila", "Putri Nabila", "P"], ["teuku.raihan", "Teuku Raihan", "L"],
    ["zahra.humaira", "Zahra Humaira", "P"], ["farhan.alfarisi", "Farhan Alfarisi", "L"], ["dara.salsabila", "Dara Salsabila", "P"],
    ["ananda.pratama", "Ananda Pratama", "L"], ["cut.rizka", "Cut Rizka Amelia", "P"], ["teuku.habibi", "Teuku Habibi", "L"],
    ["maulida.sari", "Maulida Sari", "P"], ["zulfahmi.akbar", "Zulfahmi Akbar", "L"], ["nurul.fajri", "Nurul Fajri", "P"],
    ["reza.maulana", "Reza Maulana", "L"], ["shafa.aulia", "Shafa Aulia", "P"], ["iqbal.ramadhan", "Iqbal Ramadhan", "L"],
    ["cut.zahratul", "Cut Zahratul Jannah", "P"], ["rafiq.hidayat", "Rafiq Hidayat", "L"], ["nur.azizah", "Nur Azizah", "P"],
    ["fakhrul.islam", "Fakhrul Islam", "L"], ["rahmatul.husna", "Rahmatul Husna", "P"],
  ],
};

export const NAMA_AYAH = ["Maulana Ibrahim", "Teuku Hamdan", "Zulkifli", "Rahmat Hidayat", "Syamsul Bahri", "Abdullah Yusuf", "Nasruddin", "Hasballah", "Ridwan Ali", "Muzakir", "Ibrahim Daud", "Amiruddin", "Saifullah", "Khairul Anwar", "Jamaluddin", "Marzuki Ali", "Husaini", "Fakhrurrazi", "Sulaiman", "Bustami"];
export const NAMA_IBU = ["Cut Meutia", "Rosmawati", "Nurhayati", "Salmiah", "Fatimah", "Rohani", "Cut Zahara", "Mariana", "Halimah", "Kamariah", "Nurlaila", "Sri Wahyuni", "Zubaidah", "Hasnah", "Rahmawati", "Yusniar", "Nilawati", "Erliana", "Ramlah", "Siti Aminah"];

// Urutan surah yang dihafal (Juz 30 dari belakang). Jumlah ayat dibaca dari tabel surah.
export const URUTAN_SURAH = [114, 113, 112, 111, 110, 109, 108, 107, 106, 105, 104, 103, 102, 101, 100, 99, 98, 97, 96, 95, 94, 93];

export const CATATAN_WALI = {
  tinggi: [
    "{n} aktif bertanya di kelas dan rutin mengumpulkan tugas tepat waktu. Hafalannya terus bertambah. Pertahankan dan bantu teman yang masih kesulitan.",
    "Prestasi {n} stabil di semua mapel. Mohon tetap didampingi agar semangat belajarnya terjaga menjelang ujian akhir semester.",
    "{n} termasuk siswa yang tertib dan bertanggung jawab. Kualitas tugasnya baik dan kehadirannya hampir selalu penuh.",
  ],
  sedang: [
    "{n} sudah cukup baik dalam mengikuti pelajaran. Beberapa tugas masih dikumpulkan mendekati tenggat, mohon dibantu mengatur waktu belajar di rumah.",
    "{n} menunjukkan perkembangan yang baik sejak awal semester. Perlu lebih teliti saat mengerjakan soal hitungan dan membaca ulang jawaban.",
    "Kehadiran dan sikap {n} di kelas baik. Nilai akan lebih meningkat bila latihan di rumah lebih rutin, terutama untuk mapel yang dirasa sulit.",
  ],
  rendah: [
    "{n} masih perlu pendampingan: ada beberapa tugas yang belum dikumpulkan. Mohon orang tua membantu mengingatkan tenggat dan memantau belajar di rumah.",
    "{n} sebenarnya mampu, tetapi kurang konsisten mengumpulkan tugas dan beberapa kali tidak hadir. Wali kelas akan berkomunikasi lebih intens dengan orang tua.",
    "Nilai {n} perlu ditingkatkan. Disarankan mengikuti pelajaran tambahan dan mengulang materi yang tertinggal sebelum ujian akhir semester.",
  ],
};

export const UMPAN_BALIK = {
  tinggi: ["Bagus, rapi dan lengkap. Pertahankan.", "Jawabanmu tepat dan penjelasannya runtut. Lanjutkan.", "Sangat baik. Penulisannya rapi dan sesuai petunjuk.", "Hasilnya memuaskan, tinggal tambah contoh agar makin kuat."],
  sedang: ["Sudah baik, perhatikan lagi kerapian penulisan.", "Sebagian besar sudah benar. Periksa lagi bagian yang kurang lengkap.", "Cukup baik, tetapi penjelasannya masih bisa diperdalam.", "Sudah sesuai petunjuk, tambahkan contoh pada bagian akhir."],
  rendah: ["Masih ada bagian yang kurang, pelajari lagi materinya ya.", "Banyak bagian yang belum sesuai petunjuk. Silakan konsultasi dengan guru.", "Jawaban belum lengkap. Coba baca ulang materi minggu ini.", "Perlu diperbaiki, terutama pada langkah penyelesaian."],
};

export const JAWABAN_TEKS = [
  "Saya sudah mengerjakan tugas ini di buku catatan. Bagian yang paling sulit adalah menyimpulkan hasilnya, tetapi setelah membaca ulang materi saya bisa memahaminya.",
  "Hasil pekerjaan saya: saya membaca materi minggu ini, lalu menulis ringkasan dengan bahasa sendiri dan mengerjakan contoh soal yang diberikan guru.",
  "Menurut saya materi ini penting karena sering kita temui dalam kehidupan sehari-hari. Saya sudah mencoba menjelaskannya kepada adik di rumah.",
  "Saya mengerjakan tugas ini bersama membaca buku paket halaman yang ditunjuk. Jawaban lengkap sudah saya tulis rapi dan saya kirim dalam bentuk teks.",
];
