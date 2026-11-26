# BAB 6 — LOGIKA MONITORING DAN ALARM

Bab ini menjelaskan alur evaluasi kondisi dan alarm. Logika ini **didefinisikan dan diuji sebagai fungsi terpisah** (Bab 5.2.3). Belum terhubung ke aliran data sensor.

## 6.1 Matriks Aturan

| Rule | Kondisi | Level | Respons yang dirancang |
|---|---|---|---|
| R-01 | T > 55.0 °C | WARNING | Banner kuning, pencatatan event; operator menjadwalkan pengecekan lubrikasi |
| R-01 | T > 70.0 °C | CRITICAL | Indikator merah berkedip; operator wajib acknowledge dan inspeksi |
| R-02 | V_RMS > 2.8 mm/s | WARNING | Peringatan pada grafik vibrasi; indikasi awal unbalance |
| R-02 | V_RMS > 4.5 mm/s | CRITICAL | Banner darurat, log kritis; risiko kegagalan bearing |
| R-03 | I > 0.8 A **dan** P < 0.3 bar | CRITICAL (DRY_RUNNING) | Alarm prioritas tertinggi; indikasi kehilangan fluida hisap |
| R-04 | Data terakhir > 10 s | OFFLINE / STALE | Status koneksi terputus; status aktif dinonaktifkan sementara |

Batas dalam tabel bersifat **eksklusif di sisi "lebih dari"**: nilai tepat 55.0 °C masih NORMAL, dan nilai tepat 10 detik masih ONLINE. Perilaku batas ini diuji secara eksplisit.

## 6.2 Alur Evaluasi

Alur yang dirancang untuk setiap paket data:

1. Terima paket dengan `timestamp`, `device_id`, dan metrik.
2. Hitung selisih waktu terhadap paket sebelumnya; jika > 10 s, tetapkan STALE (R-04) dan berhenti.
3. Evaluasi R-01 pada temperatur, R-02 pada vibrasi.
4. Evaluasi R-03 dengan menggabungkan arus dan tekanan.
5. Ambil level terburuk (CRITICAL > WARNING > NORMAL) sebagai status mesin.
6. Jika level naik dibandingkan status sebelumnya, catat alarm baru dengan rule, nilai, dan threshold.
7. Kirim status terbaru ke HMI.

> [ISI OLEH HENRY] Flowchart visual dari alur di atas (sumber Mermaid di `UAS/LAPORAN/diagram/`).

**Langkah 1–7 di atas adalah rancangan.** Fungsi evaluasi untuk langkah 3–5 sudah ada dan diuji (`src/utils/rules.js`, `worstLevel`). Langkah 1, 2, 6, dan 7 belum diimplementasikan karena bergantung pada jalur data (Bab 5.4).

## 6.3 Contoh Event

Contoh berikut diambil dari data demonstrasi (`server/db.json`). Data ini bukan hasil pengukuran sensor.

| ID | Waktu | Mesin | Parameter | Nilai | Rule | Threshold | Severity | Acknowledged |
|---|---|---|---|---|---|---|---|---|
| AL-1001 | 25 Nov 2026, 08:24 | M-301 Motor | Vibration | 6.8 mm/s | — | — | Critical | Belum |
| AL-1002 | 24 Nov 2026, 14:10 | P-101 Pump | Temperature | 61 °C | R-01 Bearing Warning | > 55.0 °C | Warning | Belum |

Catatan: field `rule` dan `threshold` pada AL-1001 berisi "—" karena data demonstrasi itu dibuat sebelum aturan diterapkan. Ini ditulis apa adanya.

## 6.4 Keterbatasan

- Status mesin pada data demonstrasi tidak konsisten dengan nilainya. Contoh: G-01 berstatus Normal padahal tekanannya 0.8 bar dan ada alarm Critical pada log. Status ini ditulis manual.
- Alarm dibuat melalui antarmuka (manual), bukan oleh sistem.
- Tidak ada pencatatan histeresis (status yang berulang naik-turun di sekitar batas belum ditangani).
