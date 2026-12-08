/* ==================================================================
   UBAH ISI WEBSITE DI FILE INI SAJA
   ------------------------------------------------------------------
   - Ganti teks di antara tanda kutip "...".
   - Poin ditulis tanpa titik/koma: 1250 (bukan 1.250).
   - Simpan, lalu deploy ulang ke Vercel (lihat README.md).
   ================================================================== */

window.SELAMAT = {
  // Nama rekan yang meraih poin terbanyak
  nama: "Falin",

  // Total poin
  poin: 5,

  // Gelar / kategori penghargaan
  gelar: "Peraih Poin Terbanyak",

  // Periode penilaian (tampil di pojok kanan atas dan di piagam)
  periode: "Periode 2026",

  // Teks kecil di pojok kiri atas, misalnya nama tim atau divisi
  labelAtas: "Apresiasi Tim",

  // Penanda tangan piagam
  dari: "Seluruh Tim",

  // Kota & tanggal di piagam (kota boleh dikosongkan: "")
  kota: "",
  tanggal: "7 Desember 2026",

  // Pesan utama di piagam. Pakai \n untuk pindah baris.
  pesan:
    "Terima kasih atas dedikasi, konsistensi, dan semangat yang tak pernah padam. " +
    "Pencapaianmu menjadi inspirasi bagi kami semua. Terus melangkah, terus bersinar!",

  // Foto (opsional). Simpan file di folder assets, lalu isi misalnya "assets/foto.jpg"
  foto: "",

  // Doa & harapan, tampil sebagai papan "ema" (papan doa di kuil Jepang).
  // Boleh ditambah atau dikurangi. jp & romaji opsional.
  // Isi "dari" dengan nama rekan yang memberi ucapan (opsional).
  harapan: [
    {
      jp: "ますますのご活躍を",
      romaji: "masumasu no go-katsuyaku o",
      teks: "Semoga makin sukses dan terus bersinar di setiap langkah.",
      dari: "",
    },
    {
      jp: "健康第一",
      romaji: "kenkō daiichi",
      teks: "Sehat selalu, karena kesehatan adalah poin yang paling berharga.",
      dari: "",
    },
    {
      jp: "初心忘るべからず",
      romaji: "shoshin wasuru bekarazu",
      teks: "Tetap rendah hati dan haus belajar, seperti di hari pertama.",
      dari: "",
    },
    {
      jp: "七転び八起き",
      romaji: "nanakorobi yaoki",
      teks: "Jatuh tujuh kali, bangkit delapan kali. Pantang menyerah!",
      dari: "",
    },
    {
      jp: "苦あれば楽あり",
      romaji: "ku areba raku ari",
      teks: "Berakit-rakit ke hulu, berenang-renang ke tepian. Kerja kerasmu kini berbuah manis.",
      dari: "",
    },
    {
      jp: "一期一会",
      romaji: "ichigo ichie",
      teks: "Setiap momen bekerja bersamamu itu berharga. Terima kasih sudah jadi rekan yang luar biasa.",
      dari: "",
    },
  ],

  // Gacha keberuntungan di bagian bawah halaman: satu putaran per perangkat.
  // Setiap baris = satu kapsul, peluangnya sama. Kosongkan ([]) untuk menyembunyikan gacha.
  // jenis: "hadiah", "zonk", atau karya seni "fuji", "omikuji", "daruma".
  gacha: [
    { jenis: "hadiah", label: "Rp5.000" },
    { jenis: "zonk", label: "Zonk" },
    { jenis: "zonk", label: "Zonk" },
    { jenis: "fuji", label: "Lukisan \"Fuji Senja\"" },
    { jenis: "omikuji", label: "Omikuji 大吉" },
    { jenis: "daruma", label: "Daruma penyemangat" },
  ],
};
