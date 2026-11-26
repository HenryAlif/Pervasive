# BAB 7 — PENGUJIAN DAN HASIL

Bab ini hanya melaporkan **hasil yang sudah diperoleh**. Pengujian yang belum dilaksanakan ditandai, bukan diisi dengan hasil yang diharapkan.

## 7.1 Metode

Pengujian dibagi tiga:

1. **Pengujian otomatis** pada fungsi murni (logika aturan, pemilihan alarm, pembentukan sparkline): 19 kasus uji, dijalankan dengan `npm test`.
2. **Pengujian layout** pada aplikasi yang berjalan: pengukuran posisi dan lebar elemen dengan browser headless pada lima lebar layar.
3. **Pengujian skenario** berdasarkan test plan (TESTPLAN.md, turunan DESC 6.1): TC-01 s.d. TC-08.

## 7.2 Hasil Pengujian Otomatis

| Berkas uji | Jumlah kasus | Hasil |
|---|---|---|
| `rules.test.mjs` (aturan R-01 s.d. R-04) | 6 | Lulus |
| `alarms.test.mjs` (seleksi alarm) | 6 | Lulus |
| `sparkline.test.mjs` (pembentukan grafik) | 7 | Lulus |
| **Total** | **19** | **19 lulus, 0 gagal** |

Kasus batas yang diuji secara eksplisit: 55.0 °C dan 70.0 °C (tepat di batas, masih level bawah); 2.8 dan 4.5 mm/s; 0.8 A dengan 0.3 bar; 10 detik tepat.

> [ISI OLEH HENRY] Lampirkan keluaran `npm test` (screenshot atau salin teks) sebagai bukti.

## 7.3 Hasil Pengukuran Layout

Pengukuran pada lebar 420, 768, 900, 1100, dan 1400 px:

- Tidak ada elemen yang melebihi lebar layar (tidak ada gulir horizontal) pada semua lebar.
- Kolom KPI pada Dashboard dan panel Recent Alarms memiliki tepi kiri dan lebar yang sama pada setiap lebar.
- Label status KPI (TOTAL, NORMAL, WARNING, CRITICAL) tidak terpotong setelah penyesuaian ukuran pada lebar tablet.
- Halaman detail: grafik tren selebar konten (320 px tinggi) pada lebar desktop; satu kolom pada lebar di bawah 1050 px.

## 7.4 Hasil Skenario (berdasarkan TESTPLAN)

| TC | Skenario | Hasil | Status |
|---|---|---|---|
| TC-01 | Operasi normal | Kartu P-101 berstatus Normal (hijau); gauge suhu 42.5 °C berada di zona normal dan berlabel Physical Sensor. **Grafik real-time tidak diuji:** data statis. | Sebagian |
| TC-02 | Overheating | Tidak diuji: tidak ada sensor atau simulator. | Belum diuji |
| TC-03 | Abnormal vibration | Tidak diuji: tidak ada sensor atau simulator. | Belum diuji |
| TC-04 | Dry-running | Tidak diuji pada aliran data. Kombinasi R-03 **diuji sebagai fungsi** (bagian 7.2). | Belum diuji (fungsi lulus) |
| TC-05 | Koneksi putus | Tidak diuji: tidak ada perangkat yang dapat diputus. | Belum diuji |
| TC-06 | Pemulihan jaringan | Tidak diuji: tidak ada perangkat. | Belum diuji |
| TC-07 | Acknowledgment | Alarm yang diakui menampilkan nama operator dan waktu; tombol menjadi nonaktif; status tetap setelah halaman dimuat ulang (dibaca dari daftar alarm). | **Lulus** |
| TC-08 | Akses dari perangkat lain | Layout responsif pada lebar 420 px (perangkat kecil) dan 1400 px (desktop). Akses dari perangkat lain dalam jaringan yang sama diuji melalui `npm run dev:lan`. **Sinkronisasi real-time tidak diuji:** tidak ada mekanisme push, sehingga perubahan antar-perangkat baru terlihat setelah muat ulang. | Sebagian |

> [ISI OLEH HENRY] Untuk TC-02 s.d. TC-06, isi lembar bukti di `UAS/LAPORAN/evidence/` setelah pengujian dilakukan dengan perangkat keras. Jangan mengisi hasil yang belum diukur.

## 7.5 Ringkasan

Dari delapan skenario, **dua lulus penuh** (TC-07 dan pengukuran layout TC-08 untuk tampilan), **dua sebagian** (TC-01, TC-08 sinkronisasi), dan **empat belum diuji** (TC-02 s.d. TC-06 yang bergantung pada perangkat keras). Logika aturan lulus pada pengujian fungsi, tetapi belum dibuktikan pada aliran data.
