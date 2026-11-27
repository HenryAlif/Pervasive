# Test Plan & Demo Script — UAS-PERVASIVE

Acuan: `DESC.md.txt` bagian 6.1 (TC-01 s.d. TC-08) dan 6.2 (skenario video 5–7 menit).

Setiap TC diberi status **jujur** terhadap kondisi aplikasi saat ini:

- **Bisa didemokan** — langkah berjalan sekarang di aplikasi.
- **Sebagian** — sebagian langkah berjalan; bagian sisanya dijelaskan.
- **Menunggu simulator/hardware** — membutuhkan data yang bergerak (telemetri live). Belum bisa dibuktikan dengan data statis.

Sebelum mencoba langkah apa pun yang mengubah data, jalankan `npm run reset-data` agar `server/db.json` kembali ke data demo.

---

## Ringkasan status

| ID | Skenario | Status |
|---|---|---|
| TC-01 | Operasi normal | Sebagian — status Normal tampil; sensor dan grafik real-time belum |
| TC-02 | Uji overheating | Sebagian: aturan R-01/R-02 terbukti sampai layar dengan nilai manual (`set-reading`); sensor belum |
| TC-03 | Uji abnormal vibration | Sebagian: aturan R-03/R-04 terbukti sampai layar dengan nilai manual; sensor belum |
| TC-04 | Uji dry-running | Sebagian: aturan R-05 terbukti sampai layar dengan nilai manual; sensor belum |
| TC-05 | Uji koneksi putus | Menunggu simulator/hardware |
| TC-06 | Uji pemulihan jaringan | Menunggu simulator/hardware |
| TC-07 | Uji acknowledgment | Bisa didemokan |
| TC-08 | Uji ubiquitous access | Bisa didemokan (dengan catatan API hanya di mode dev) |

---

## TC-01 — Operasi normal

**Langkah**
1. Login sebagai `operator` / `1234`.
2. Buka Dashboard. Lihat kartu mesin dan KPI.
3. Buka Equipment Detail P-101.

**Hasil diharapkan (DESC):** status HMI hijau (`NORMAL`), grafik real-time berjalan stabil.

**Hasil aktual**
- Ya: kartu P-101 berstatus Normal (hijau), KPI menghitung jumlah Normal, gauge suhu P-101 (42.5 °C) berada di zona normal dan berlabel Physical Sensor.
- Belum: "grafik real-time" — data P-101 statis, tidak bergerak. Sparkline menunjukkan riwayat tetap, bukan aliran langsung.

**Catatan untuk demo:** tunjukkan kartu dan gauge dalam zona normal, jelaskan bahwa aliran real-time akan diisi simulator (lihat batasan di README).

---

## TC-02 — Uji overheating

**Langkah (DESC):** berikan panas buatan pada probe hingga > 55 °C, lalu > 70 °C.

**Yang diharapkan:** status berubah ke `WARNING` lalu `CRITICAL`; alarm tercatat di log.

**Status: Menunggu simulator/hardware.** Tidak ada probe. Di aplikasi, status dan alarm hanya bisa diubah manual lewat CRUD (bukan dari nilai sensor), jadi ini belum membuktikan Rules Engine R-01/R-02.

**Yang bisa ditunjukkan sekarang (jujur):** threshold R-01 (> 55 °C) dan R-02 (> 70 °C) sudah tampil di gauge P-101 sebagai zona warning dan critical; alarm dapat ditambahkan manual di `/alarms` dengan rule dan threshold.

---

## TC-03 — Uji abnormal vibration

**Langkah (DESC):** guncang MPU6050 hingga V_RMS > 4.5 mm/s.

**Yang diharapkan:** alarm `CRITICAL VIBRATION` muncul instan (≤ 1 detik) di HMI.

**Status: Menunggu simulator/hardware.** Tidak ada sensor dan tidak ada pemrosesan nilai secara langsung.

**Yang bisa ditunjukkan sekarang:** gauge vibrasi P-101 dengan zona warning (2.8–4.5) dan critical (> 4.5) yang sudah benar; alarm Vibration yang sudah ada di log (AL-1001 untuk M-301).

---

## TC-04 — Uji dry-running

**Langkah (DESC):** motor ON, tekanan debit < 0.3 bar.

**Yang diharapkan:** Rule R-05 terpicu; Dashboard memunculkan notifikasi `DRY-RUNNING`.

**Status: Menunggu simulator/hardware.** Aturan R-05 (arus > 0.8 A dan tekanan < 0.3 bar) belum dievaluasi di mana pun.

**Yang bisa ditunjukkan sekarang:** gauge tekanan dan arus P-101 dengan zona warning/critical untuk tekanan rendah dan arus rendah; bukan kombinasi R-05.

