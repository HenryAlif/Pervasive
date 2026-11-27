# BAB 5 — IMPLEMENTASI HARDWARE DAN SOFTWARE

Bab ini melaporkan **apa yang benar-benar diimplementasikan**. Setiap bagian diberi label status: ✅ berjalan dan diuji, 🟡 sebagian, ⏸ rancangan belum diimplementasikan.

## 5.1 Lingkungan Pengembangan

| Komponen | Versi / keterangan |
|---|---|
| Runtime | Node.js (LTS terbaru) |
| Build tool | Vite 5 |
| Framework UI | React 18, React Router 6 |
| Penyimpanan data | Berkas JSON (`server/db.json`) melalui plugin middleware Vite |
| Pengujian | `node:test` (tanpa dependensi tambahan) |
| Desain | Figma (lihat Lampiran A) |

## 5.2 Perangkat Lunak

### 5.2.1 Aplikasi HMI — ✅ berjalan

Aplikasi web satu halaman dengan enam rute (Bab 4.2). Seluruh halaman dapat dibuka dan dioperasikan dengan data demonstrasi.

Fitur yang diimplementasikan dan dapat diverifikasi di aplikasi:

- Autentikasi sederhana dengan tiga akun demonstrasi.
- Dashboard dengan KPI, kartu per mesin, dan sparkline yang dibuat dari data.
- Halaman detail dengan gauge tiga zona untuk parameter pompa dan label sumber data.
- Log alarm dengan tombol Acknowledge yang menyimpan nama operator dan waktu.
- Grafik tren dengan rentang waktu yang dapat dipilih dan garis threshold.
- Operasi CRUD untuk mesin dan akun pengguna.

### 5.2.2 Lapisan API — 🟡 sebagian

Plugin middleware menyediakan endpoint REST sederhana untuk `login`, `users`, `settings`, `equipment`, dan `alarms`. Batasannya dicatat jujur:

- **Ada:** daftar (`GET` tanpa id), tambah (`POST`), ubah sebagian (`PATCH`), hapus (`DELETE`).
- **Tidak ada:** `GET` satu item, autentikasi token, pembatasan akses per peran.
- Hanya aktif pada mode pengembangan (`npm run dev`); build produksi tidak menyertakan API.

### 5.2.3 Logika monitoring — 🟡 terhubung untuk pompa, sebagian

Aturan R-01 s.d. R-04 diimplementasikan sebagai fungsi murni di `src/utils/rules.js`: setiap fungsi menerima nilai dan mengembalikan level (NORMAL, WARNING, CRITICAL, atau ONLINE/STALE) beserta kode aturan. Fungsi ini diuji dengan 19 kasus uji (`npm test`), termasuk batas tepat 55.0 °C, 70.0 °C, 2.8 mm/s, 4.5 mm/s, dan 10 detik.

**Yang sudah terhubung:** status **P-101 (pompa)** dihitung dari nilainya di setiap tampilan: kartu Dashboard, KPI, badge, warna sparkline, dan halaman Detail (chip aturan yang terpicu). Fungsi di  memanggil aturan di  dan dites (29 tes lolos). Nilai pompa diubah lewat , dan nilai itu **manual**, bukan dari sensor.

**Yang belum:** (a) syarat durasi R-01 (≥ 3 s) dan R-02 (≥ 2 s), karena tidak ada deret waktu; (b) R-06 (komunikasi), karena belum ada waktu paket terakhir; (c) mesin non-pompa (G-01, CH-01, M-301, C-201, CV-02) tetap status manual, karena DESC hanya mendefinisikan aturan untuk pompa. Menyambungkan aliran sensor ke fungsi ini adalah pekerjaan di Bab 5.4.

### 5.2.4 Pengujian otomatis — ✅

Tiga berkas uji (`sparkline.test.mjs`, `alarms.test.mjs`, `rules.test.mjs`) berjumlah 19 kasus dan semuanya lulus. Pengujian mencakup fungsi murni; pengujian komponen dan halaman dilakukan secara manual (Bab 7).

## 5.3 Perangkat Keras — ⏸ rancangan

Perangkat keras (ESP32, sensor DS18B20, MPU6050, transduser tekanan, ACS712) **belum dirakit dan belum diuji** pada laporan ini.

> [ISI OLEH HENRY] Jika perangkat sudah dirakit: foto rangkaian, konfirmasi pin sesuai Bab 3.4, dan hasil pembacaan sensor pertama. Jika belum, bagian ini tetap ditulis sebagai rancangan.

## 5.4 Integrasi Perangkat Keras dan Perangkat Lunak — ⏸ belum ada

Jalur `ESP32 → MQTT → backend → HMI` (Bab 3.2) belum diimplementasikan. Aplikasi saat ini membaca berkas JSON, bukan data sensor. Ini adalah celah terbesar antara rancangan dan implementasi, dan harus dinyatakan dengan jelas kepada penguji.

Jika integrasi dilakukan kemudian, bagian ini akan memuat: skema topik MQTT yang diuji, latensi pengukuran end-to-end, dan perilaku saat koneksi putus dan pulih (TC-05 dan TC-06).
