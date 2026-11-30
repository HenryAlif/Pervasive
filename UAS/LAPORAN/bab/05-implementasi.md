# BAB 5 — IMPLEMENTASI HARDWARE DAN SOFTWARE

Bab ini melaporkan **apa yang benar-benar diimplementasikan**. Setiap bagian diberi label status: ✅ berjalan dan diuji, 🟡 sebagian, ⏸ rancangan belum diimplementasikan.

## 5.1 Lingkungan Pengembangan

| Komponen | Versi / keterangan |
|---|---|
| Runtime | Node.js 24 |
| Build tool | Vite 5 |
| Framework UI | React 18, React Router 6 |
| Penyimpanan data | Berkas JSON (`server/db.json`), ditulis atomik melalui berkas sementara lalu *rename* |
| Broker MQTT uji | Aedes 1.x (tertanam, JavaScript murni) |
| Klien MQTT | `mqtt` 5.x |
| Port serial | `serialport` 13.x |
| Pengujian | `node:test` (tanpa dependensi tambahan) |

## 5.2 Perangkat Lunak

### 5.2.1 Aplikasi HMI — ✅ berjalan

Aplikasi web satu halaman dengan delapan rute: Login, Dashboard, Equipment (dan Detail), Alarms, Trends, Functional Test, Device Link, dan Settings. Setiap rute yang memerlukan izin dilindungi di sisi klien dan sisi server (Bab 5.2.2).

### 5.2.2 Autentikasi dan hak akses — ✅ berjalan dan diuji

- **Kata sandi** disimpan dalam bentuk *hash* scrypt (`scrypt$N$r$p$salt$hash`), dibuat dengan modul bawaan Node tanpa dependensi tambahan. Tidak ada kata sandi dalam bentuk teks biasa. Tiga akun demonstrasi memakai kata sandi yang sama untuk pengujian.
- **Token** bertanda tangan HMAC-SHA256 dengan rahasia di `server/.session-secret` (tidak ikut dalam *commit*), berlaku 8 jam. Server menentukan peran dari token, bukan dari header yang dikirim klien.
- **Pembatasan percobaan login:** 5 kali gagal memicu jeda 30 detik untuk akun tersebut.
- **Hak akses** didefinisikan sekali di `src/utils/permissions.js` dan dipakai oleh server (penegakan) dan antarmuka (menyembunyikan kontrol). Penegakan selalu di server (Bab 2.1 dan Bab 7.3).
- **Sesi per tab.** Sesi disimpan di `sessionStorage` (hanya tab ini) kecuali *Remember Me* dicentang. Dua tab bisa memakai dua akun berbeda.
- Halaman login tidak menampilkan petunjuk kata sandi.

### 5.2.3 Lapisan API — ✅ berjalan (mode pengembangan)

Plugin middleware menyediakan endpoint REST untuk `login`, `me`, `users`, `settings`, `equipment`, `alarms`, `functional-test`, dan `device-link`. Setiap endpoint memeriksa token dan izin.

- Hanya aktif pada mode pengembangan (`npm run dev`); build produksi tidak menyertakan API.
- Penulisan dilakukan atomik. Setiap perubahan dibaca, diubah, dan ditulis dalam satu langkah sinkron, sehingga dua permintaan bersamaan tidak saling menimpa.

### 5.2.4 Mesin evaluasi (engine) — ✅ berjalan dan diuji

Setiap pembacaan, dari sumber apa pun (Functional Test, COM port, MQTT, atau skrip), melewati satu fungsi `ingest` di `server/engine.js`. Di sana pembacaan dinilai, diberi durasi, dibandingkan dengan alarm yang sudah ada, dan menghasilkan alarm.

