# BAB 2 — ANALISIS KEBUTUHAN

## 2.1 Analisis Stakeholder

| Stakeholder | Tanggung jawab | Kebutuhan utama dari sistem |
|---|---|---|
| **Plant Operator** | Memantau operasi harian, merespons alarm darurat, mengonfirmasi penerimaan alarm | Status cepat semua mesin; alarm yang jelas; tombol *acknowledge* |
| **Maintenance / Reliability Engineer** | Menganalisis tren historis, mengevaluasi degradasi performa, mengatur threshold | Grafik tren dengan garis threshold; riwayat alarm; parameter sumber data |
| **Management** | Mengetahui riwayat kondisi lapangan | Data yang sudah diinterpretasikan dalam bentuk grafik ringkas |

Pengguna dalam implementasi ini memakai tiga akun demonstrasi yang sesuai dengan ketiga peran tersebut (`operator`, `engineer`, `manager`). Pembatasan hak akses per peran **belum diterapkan**; ketiganya melihat dan dapat mengubah data yang sama.

## 2.2 Parameter dan Matriks Threshold

| Parameter | Sumber data | Satuan | Rentang normal | Warning | Critical | Dasar |
|---|---|---|---|---|---|---|
| Temperatur bearing/casing (T) | Sensor fisik | °C | 25.0 – 55.0 | > 55.0 | > 70.0 | Deteksi panas berlebih akibat kegagalan lubrikasi atau friksi |
| RMS kecepatan getaran (V) | Sensor fisik | mm/s | < 2.8 | 2.8 – 4.5 | > 4.5 | ISO 10816-3, kategori pompa industri (Zona C = warning, Zona D = critical) |
| Tekanan discharge (P) | Sensor / simulasi | bar | 1.5 – 4.0 | < 1.0 (motor ON) | < 0.3 | Deteksi kavitasi atau penurunan performa hidrolik |
| Arus motor (I) | Sensor / simulasi | A | 1.0 – 3.5 | > 3.5 (overload) | > 4.5 atau < 0.5 | Lock rotor (beban lebih) atau no-load (indikasi dry-running) |

> **Catatan:** Nilai threshold ini berasal dari matriks rancangan (DESC). Nilai batas per sensor fisik belum divalidasi dengan pengukuran, sehingga perlu diverifikasi sebelum digunakan di lapangan.

## 2.3 Aturan Deteksi Kondisi Abnormal

- **R-01 (Bearing warning):** jika T > 55.0 °C, status WARNING, dengan syarat berlangsung minimal 3 detik.
- **R-02 (Severe overheating):** jika T > 70.0 °C, status CRITICAL, dengan syarat berlangsung minimal 2 detik.
- **R-03 (Minor vibration):** jika V_RMS > 2.8 mm/s, status WARNING.
- **R-04 (Severe vibration):** jika V_RMS > 4.5 mm/s, status CRITICAL.
- **R-05 (Dry-running):** jika I > 0.8 A dan P < 0.3 bar, status CRITICAL (DRY_RUNNING).
- **R-06 (Communication loss):** jika data terakhir lebih dari 10 detik lalu, status OFFLINE (STALE DATA).

Aturan R-01 s.d. R-04 di atas adalah definisi kebutuhan. **Implementasi evaluasi otomatisnya belum tersedia** dalam sistem yang diuji; lihat Bab 5 dan Bab 9.

## 2.4 Kebutuhan Fungsional

| ID | Kebutuhan | Kriteria penerimaan |
|---|---|---|
| FR-1 | Sistem mengakuisisi minimal 3 parameter pompa secara periodik (interval 1 detik) | *Rancangan.* Belum terimplementasi; diuji pada Bab 7 sebagai pengujian data statis |
| FR-2 | Setiap paket data menyertakan timestamp ISO 8601 dan identitas perangkat | Field `timestamp` (ISO 8601) dan `machineId` ada pada alarm; telemetri periodik belum ada |
| FR-3 | Sistem mengklasifikasikan kondisi menjadi NORMAL, WARNING, dan CRITICAL | Status ditampilkan pada kartu dan gauge; klasifikasi otomatis dari nilai *belum* ada |
| FR-4 | Sistem mendeteksi status konektivitas: ONLINE, OFFLINE, HISTORICAL DATA | Badge ONLINE/OFFLINE/STALE ada; nilainya dari data statis, bukan deteksi |
| FR-5 | HMI menyediakan empat tampilan: Overview, Detail Peralatan, Tren Historis, Log Alarm | **Terpenuhi** (Dashboard, Equipment Detail, Historical Trends, Alarms) |
| FR-6 | HMI menyediakan Alarm Acknowledgment bagi operator | **Terpenuhi**; menyimpan nama dan waktu |

## 2.5 Kebutuhan Non-Fungsional

| ID | Kebutuhan | Status |
|---|---|---|
| NFR-1 | Latensi data dari sensor ke HMI < 5 detik | *Belum dapat diukur:* tidak ada jalur sensor ke HMI |
| NFR-2 | HMI responsif, dapat diakses dari browser desktop 1400 × 800 px dan smartphone < 768 px | **Terpenuhi secara layout** (diukur pada 420, 768, 900, 1100, 1400 px); akses dari smartphone memerlukan jaringan yang sama |
| NFR-3 | Edge controller melakukan auto-reconnect tanpa intervensi | *Rancangan*; tidak dapat diuji tanpa perangkat edge |
| NFR-4 | Alarm dan telemetri tersimpan persisten | **Alarm terpenuhi** (berkas JSON); telemetri historis *belum* tersimpan |
