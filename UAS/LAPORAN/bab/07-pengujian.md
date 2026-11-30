# BAB 7 — PENGUJIAN DAN HASIL

Bab ini hanya melaporkan **hasil yang sudah diperoleh**. Pengujian yang belum dilaksanakan ditandai, bukan diisi dengan hasil yang diharapkan. Seluruh pengujian skenario dalam bab ini memakai **simulator** (lihat 7.1); tidak ada pengujian dengan sensor fisik.

## 7.1 Metode

Pengujian dibagi empat:

1. **Pengujian otomatis** pada fungsi murni dan server: 92 tes (`npm test`) dan 38 tes server (`node --test server/*.test.mjs`).
2. **Pengujian hak akses** pada server yang berjalan, dengan token dari tiga akun.
3. **Pengujian skenario** berdasarkan TESTPLAN.md (turunan DESC 6.1), TC-01 s.d. TC-08.
4. **Pengujian layout** pada lebar layar 420 s.d. 1400 px dengan browser headless.

**Simulator.** Pembacaan dikirim ke broker MQTT tertanam (`iiot/pump01/telemetry`) dengan timestamp perangkat, lalu melewati jalur yang sama dengan perangkat sungguhan (Bab 5.4). Durasi R-01 dan R-02 diukur dari timestamp pembacaan, sehingga hasilnya tidak bergantung pada kecepatan skrip. Bukti mentah ada di `UAS/LAPORAN/evidence/`.

## 7.2 Hasil Pengujian Otomatis

| Berkas uji | Jumlah kasus | Hasil |
|---|---|---|
| Fungsi aturan, durasi, seleksi alarm, sparkline, simulasi, dan duration (`src/utils/*.test.mjs`) | 92 | Lulus |
| Engine, autentikasi, format pesan, Device Link, dan MQTT (`server/*.test.mjs`) | 38 | Lulus |

Kasus batas yang diuji secara eksplisit: 55.0 °C dan 70.0 °C (tepat di batas, masih level bawah); 2.99 dan 3.00 detik untuk R-01; 2.8 dan 4.5 mm/s; 0.8 A dengan 0.3 bar; 10 detik tepat untuk R-06; dan duplikasi alarm (satu alarm per aturan selama belum diakui).

## 7.3 Hasil Pengujian Hak Akses

Diuji pada server yang berjalan dengan tiga akun. Setiap permintaan dinilai oleh server dari token bertanda tangan, bukan dari header yang dikirim klien.

| Permintaan | Operator | Engineer | Management |
|---|---|---|---|
| Acknowledge alarm | 200 | (tidak diuji) | 403 |
| Tambah akun | 403 | 403 | (tidak diuji) |
| Device Link (`GET /device-link/state`) | 403 | 200 | 200 |
| Header `X-Technician-Id` tanpa token | 401 | 401 | 401 |
| Token yang diubah | 401 | 401 | 401 |

Hasil ini sesuai rancangan hak akses (Bab 2.1). Acknowledge yang diterima mencatat nama operator dari token, bukan nilai `ackBy` yang dikirim klien.

**Dua peran bersamaan.** Dua profil browser terpisah masuk bersamaan, satu sebagai Operator dan satu sebagai Management. Masing-masing tetap masuk dan menampilkan perannya sendiri. Operator dialihkan dari Functional Test dan Device Link; Management bisa membukanya. Bukti: `evidence/tc08-peran-*.png`.

## 7.4 Hasil Pengukuran Layout

Setiap halaman (8 halaman) diukur pada enam lebar layar: 420, 768, 900, 1100, 1280, dan 1400 px. Ukuran yang dicatat adalah selisih lebar konten dan lebar layar (gulir horizontal).

- **48 kombinasi** halaman × lebar diuji; **0** kombinasi memiliki gulir horizontal.
- Kolom KPI pada Dashboard dan panel Recent Alarms memiliki tepi kiri dan lebar yang sama pada setiap lebar (pengukuran sebelumnya).
- Halaman detail: grafik tren selebar konten pada lebar desktop; satu kolom pada lebar di bawah 1050 px.

Pengukuran ini hanya memeriksa gulir horizontal dan tidak menilai keterbacaan atau keselarasan visual. Penilaian tersebut ada di Bab 4 dan Bab 8.

## 7.5 Hasil Skenario (berdasarkan TESTPLAN)

Waktu sensor adalah waktu pada timestamp pembacaan. Waktu respons adalah selisih antara pembacaan pertama yang melewati ambang dan saat status berubah.

| TC | Skenario | Hasil terukur | Status |
|---|---|---|---|
| TC-01 | Operasi normal | Status P-101 Normal pada nilai 42.5 °C; tidak ada alarm. | Lulus (simulator) |
| TC-02 | Overheating | 60 °C selama 0–2.5 s: Normal. Pada 3.5 s: **Warning**, alarm R-01. 75 °C selama 0–1.5 s: Normal. Pada 2.5 s: **Critical**, alarm R-02. | Lulus (simulator) |
| TC-03 | Getaran | 5.0 mm/s: **Critical** seketika, alarm R-04. R-03 (2.8–4.5 mm/s) **belum diuji**. | Sebagian |
| TC-04 | Dry-running | 1.0 A dan 0.2 bar: **Critical** seketika, alarm R-05. | Lulus (simulator) |
| TC-05 | Koneksi putus | Data terakhir pada t = 0; status **STALE** pada 11.1 s; alarm R-06 satu kali. | Lulus (simulator) |
| TC-06 | Pemulihan | Data baru masuk; status kembali **ONLINE** dalam 322 ms. | Lulus (simulator) |
| TC-07 | Acknowledgment | Operator mengakui AL-1009; server mencatat `ackBy = operator`. Ack kedua ditolak (400). Pembatalan tidak mengubah status. | Lulus |
| TC-08 | Ubiquitous access | Dua peran bersamaan di dua profil browser; layout responsif (7.4). Sinkronisasi antar-perangkat: data diperbarui tiap 2 detik. | Lulus (simulator) |

> **Catatan pengukuran TC-05.** Pengukuran per detik menunjukkan pompa tetap ONLINE hingga 11 detik tanpa data, lalu STALE. Ambang R-06 adalah "lebih dari 10 detik", dan alarm tercatat tepat setelahnya.

Kesulitan yang dialami dan diperbaiki selama pengujian dicatat di Bab 8.3.

## 7.6 Yang Belum Diuji

- **Sensor fisik** (TC-02 s.d. TC-06 pada perangkat keras): belum dirakit. Hasil di atas berasal dari simulator dan belum membuktikan perilaku sensor sungguhan.
- **R-03** (getaran 2.8–4.5 mm/s): belum diuji pada aliran data.
- **COM port**: tidak ada port serial pada komputer uji. Jalur serial diuji dengan potongan baris dan pesan rusak (tes otomatis), tetapi belum dengan perangkat yang terhubung.
- **Latensi sensor ke layar** (NFR-1): belum diukur tanpa sensor.

> [ISI OLEH HENRY] Lampirkan keluaran `npm test` dan lakukan TC-02 s.d. TC-06 dengan perangkat fisik bila tersedia. Jangan mengisi hasil yang belum diukur.

## 7.7 Ringkasan

Dari delapan skenario, **enam lulus** melalui simulator (TC-01, TC-02, TC-04, TC-05, TC-06, TC-07), **dua sebagian** (TC-03 tanpa R-03; TC-08 dengan simulator dan dua peran), dan **tidak ada yang gagal** pada pengujian yang dijalankan. Pengujian dengan perangkat fisik belum dilakukan.