- **R-01** (T > 55.0 °C) aktif setelah **3 detik** bertahan, **R-02** (T > 70.0 °C) setelah **2 detik**. Waktu diukur dari timestamp pembacaan.
- **R-03, R-04, R-05** langsung, karena DESC tidak menyebut durasi untuk aturan ini.
- **R-06** (data lebih dari 10 detik tidak masuk): pompa ditandai STALE dan satu alarm dibuat. Pengatur waktu memeriksa setiap detik di server, sehingga tetap berjalan meski tidak ada peramban yang terbuka.
- **Anti-banjir:** satu alarm per mesin dan aturan selama alarm itu belum diakui. Alarm buatan tangan tidak ikut dihitung, sehingga alarm lama tidak memblokir alarm baru.
- **Status** diputuskan oleh server dan ditampilkan apa adanya oleh browser (satu sumber kebenaran).

> **Catatan perbaikan.** Pada percobaan awal, browser menghitung ulang status tanpa durasi dan menimpa status server. Akibatnya status tampak Normal untuk suhu 75 °C. Perbaikannya: status hanya dihitung oleh engine (Bab 8.3).

### 5.2.5 Sumber data — ✅ berjalan dan diuji (tanpa perangkat)

Tiga sumber, satu format pesan. Format: satu objek JSON per baris atau per pesan, dengan `device_id`, `timestamp` (ISO 8601), dan `metrics`. Nilai di luar rentang fisik yang wajar ditolak.

| Sumber | Status | Keterangan |
|---|---|---|
| Functional Test | ✅ | Simulasi bertahap di server; satu langkah per detik; timestamp server. |
| MQTT | ✅ diuji | Broker Aedes tertanam di port 1883 (atau `MQTT_URL` eksternal). Klien berlangganan `iiot/pump01/telemetry` dan `iiot/pump01/status` (LWT). Diuji end-to-end: 4 pesan diterima, R-01 satu kali. |
| COM port (serial) | 🟡 diuji sebagian | Modul dan pemisah baris diuji dengan potongan data (tes otomatis). **Tidak diuji dengan perangkat**: komputer uji tidak punya port serial. |

Halaman **Device Link** (Engineer dan Management) menampilkan daftar port, tombol hubungkan dan putuskan, status MQTT, log pesan, dan sakelar *Terapkan pembacaan ke pompa*. Sakelar mematikan penerapan tanpa mematikan log.

### 5.2.6 Pengujian otomatis — ✅

| Berkas | Kasus | Cakupan |
|---|---|---|
| `src/utils/*.test.mjs` | 92 | Aturan, durasi (batas 2.99 dan 3.00 detik), seleksi alarm, sparkline, simulasi, izin |
| `server/*.test.mjs` | 38 | Engine (durasi, duplikasi, R-06), autentikasi (scrypt, token, pembatasan), format pesan, Device Link, dan MQTT end-to-end |

## 5.3 Perangkat Keras — ⏸ rancangan

Perangkat keras (ESP32, DS18B20, MPU6050, transduser tekanan, ACS712) **belum dirakit dan belum diuji**. Wiring yang dirancang ada di Bab 3.4. Konfirmasi pin dan pengujian fisik dilakukan setelah perakitan.

> [ISI OLEH HENRY] Jika perangkat sudah dirakit: foto rangkaian, konfirmasi pin sesuai Bab 3.4, dan hasil pembacaan sensor pertama. Jika belum, bagian ini tetap ditulis sebagai rancangan.

## 5.4 Integrasi Perangkat Keras dan Perangkat Lunak — 🟡 jalur MQTT berjalan; perangkat belum

Jalur `ESP32 → MQTT → backend → HMI` berjalan dengan **simulator** di komputer: pesan MQTT diterima, dinilai engine, disimpan, dan tampil di HMI. Yang belum ada adalah perangkat fisik yang mengirim pesan itu.

Jika perangkat dirakit, perlu dicatat: lama pengiriman dari sensor ke layar (NFR-1) dan perilaku saat Wi-Fi putus (TC-05 dan TC-06 dengan perangkat).
