# BAB 2 — ANALISIS KEBUTUHAN

## 2.1 Analisis Stakeholder

| Stakeholder | Tanggung jawab | Kebutuhan utama dari sistem |
|---|---|---|
| **Plant Operator** | Memantau operasi harian, merespons alarm darurat, mengonfirmasi penerimaan alarm | Status cepat semua mesin; alarm yang jelas; tombol *acknowledge* |
| **Maintenance / Reliability Engineer** | Menganalisis tren historis, mengevaluasi degradasi performa, mengatur threshold | Grafik tren dengan garis threshold; riwayat alarm; parameter sumber data |
| **Management** | Mengetahui riwayat kondisi lapangan | Data yang sudah diinterpretasikan dalam bentuk grafik ringkas |

Pengguna dalam implementasi ini memakai tiga akun demonstrasi yang sesuai dengan ketiga peran tersebut (`operator`, `engineer`, `manager`). Hak akses per peran **diterapkan dan diuji** di server dan antarmuka (Bab 5.2.2 dan Bab 7.3):

| Fungsi | Operator | Engineer | Management |
|---|---|---|---|
| Lihat dashboard, mesin, alarm, tren | ✓ | ✓ | ✓ |
| Acknowledge alarm | ✓ | ✓ | — |
| Tambah, ubah, hapus mesin; buat alarm manual | — | ✓ | — |
| Functional Test dan Device Link | — | ✓ | ✓ |
| Kelola akun dan nama perusahaan | — | — | ✓ |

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

Aturan R-01 s.d. R-06 di atas adalah definisi kebutuhan dan sudah diimplementasikan untuk pompa P-101 (Bab 6). Durasi R-01 (3 detik) dan R-02 (2 detik) diterapkan sesuai DESC.

## 2.3A Use Case

Gambar 2.1 menunjukkan sembilan use case dan hubungan aktor dengan sistem. Asosiasi aktor mengikuti matriks hak akses di Bab 2.1. Perangkat (ESP32 atau simulator) adalah aktor sistem: ia tidak masuk lewat antarmuka, tetapi memicu UC-09 lewat pembacaan.

![Gambar 2.1 — Diagram use case sistem monitoring pompa (UML)](diagram/use-case.png)

Relasi **«include»** berarti UC-05 (Functional Test) dan UC-06 (Device Link) memakai perilaku yang sama dengan UC-09: setiap pembacaan dievaluasi oleh engine yang sama, baik dari simulator, COM port, maupun MQTT. Relasi **«extend»** berarti UC-04 (akui alarm) memperluas UC-02 (detail pompa) ketika operator bertindak atas alarm yang terbuka.

## 2.3B Acceptance Criteria

Setiap kriteria dapat diuji dan diberi hasil. Kolom "Bukti" menunjuk ke Bab 7.

| ID | Kriteria penerimaan | Bukti |
|---|---|---|
| AC-01 | Pompa dengan T > 55.0 °C yang bertahan 3.00 s membuat satu alarm R-01; pada 2.99 s belum. | Tes `engine.test.mjs`, `duration.test.mjs`; Bab 7.5 TC-02 |
| AC-02 | Pompa dengan T > 70.0 °C yang bertahan 2.00 s membuat satu alarm R-02 dengan severity Critical. | Tes engine; Bab 7.5 TC-02 |
| AC-03 | Tidak ada data lebih dari 10 s membuat status STALE dan satu alarm R-06; data baru mengembalikan ONLINE. | Tes engine; Bab 7.5 TC-05 dan TC-06 |
| AC-04 | Alarm yang belum diakui tidak diduplikasi oleh aturan yang sama pada mesin yang sama. | Tes `engine.test.mjs`, "holding the condition does not create a second alarm"; Bab 7.5 |
| AC-05 | Hanya Operator dan Engineer yang dapat mengakui alarm; server mencatat nama dari token, bukan dari klien. | Bab 7.3; Bab 7.5 TC-07 |
| AC-06 | Operator tidak dapat membuka Functional Test, Device Link, atau menambah akun (403 di server, dialihkan di antarmuka). | Bab 7.3 |
| AC-07 | Permintaan tanpa token yang valid ditolak dengan 401, termasuk header `X-Technician-Id` yang dipalsukan. | Bab 7.3 |
| AC-08 | Tidak ada elemen yang melebihi lebar layar pada 420–1400 px. | Bab 7.4 |
| AC-09 | Pembacaan dari MQTT yang rusak atau di luar rentang ditolak dan tidak mengubah data pompa. | Tes `ingest-format.test.mjs`, `device-link.test.mjs` |
| AC-10 | Dua pengguna dengan peran berbeda dapat masuk bersamaan di dua profil browser. | Bab 7.3 |
| AC-11 | Pengujian dengan sensor fisik (TC-02 sampai TC-06 pada perangkat keras). | **Belum diuji** |

## 2.4 Kebutuhan Fungsional

| ID | Kebutuhan | Kriteria penerimaan |
|---|---|---|
| FR-1 | Sistem mengakuisisi minimal 3 parameter pompa secara periodik (interval 1 detik) | **Terpenuhi lewat simulator dan MQTT** (Bab 5.2.5). Perangkat fisik belum dirakit |
| FR-2 | Setiap paket data menyertakan timestamp ISO 8601 dan identitas perangkat | Field `timestamp` (ISO 8601) dan `machineId` ada pada alarm; telemetri periodik belum ada |
| FR-3 | Sistem mengklasifikasikan kondisi menjadi NORMAL, WARNING, dan CRITICAL | **Terpenuhi** untuk pompa: status diputuskan engine dari nilai dan durasi (Bab 6) |
| FR-4 | Sistem mendeteksi status konektivitas: ONLINE, OFFLINE, HISTORICAL DATA | **Terpenuhi** sebagai ONLINE dan STALE (R-06, Bab 7.5 TC-05). OFFLINE dari LWT diterima dari MQTT |
| FR-5 | HMI menyediakan empat tampilan: Overview, Detail Peralatan, Tren Historis, Log Alarm | **Terpenuhi** (Dashboard, Equipment Detail, Historical Trends, Alarms) |
| FR-6 | HMI menyediakan Alarm Acknowledgment bagi operator | **Terpenuhi**; server mencatat nama dari token dan waktu; sekali saja (Bab 7.5 TC-07) |

## 2.5 Kebutuhan Non-Fungsional

| ID | Kebutuhan | Status |
|---|---|---|
| NFR-1 | Latensi data dari sensor ke HMI < 5 detik | *Belum dapat diukur dengan sensor fisik.* Dengan simulator: pembacaan tampil pada pemuatan berikutnya (≤ 2 detik) |
| NFR-2 | HMI responsif, dapat diakses dari browser desktop 1400 × 800 px dan smartphone < 768 px | **Terpenuhi secara layout** (diukur pada 420, 768, 900, 1100, 1400 px); akses dari smartphone memerlukan jaringan yang sama |
| NFR-3 | Edge controller melakukan auto-reconnect tanpa intervensi | *Rancangan*; tidak dapat diuji tanpa perangkat edge |
| NFR-4 | Alarm dan telemetri tersimpan persisten | **Alarm terpenuhi** (berkas JSON, ditulis atomik). Telemetri historis *belum* tersimpan |
