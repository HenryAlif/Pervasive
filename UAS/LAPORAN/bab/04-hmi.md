# BAB 4 — PERANCANGAN DAN IMPLEMENTASI HMI

## 4.1 Dasar Perancangan

HMI dirancang di Figma (tautan desain dan prototipe pada Lampiran A, [ISI OLEH HENRY]), kemudian diimplementasikan sebagai aplikasi web. Perancangan berpusat pada tiga kebutuhan stakeholder (Bab 2.1): status cepat untuk operator, grafik tren untuk engineer, dan ringkasan untuk manajemen.

Keputusan desain utama:

1. **Dashboard berbasis kartu dalam grid.** Susunan simetris memudahkan pengguna memproses banyak mesin sekaligus. Panel alarm terbaru ditempatkan di sisi kanan sebagai konteks *real-time* tanpa mengganggu daftar mesin.
2. **Warna status sebagai penanda utama.** Kartu dengan status abnormal berbeda dari kartu normal melalui warna dan teks status, bukan hanya ikon.
3. **Tombol utama berwarna solid.** Aksi login memakai warna primer penuh untuk memandu pengguna.
4. **Garis threshold putus-putus merah pada grafik.** Garis batas bahaya ditampilkan langsung di grafik agar hubungan nilai dengan batas aman terlihat tanpa membaca angka.

## 4.2 Halaman dan Fungsinya

| Halaman | Route | Fungsi | Status implementasi |
|---|---|---|---|
| Login | `/login` | Gerbang akses dengan ID dan kata sandi | **Berjalan.** Tidak ada token; sesi disimpan di browser |
| Dashboard (Site Overview) | `/dashboard` | Status semua mesin dalam satu pandangan: KPI, kartu per mesin dengan sparkline, badge konektivitas, Recent Alarms | **Berjalan.** Data statis |
| Equipment Detail | `/equipment/:id` | Gauge parameter pompa dengan zona warna dan label sumber data; skema komponen pompa; tile metrik untuk mesin lain; riwayat alarm; grafik tren | **Berjalan.** Data statis |
| Historical Trends | `/trends` | Grafik deret waktu per parameter; rentang 15 menit, 1 jam, 24 jam, 7 hari; garis threshold kuning dan merah | **Berjalan.** Data statis |
| Alarms | `/alarms` | Log alarm dengan ID, mesin, parameter, nilai, rule, threshold, severity; tombol Acknowledge | **Berjalan.** Acknowledge menyimpan nama dan waktu |
| Equipment | `/equipment` | Kelola daftar mesin (tambah, ubah, hapus) | **Berjalan** |
| Settings | `/settings` | Kelola akun pengguna | **Berjalan** |

## 4.3 Perbedaan Desain Figma dan Implementasi

Perbedaan antara desain awal dan aplikasi yang dibangun dicatat terbuka beserta alasannya, supaya penguji dapat menilai keputusan yang diambil.

| Aspek | Desain Figma (awal) | Implementasi | Alasan |
|---|---|---|---|
| Status Genset (G-01) | Kartu merah bertuliskan "Gangguan" sebagai contoh status kritis | G-01 berstatus **Normal** pada data demonstrasi, dengan peringatan "Pressure Low" pada kartunya | Status tidak dihitung otomatis dari nilai karena Rules Engine belum ada (lihat Bab 5.2.3) |
| Visualisasi parameter pompa | Grafik garis dengan garis threshold | Pompa P-101 memakai **radial gauge** dengan zona warna dan label sumber data | Gauge menampilkan posisi nilai terhadap zona aman dalam satu pandangan; label sumber membedakan sensor fisik dan simulasi |
| Istilah status | Normal, Warning, Critical (dengan beberapa label Indonesia) | Seluruh UI memakai istilah Inggris yang konsisten | Konsistensi istilah di seluruh antarmuka |
| Tata letak detail | Chart besar di kanan bawah | Grafik tren dipindah ke lebar penuh di bawah tile dan riwayat alarm | Grafik lebih mudah dibaca pada lebar penuh; menghindari kolom sempit |
| Tombol "Create Work Order" | Tidak ada di desain | Sempat ada, dihapus karena belum menyimpan data | Fitur yang tidak berfungsi tidak boleh tampil di HMI |

## 4.4 Responsivitas

Layout berubah pada dua titik henti: di bawah 1050 px halaman detail menjadi satu kolom, dan di bawah 768 px navigasi serta kartu menyesuaikan lebar layar. Pengukuran pada lebar 420, 768, 900, 1100, dan 1400 px menunjukkan tidak ada elemen yang melebihi lebar layar dan kolom KPI tetap sejajar dengan panel alarm. Bukti pengukuran ada pada Bab 7.4 dan berkas di folder `evidence/`.

## 4.5 Keterbatasan Tampilan

- Nilai pompa berasal dari pembacaan engine (simulator atau MQTT). Mesin lain tetap data demonstrasi yang statis.
- Status konektivitas P-101 (ONLINE/STALE) dihitung dari waktu data terakhir (R-06). Mesin lain tidak memiliki data waktu.
- Sinkronisasi antar perangkat memakai polling setiap 2 detik (tidak ada push). Perubahan terlihat di perangkat lain dalam jeda itu.
- Pembatasan per peran diterapkan: Operator tidak melihat Functional Test dan Device Link, serta tidak dapat menambah akun. Management tidak dapat mengakui alarm (Bab 2.1).

> [ISI OLEH HENRY] Tambahkan hasil usability test sederhana (bila ada) atau alasan usability tambahan dari desain Figma.
