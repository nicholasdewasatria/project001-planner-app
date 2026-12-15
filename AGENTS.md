# Project001 Planner

Baca README.md dan cek git status sebelum bekerja. Gunakan bahasa Indonesia untuk laporan kecuali diminta lain. Chat cloud memakai checkout GitHub, jadi rujuk berkas dan riwayat commit untuk konteks terbaru.

## Aplikasi

- Prioritas utama PWA di HP dan desktop. Pertahankan desain gelap minimalis, teks netral, garis tipis dan aksen seperlunya. Hindari teks berwarna di atas panel berwarna senada.
- index.html berisi antarmuka dan logika utama. storage.js dan storage.css mengatur pilihan penyimpanan. Pertahankan mode lokal, Drive, Supabase dan Hybrid, termasuk pemulihan konflik setelah offline.
- Pertahankan akses per akun pada planner_documents di schema.sql. Gunakan data uji. Jangan memasukkan token, rahasia OAuth, service role atau hasil ekspor pengguna ke repositori.
- Situs statis di GitHub Pages memakai subdirektori /project001-planner-app/. Gunakan jalur relatif. Perbarui versi cache sw.js bila aset aplikasi berubah. Pemilihan alamat Cloudflare Pages masih terbuka.

## Pemeriksaan

- Jalankan node --check storage.js dan node --check sw.js. Gunakan node preview.cjs untuk pratinjau.
- Untuk perubahan aplikasi jalankan node tests/pwa.cjs dengan playwright-core dan Chromium. Atur CHROME_PATH bila memakai browser sistem. Periksa tampilan HP dan mode offline.
- Bedakan hasil simulasi dari login Google nyata dan sinkronisasi antarperangkat. Laporkan pengujian yang belum dijalankan.