---

## TC-05 — Uji koneksi putus

**Langkah (DESC):** putuskan daya edge atau Wi-Fi.

**Yang diharapkan:** dalam ≤ 10 detik HMI menampilkan `OFFLINE / STALE DATA`.

**Status: Menunggu simulator/hardware.** Badge ONLINE/OFFLINE/STALE sudah ada di Dashboard, tetapi nilainya dibaca dari field statis `connectivity`, bukan dari waktu data terakhir.

**Yang bisa ditunjukkan sekarang:** badge dapat diubah lewat data (`connectivity`) dan tampil dengan warna yang benar; deteksi otomatis belum ada.

---

## TC-06 — Uji pemulihan jaringan

**Langkah (DESC):** aktifkan kembali Wi-Fi.

**Yang diharapkan:** perangkat terhubung kembali otomatis; HMI kembali `ONLINE`.

**Status: Menunggu simulator/hardware.** Tidak ada mekanisme reconnect karena tidak ada koneksi perangkat.

---

## TC-07 — Uji acknowledgment

**Langkah**
1. Login sebagai `operator` / `1234`.
2. Buka `/alarms`. Pilih alarm yang belum diakui (mis. AL-1001).
3. Klik tombol ✓ (Acknowledge).

**Hasil diharapkan (DESC):** status berubah menjadi `Acknowledged`; nama operator dan timestamp tersimpan.

**Hasil aktual**
- Status berubah: baris berubah tampilan, kolom Acknowledgment menampilkan nama dan waktu, tombol menjadi nonaktif.
- Tersimpan: `ackBy` berisi nama user yang login dan `ackTimestamp` berisi waktu ISO. Halaman Alarms memuat ulang seluruh daftar saat dibuka, jadi setelah reload status tetap terlihat.
- Satu arah: tidak bisa dikembalikan ke belum diakui (sesuai desain).

**Catatan:** acknowledge juga menghilangkan alarm dari panel Recent Alarms di Dashboard, karena panel hanya menampilkan yang belum diakui.

---

## TC-08 — Uji ubiquitous access

**Langkah (DESC):** buka dashboard bersamaan di desktop dan smartphone.

**Yang diharapkan:** tampilan menyesuaikan secara responsif; pembaruan data sinkron real-time.

**Cara menjalankan**
1. Di PC: `npm run dev:lan`, catat IP LAN dari output (`Network: http://<IP>:5173`).
2. Di HP (jaringan Wi-Fi yang sama): buka `http://<IP>:5173`.
3. Login di kedua perangkat, bandingkan tampilan.

**Hasil aktual**
- Responsif: layout berubah satu kolom di bawah 768 px dan 1050 px; tidak ada overflow horizontal (sudah diukur di 420, 768, 900, 1100, 1400 px).
- **Sinkron real-time: belum.** Data dimuat sekali saat halaman dibuka. Perubahan di satu perangkat (mis. acknowledge) tidak langsung muncul di perangkat lain sampai halaman dimuat ulang.

**Catatan keamanan:** API tanpa autentikasi. Gunakan hanya di jaringan yang dipercaya.

---

## Skenario video demo (DESC 6.2, 5–7 menit)

Rencana ini hanya memakai yang sudah berjalan. Bagian yang bergantung pada data hidup ditandai.

| Menit | Isi | Status |
|---|---|---|
| 0:00–1:00 | Pengenalan topik, arsitektur (sensor → ESP32 → MQTT → backend → HMI), dan setup pompa | Penjelasan saja; diagram di README dan DESC |
| 1:00–2:30 | Aliran data normal: Dashboard → Equipment Detail P-101 (gauge, skema pompa, label sumber data) | Bisa didemokan (data statis) |
| 2:30–4:00 | Simulasi anomali lalu Acknowledge | Anomali: menunggu simulator. Acknowledge: bisa didemokan (TC-07) |
| 4:00–5:00 | Historical Trends: pilih mesin, ganti rentang, lihat garis threshold | Bisa didemokan |
| 5:00–6:00 | Connectivity awareness (cabut Wi-Fi → offline → auto-reconnect) dan akses dari HP | Menunggu simulator untuk offline/reconnect; akses HP bisa didemokan (TC-08) |
| 6:00–7:00 | Kesimpulan dan 5 prinsip pervasive computing | Menunggu daftar 5 prinsip dari dosen (DESC tidak mendefinisikannya) |

**Keputusan yang masih terbuka:** menunggu simulator telemetri (lihat rencana) agar menit 2:30–4:00 dan TC-02..06 bisa dibuktikan, bukan hanya dijelaskan.
