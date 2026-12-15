# Project001 Planner · PWA

Buka ikon awan atau Pengaturan → Penyimpanan. Pilih mode lalu aktifkan. Di Chrome atau Edge, gunakan menu instal aplikasi. Tombol Instal Planner juga muncul jika browser menawarkan pemasangan. Buka sekali saat online dan tunggu sampai aset selesai diunduh sebelum memakai mode pesawat.

| Mode | Lokasi utama | Saat terhubung |
|---|---|---|
| Perangkat ini | Penyimpanan browser | Tidak ada sinkronisasi data Planner |
| Google Drive | data.json | Drive, Sheets dan integrasi Calendar bawaan |
| Supabase | planner_documents | Dokumen per akun, revisi dan Realtime |
| Hybrid | Supabase | Cadangan JSON terbaru di folder project001-Planner Backups di Drive |

## Pendaftaran publik

Buka [Daftar atau masuk](https://nicholasdewasatria.github.io/project001-planner-app/?daftar=1) dan pilih **Lanjutkan dengan Google**. Login pertama membuat akun Supabase melalui Google Identity Services. Periksa email akun lalu pilih **Aktifkan** jika ingin mengirim dokumen perangkat ke akun itu. Untuk membuka data dari perangkat lain, masuk dengan Google yang sama dan pilih **Pakai cloud** bila diminta. Pilihan **Pakai perangkat** mengganti isi cloud.

Login Google untuk akun Planner tidak meminta izin Drive dan Kalender. Koneksi Google Drive masih terpisah. Mode Hybrid memerlukan izin Drive yang masih aktif. Hubungkan kembali jika sesi Google berakhir. Formulir kata sandi hanya untuk akun email yang sudah ada. Pendaftaran Google tidak memerlukan email konfirmasi dari SMTP Supabase.

Untuk hosting lain, daftarkan origin HTTPS di Google Identity Services. Gunakan ID klien web yang sama pada G_CLIENT di index.html dan penyedia Google di Supabase Auth. Biarkan pemeriksaan nonce aktif. Jangan menaruh client secret di GitHub Pages.

## Pindah dari Drive

1. Selesaikan sinkronisasi Google pada perangkat yang memuat data terbaru. Ekspor cadangan lewat Pengaturan → Data. Simpan secara pribadi, karena bisa memuat keuangan dan catatan.
2. Masuk ke Supabase. Pilih Supabase atau Hybrid dan pastikan alamat akun tujuan benar sebelum mengaktifkan. Jika cloud kosong, Planner mengirim isi lokal, termasuk coretan dan pengaturan yang ikut dalam data.json.
3. Jika dua salinan berbeda, gunakan Unduh keduanya. Periksa salinan sebelum memilih Pakai cloud atau Pakai perangkat. Pilihan mengganti seluruh dokumen. Pada perangkat kedua yang kosong pilih Pakai cloud.
4. Periksa jumlah tugas, catatan dan transaksi di kedua perangkat. Cadangan Hybrid terpisah dari data.json lama. Untuk memulihkan cadangan, pilih mode lokal dan impor JSON melalui Pengaturan → Data.
5. Keluar dari akun menghentikan sinkronisasi. Salinan lokal tetap ada. Hindari penggunaan di browser bersama. Gunakan satu tab untuk mengedit. Jangan hapus data situs sebelum ekspor atau sinkronisasi.

## Batas versi ini

- Satu dokumen JSON untuk seluruh modul, termasuk gambar yang tersimpan dalam dokumen. Perubahan mengirim dokumen lengkap. Perhatikan kuota browser, ukuran gambar dan bandwidth.
- Saat aplikasi terbuka, perubahan dikirim setelah jeda singkat. Saat dibuka kembali atau tersambung lagi, Planner memeriksa versi. Dokumen yang berbeda pada kedua sisi memerlukan keputusan pengguna. Tidak ada penggabungan per tugas.
- Google Calendar dan Sheets mengikuti mode Google Drive. Hybrid hanya menambahkan salinan Drive. Fitur widget native dan APK di luar versi PWA.

## Memindahkan backend

Jalankan schema.sql sekali pada proyek Supabase baru dengan Auth dan Realtime. Ganti URL proyek dan publishable key pada storage.js, lalu sesuaikan URL situs di pengaturan Auth. Hanya gunakan kunci publik di browser. Jangan unggah cadangan pengguna ke Git. Untuk pindah akun, gunakan ekspor dan impor di mode lokal. Perpindahan layanan Auth atau seluruh akun sekaligus memerlukan migrasi tersendiri.

## Menjalankan dan menguji

Untuk pratinjau lokal, jalankan `node preview.cjs` dan buka http://127.0.0.1:4173/. Sajikan berkas statis lewat HTTPS atau localhost. Saat merilis perubahan aset, ganti versi CACHE di sw.js. SDK browser dalam vendor berasal dari paket @supabase/supabase-js versi 2.120.0 (UMD), dengan lisensi terlampir.

Jalankan dari root repo dengan Node dan Chrome. Setel CHROME_PATH ke lokasi Chrome atau sediakan Chromium Playwright.

```sh
npm install --no-save --package-lock=false playwright-core@1.56.1
node tests/pwa.cjs
```

Tes menggunakan profil sementara. Tes offline menjalankan service worker asli. Skenario multi-perangkat memakai transport Supabase dan Google Drive simulasi. Tes ini tidak mengirim data pengguna ke cloud.

## Cloudflare Pages

Alamat publik masih menunggu persetujuan pemilik, termasuk subdomain pages.dev.
Setelah perubahan ini tersedia di GitHub dan alamat disetujui, gunakan integrasi Git dengan cabang produksi main, preset None, direktori kerja di root repo, perintah build `node build-pages.cjs` dan direktori hasil `dist`. Jangan memasukkan service role atau secret OAuth ke build.

Uji hasil build dengan `(cd dist && node ../tests/pwa.cjs)` setelah menyiapkan Chromium dan playwright-core. Bila build menemukan berkas tambahan di dist, periksa isinya dan pindahkan berkas tersebut sebelum mengulang build.

Saat pindah alamat, ekspor data lokal dari situs lama terlebih dahulu karena penyimpanan browser terpisah untuk tiap origin. Tambahkan origin HTTPS baru di Google OAuth, sesuaikan URL situs di Supabase Auth saat beralih, lalu uji login, sinkronisasi dan mode offline sebelum menonaktifkan alamat lama.
