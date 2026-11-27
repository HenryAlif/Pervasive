# BAB 6 — LOGIKA MONITORING DAN ALARM

Bab ini menjelaskan alur evaluasi kondisi dan alarm. Logika ini **didefinisikan dan diuji sebagai fungsi terpisah** (Bab 5.2.3). Belum terhubung ke aliran data sensor.

## 6.1 Matriks Aturan

| Rule | Kondisi | Level | Respons yang dirancang |
|---|---|---|---|
| R-01 | T > 55.0 °C (≥ 3 s) | WARNING | Banner kuning, pencatatan event; operator menjadwalkan pengecekan lubrikasi |
| R-02 | T > 70.0 °C (≥ 2 s) | CRITICAL | Indikator merah berkedip; operator wajib acknowledge dan inspeksi |
| R-03 | V_RMS > 2.8 mm/s | WARNING | Peringatan pada grafik vibrasi; indikasi awal unbalance |
| R-04 | V_RMS > 4.5 mm/s | CRITICAL | Banner darurat, log kritis; risiko kegagalan bearing |
| R-05 | I > 0.8 A **dan** P < 0.3 bar | CRITICAL (DRY_RUNNING) | Alarm prioritas tertinggi; indikasi kehilangan fluida hisap |
| R-06 | Data terakhir > 10 s | OFFLINE (STALE) | Status koneksi terputus; status aktif dinonaktifkan sementara |

Batas dalam tabel bersifat **eksklusif di sisi "lebih dari"**: nilai tepat 55.0 °C masih NORMAL, dan nilai tepat 10 detik masih ONLINE. Perilaku batas ini diuji secara eksplisit.

## 6.2 Alur Evaluasi

Alur yang dirancang untuk setiap paket data:

1. Terima paket dengan `timestamp`, `device_id`, dan metrik.
2. Hitung selisih waktu terhadap paket sebelumnya; jika > 10 s, tetapkan OFFLINE (R-06) dan berhenti.
3. Evaluasi R-01 dan R-02 pada temperatur, R-03 dan R-04 pada getaran.
4. Evaluasi R-05 dengan menggabungkan arus dan tekanan.
5. Ambil level terburuk (CRITICAL > WARNING > NORMAL) sebagai status mesin.
6. Jika level naik dibandingkan status sebelumnya, catat alarm baru dengan rule, nilai, dan threshold.
7. Kirim status terbaru ke HMI.

Gambar 6.1 menunjukkan alur evaluasi lengkap. Kotak hijau adalah logika yang sudah diimplementasikan dan diuji (`src/utils/rules.js`) dan sudah dipakai untuk status pompa P-101; kotak putih putus-putus adalah rancangan yang belum terhubung ke aliran sensor.

![Gambar 6.1 — Flowchart monitoring per paket telemetri](diagram/flowchart-monitoring.png)

Gambar 6.2 menunjukkan status konektivitas yang ditentukan oleh R-06.

![Gambar 6.2 — Diagram status konektivitas](diagram/state-konektivitas.png)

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
