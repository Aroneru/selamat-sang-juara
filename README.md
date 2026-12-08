# Selamat, Sang Juara! · おめでとう

Website ucapan selamat satu halaman untuk rekan peraih poin terbanyak, dengan nuansa **Indonesia × Jepang**: batik kawung, awan mega mendung, ombak seigaiha, kertas washi, stempel hanko, papan doa ema, dan mesin gacha keberuntungan di bagian bawah.

- **Halaman:** <https://selamat-siapapunitu.vercel.app>
- **Dashboard admin:** <https://selamat-siapapunitu.vercel.app/admin> (sengaja tidak ada tombol menuju ke sana)

Halaman dibuat dengan HTML, CSS, dan JavaScript biasa, tanpa proses build. Dashboard memakai Vercel Functions dan Vercel Blob. Semuanya muat di paket gratis **Vercel Hobby**.

---

## 1. Ubah isi lewat dashboard (disarankan)

1. Buka `/admin`, lalu masukkan kata sandi admin.
2. Ubah isian: penerima dan poin, detail piagam, pesan, foto, harapan di papan ema, dan kapsul gacha.
3. Tekan **Simpan** (atau Ctrl+S). Tautan **Lihat hasilnya** langsung menampilkan versi terbaru.

Hal yang perlu diketahui:

- **Tidak perlu deploy ulang.** Pengunjung lain melihat perubahan paling lambat sekitar 1 menit, karena halaman disimpan sebentar di CDN agar cepat dan hemat kuota.
- **Foto** otomatis diperkecil (sisi terpanjang 800 px) sebelum diunggah. Format JPG, PNG, atau WebP, maksimal 4 MB. Foto lama yang tidak dipakai lagi dihapus otomatis.
- **Dua tab sekaligus:** jika dashboard dibuka di dua tab atau perangkat dan keduanya menyimpan, tab yang menyimpan belakangan diminta memuat ulang dulu. Dengan begitu tidak ada isian yang tertimpa diam-diam.
- **Kembalikan ke isi bawaan** menghapus semua isi dari dashboard, termasuk foto. Halaman kembali memakai `js/config.js`.
- Kata sandi hanya disimpan di tab browser yang sedang terbuka. Tekan **Keluar** jika memakai komputer bersama.

### Kata sandi admin

Kata sandi disimpan sebagai *environment variable* `ADMIN_PASSWORD` di Vercel, bukan di kode. Jadi kode boleh dibagikan tanpa membocorkan kata sandi. Panjangnya minimal 8 karakter.

Untuk menggantinya, jalankan di folder ini:

```bash
npx vercel env update ADMIN_PASSWORD   # ketik kata sandi baru saat diminta
npx vercel deploy --prod               # kata sandi baru berlaku setelah deploy ulang
```

Bisa juga lewat situs Vercel: proyek **selamat-falin** → **Settings → Environment Variables** → `ADMIN_PASSWORD` → **Edit**. Setelah itu buka **Deployments**, pilih deployment teratas, lalu **Redeploy**.

Kalau kata sandi salah dimasukkan, server sengaja menunggu sebentar sebelum menjawab agar kata sandi sulit ditebak berulang-ulang.

## 2. Isi bawaan di `js/config.js`

`js/config.js` adalah isi cadangan. File ini dipakai jika belum ada isi yang disimpan dari dashboard, setelah dashboard di-reset, atau saat `index.html` dibuka langsung di komputer. Setelah mengubah file ini, deploy ulang (lihat bagian 5).

| Kolom | Isi | Contoh |
| --- | --- | --- |
| `nama` | Nama rekan yang diberi selamat | `"Rina Wulandari"` |
| `poin` | Total poin, **tanpa titik atau koma** | `1250` (tampil sebagai 1.250) |
| `gelar` | Nama penghargaan | `"Peraih Poin Terbanyak"` |
| `periode` | Periode penilaian | `"Periode 2026"` |
| `labelAtas` | Teks kecil di pojok kiri atas | `"Tim Sales Jakarta"` |
| `dari` | Penanda tangan piagam | `"Seluruh Tim"` |
| `kota`, `tanggal` | Tempat dan tanggal di piagam (`kota` boleh kosong) | `"Jakarta"`, `"7 Desember 2026"` |
| `pesan` | Pesan utama di piagam. Pakai `\n` untuk pindah baris | |
| `foto` | Opsional. Simpan foto di folder `assets`, lalu isi path-nya | `"assets/foto.jpg"` |
| `harapan` | Daftar doa dan harapan di papan ema. Boleh ditambah atau dikurangi | lihat contoh di file |
| `gacha` | Isi mesin gacha, maksimal 12 kapsul. Kosongkan (`[]`) untuk menyembunyikan gacha | lihat contoh di file |

Setiap item `harapan` punya empat isian: `teks` (wajib), lalu `jp`, `romaji`, dan `dari` (opsional). Isi `dari` dengan nama rekan yang memberi ucapan.

Setiap kapsul `gacha` punya `jenis` dan `label`:

- `"hadiah"`: hadiah. `label` wajib diisi, misalnya `"Rp5.000"`.
- `"zonk"`: belum beruntung.
- `"fuji"`, `"omikuji"`, `"daruma"`: karya seni yang digambar otomatis.

> **Penting:** tulis `poin: 1250`, bukan `poin: 1.250`. Bagi JavaScript, `1.250` artinya satu koma dua lima. Kalau terlanjur, halaman tetap mencoba membacanya sebagai 1.250.

