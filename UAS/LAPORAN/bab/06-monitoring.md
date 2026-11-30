# BAB 6 — LOGIKA MONITORING DAN ALARM

Bab ini menjelaskan alur evaluasi kondisi dan alarm yang **sudah berjalan** untuk pompa P-101. Logika ini dipisah menjadi fungsi murni yang diuji (`src/utils/evaluate.js`, `src/utils/duration.js`) dan dipakai oleh engine di server (`server/engine.js`).

## 6.1 Matriks Aturan

| Rule | Kondisi | Level | Durasi | Respons yang dirancang |
|---|---|---|---|---|
| R-01 | T > 55.0 °C | WARNING | ≥ 3 s | Banner kuning, pencatatan event; operator menjadwalkan pengecekan lubrikasi |
| R-02 | T > 70.0 °C | CRITICAL | ≥ 2 s | Indikator merah; operator wajib mengakui dan memeriksa |
| R-03 | V_RMS > 2.8 mm/s | WARNING | langsung | Peringatan pada grafik vibrasi |
| R-04 | V_RMS > 4.5 mm/s | CRITICAL | langsung | Banner darurat, log kritis; risiko kegagalan bearing |
| R-05 | I > 0.8 A **dan** P < 0.3 bar | CRITICAL (DRY_RUNNING) | langsung | Alarm prioritas tertinggi; indikasi kehilangan fluida hisap |
| R-06 | Tidak ada data > 10 s | STALE | — | Status koneksi terputus; alarm Warning satu kali |

**Catatan durasi.** DESC menetapkan durasi hanya untuk R-01 dan R-02. R-03 sampai R-05 dihitung dari pembacaan pertama yang memenuhi syarat.

**Catatan R-06.** DESC menyebut status OFFLINE dengan severity yang tidak ada di log alarm (hanya Warning dan Critical). Alarm R-06 dicatat sebagai **Warning**, dan status koneksi tetap ditampilkan sebagai STALE.

Batas bersifat eksklusif di sisi "lebih dari": tepat 55.0 °C masih NORMAL, dan tepat 10 detik masih ONLINE. Perilaku batas ini diuji.

## 6.2 Alur Evaluasi

Alur ini berjalan untuk setiap pembacaan (dari sumber apa pun):

1. Terima pembacaan dengan timestamp sensor dan metrik. Pembacaan di luar rentang ditolak.
2. Evaluasi R-01 dan R-02 pada temperatur, R-03 dan R-04 pada getaran, serta R-05 dari arus dan tekanan.
3. Untuk R-01 dan R-02, bandingkan dengan penghitung durasi. Pembacaan yang kembali normal mengulang penghitung dari nol.
4. Ambil level terburuk dari aturan yang sudah memenuhi syarat (CRITICAL > WARNING > NORMAL) sebagai status pompa.
5. Untuk setiap aturan yang **baru** aktif, buat satu alarm, kecuali alarm yang sama belum diakui.
6. Simpan status, nilai, dan alarm. Browser membaca hasilnya melalui API.

Pengatur waktu R-06 berjalan setiap detik di server. Jika tidak ada pembacaan lebih dari 10 detik, pompa ditandai STALE dan alarm R-06 dibuat satu kali. Pembacaan baru mengembalikannya ke ONLINE.

Gambar 6.1 menunjukkan alur ini. Gambar 6.2 menunjukkan status konektivitas.

![Gambar 6.1 — Flowchart monitoring per pembacaan](diagram/flowchart-monitoring.png)

![Gambar 6.2 — Diagram status konektivitas](diagram/state-konektivitas.png)

## 6.3 Contoh Event

Contoh di bawah berasal dari pengujian simulator (Bab 7.5), bukan dari sensor.

| Alarm | Waktu sensor | Mesin | Nilai | Rule | Severity | Keterangan |
|---|---|---|---|---|---|---|
| (simulasi) | t = 3.5 s | P-101 | 60 °C | R-01 Bearing Warning | Warning | Dibuat setelah 3 s di atas 55 °C |
| (simulasi) | t = 2.5 s | P-101 | 75 °C | R-02 Severe Overheating | Critical | Dibuat setelah 2 s di atas 70 °C |
| (simulasi) | t = 11.1 s tanpa data | P-101 | — | R-06 Communication Loss | Warning | Status STALE |

Data demonstrasi di `db.json` juga memuat alarm buatan tangan (AL-1001 sampai AL-1008). Alarm itu tidak punya sumber dan tidak mengikuti aturan, dan ditampilkan apa adanya.

## 6.4 Keterbatasan

- Waktu yang dipakai untuk durasi adalah timestamp yang dikirim perangkat. Jika jam perangkat salah, durasi ikut salah. Perangkat belum diuji.
- Tidak ada histeresis: nilai yang naik-turun di sekitar batas dapat membuat status berkedip. Ini belum ditangani.
- Alarm buatan tangan dan data demonstrasi tidak mengikuti aturan. Status mesin non-pompa (G-01, CH-01, M-301, C-201, CV-02) tetap ditulis manual karena DESC hanya mendefinisikan aturan untuk pompa.
- Satu mesin (P-101) yang dipantau engine; aturan untuk mesin lain belum ada.