Teks lain, seperti pepatah dan kalimat penutup, ada langsung di `index.html`. Warna utama ada di bagian `:root` di awal `css/style.css`.

## 3. Gacha keberuntungan

- **Isi bawaan:** 6 kapsul, yaitu Rp5.000, 2 zonk, dan 3 karya seni: lukisan *Fuji Senja*, kertas ramalan *Omikuji 大吉*, dan boneka penyemangat *Daruma*. Peluang tiap kapsul sama, 1 dari 6.
- **Satu putaran per perangkat.** Hasilnya tetap tampil saat halaman dibuka lagi.
- **Karya seni** digambar khusus untuk penerima, lengkap dengan nomor karya dan namanya, dan bisa diunduh sebagai PNG.
- **Hadiah:** pemenang diminta menyimpan tangkapan layar lalu menunjukkannya ke tim.
- **Memutar ulang:** mengubah daftar kapsul lalu menyimpan membuat semua orang bisa memutar lagi. Untuk mencoba ulang di perangkatmu sendiri saja, pakai tombol **Reset gacha di perangkat ini** di dashboard.

> Batas satu putaran disimpan di browser. Jadi ini permainan seru, bukan undian yang kebal akal-akalan: browser lain, perangkat lain, atau menghapus data browser memberi kesempatan baru.

## 4. Coba di komputer sendiri

Klik dua kali `index.html` untuk membukanya di browser. Cara ini memakai isi `js/config.js`, karena dashboard dan isi yang disimpan dari dashboard hanya berjalan di Vercel. Font diambil dari Google Fonts, jadi pastikan sedang terhubung ke internet.

Tombol **Bagikan** paling andal dicoba setelah situs online (https). Tombol ini membuka menu berbagi bawaan perangkat (WhatsApp, Telegram, dll.). Kalau browser tidak punya menu berbagi, tautan langsung disalin.

## 5. Deploy

Situs sudah terpasang di proyek Vercel **selamat-falin** (region Singapura). Perubahan lewat dashboard tidak perlu deploy. Setelah mengubah file (kode, tampilan, atau `js/config.js`), jalankan di folder ini:

```bash
npx vercel deploy --prod
```

### Memasang di proyek Vercel baru

1. Jalankan `npx vercel link`, lalu pilih atau buat proyek.
2. Di situs Vercel, buka proyek → **Storage** → **Create** → **Blob** (akses *Public*), lalu hubungkan ke proyek. Vercel otomatis menambahkan `BLOB_READ_WRITE_TOKEN`.
3. Tambahkan kata sandi admin: `npx vercel env add ADMIN_PASSWORD production --sensitive`.
4. Jalankan `npx vercel deploy --prod`.

> Jangan unggah file `.env.local` dan folder `.vercel` ke mana pun, termasuk GitHub, karena isinya token rahasia. Keduanya sudah tercantum di `.gitignore` dan `.vercelignore`.

## 6. Pratinjau tautan

`og:image` di `index.html` sudah memakai alamat lengkap `https://selamat-siapapunitu.vercel.app/assets/og-image.jpg`, sehingga gambar pratinjau muncul saat tautan dibagikan di WhatsApp, Telegram, atau Slack. Jika domain berubah, ganti alamat itu lalu deploy ulang.

Judul dan deskripsi pratinjau (`og:title`, `og:description`) juga ada di `<head>` `index.html`. Isinya sengaja dibuat umum, tapi boleh diganti, misalnya dengan menambahkan nama rekan.

> WhatsApp menyimpan pratinjau lama cukup lama. Kalau gambar belum berubah, coba bagikan tautan dengan tambahan `?v=2` di belakangnya.

## Isi halaman

- **Intro pintu shoji.** Ketuk segel 開 untuk membuka. Kertas konfeti (kamifubuki) berhamburan.
- **Matahari & ombak.** Poin dihitung naik di dalam matahari. Ketuk matahari untuk konfeti tambahan.
- **Pepatah.** *Sedikit demi sedikit, lama-lama menjadi bukit* (塵も積もれば山となる), digambarkan sebagai gunung dari titik-titik.
- **Piagam penghargaan** dengan bingkai kawung, latar seigaiha, dan stempel hanko 祝.
- **Papan ema** berisi doa dan harapan dari tim. Ketuk papan untuk mengayunkannya.
- **Gacha keberuntungan.** Putar gagang mesin kapsul dan lihat kejutan yang keluar.
- **Penutup.** Ada tombol *Rayakan lagi* dan *Bagikan*.

Aksesibilitas: halaman bisa dipakai dengan keyboard, dan hasil gacha dibacakan oleh pembaca layar. Tombol **Jeda animasi** di pojok kanan bawah menghentikan kelopak dan awan. Jika perangkat diatur untuk *mengurangi gerakan* (reduce motion), animasi otomatis dibuat tenang.

## Struktur folder

```text
index.html        halaman utama
js/config.js      ← isi bawaan (cadangan jika belum ada isi dari dashboard)
js/app.js         logika halaman
js/gacha.js       mesin gacha dan karya seni generatif
css/style.css     tampilan
assets/           motif SVG, favicon, gambar pratinjau og-image.jpg
admin/            dashboard /admin
api/              Vercel Functions: config (baca, simpan, reset isi) dan upload (foto)
package.json      dependensi @vercel/blob untuk folder api
vercel.json       pengaturan Vercel (region Singapura, header keamanan)
```
