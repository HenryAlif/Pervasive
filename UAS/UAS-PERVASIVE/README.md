# UAS-PERVASIVE: Monitoring Pompa Industri

Aplikasi web (HMI) untuk memantau kesehatan pompa sentrifugal industri: temperatur, getaran, tekanan, dan arus motor. Engine aturan menilai setiap pembacaan, menentukan status (Normal, Warning, Critical), dan membuat alarm. Aplikasi dibuat untuk laporan akhir mata kuliah Pervasive / Ubiquitous Computing; rancangan lengkap ada di `../DESC.md.txt`, dan laporannya di `../LAPORAN/`.

> **Status:** prototipe yang berjalan. Pembacaan diuji dengan **simulator** (Functional Test dan MQTT dengan format perangkat). Sensor fisik dan ESP32 **belum dirakit**. Lihat [Batasan yang diketahui](#batasan-yang-diketahui).

---

## Daftar isi

1. [Fitur](#fitur)
2. [Menjalankan](#menjalankan)
3. [Akun demo dan hak akses](#akun-demo-dan-hak-akses)
4. [Halaman](#halaman)
5. [Aturan alarm](#aturan-alarm)
6. [Sumber data](#sumber-data)
7. [API](#api)
8. [Struktur folder](#struktur-folder)
9. [Kontrak data](#kontrak-data-serverdbjson)
10. [Pengujian](#pengujian)
11. [Berkas lokal](#berkas-lokal)
12. [Batasan yang diketahui](#batasan-yang-diketahui)
13. [Dokumen terkait](#dokumen-terkait)

---

## Fitur

| Fitur | Fungsi |
|---|---|
| Monitoring | Dashboard dengan kartu per mesin, KPI, sparkline, dan panel alarm terbaru. |
| Engine aturan | Menilai setiap pembacaan terhadap aturan R-01 sampai R-06, termasuk syarat durasi. |
| Alarm | Membuat satu alarm per aturan yang baru aktif; alarm bisa diakui oleh operator. |
| Hak akses | Tiga peran dengan izin berbeda, ditegakkan di server dan di antarmuka. |
| Autentikasi | Kata sandi di-hash (scrypt), sesi berupa token bertanda tangan selama 8 jam. |
| Functional Test | Menaikkan nilai pompa bertahap dari layar, untuk menguji aturan. |
| Device Link | Menghubungkan COM port dan MQTT; pembacaan dari keduanya masuk ke engine yang sama. |
| Tren dan gauge | Grafik tren per rentang waktu dan gauge dengan zona threshold. |

---

## Menjalankan

**Prasyarat:** Node.js 20 atau lebih baru, dan npm. (`aedes` dan `serialport` membutuhkan Node 20+.)

```bash
npm install
npm run dev          # http://localhost:5173
```

Untuk membuka dari perangkat lain dalam satu jaringan (misalnya ponsel):

```bash
npm run dev:lan      # lalu buka http://<IP-PC>:5173 dari perangkat lain
```

Catatan:

- Saat pertama dijalankan, server membuat `server/.session-secret` (rahasia penanda tangan token). Berkas ini tidak ikut di repo.
- API `/api` hanya hidup di mode dev. `npm run preview` menjalankan build tanpa API, jadi tidak ada data.
- `npm install` mungkin menampilkan peringatan untuk `@serialport/bindings-cpp` yang meminta persetujuan skrip. Itu tidak menghalangi aplikasi berjalan tanpa COM port.

### Skrip npm

| Perintah | Fungsi |
|---|---|
| `npm run dev` | Menjalankan server pengembangan (Vite dan API). |
| `npm run dev:lan` | Sama seperti `dev`, tetapi bisa diakses dari jaringan lokal. |
| `npm run build` | Membangun versi produksi ke `dist/`. |
| `npm run preview` | Menjalankan hasil build (tanpa API). |
| `npm test` | Menjalankan 92 tes fungsi murni dan utilitas di `src/utils/`. |
| `node --test server/*.test.mjs` | Menjalankan 38 tes server: engine, autentikasi, format pesan, Device Link, dan MQTT. |
| `npm run reset-data` | Mengembalikan `server/db.json` ke data demo (`server/db.seed.json`). |
| `npm run set-reading -- <kunci> <nilai>` | Menulis satu pembacaan pompa lewat engine dan mencetak statusnya. Lihat [di bawah](#skrip-set-reading). |

#### Skrip set-reading

```bash
npm run set-reading -- temperature 60
# P-101: temperature = 60 °C
# P-101 -> Normal, alarms created: 0
```

Kunci yang diterima: `temperature`, `vibration_rms`, `discharge_pressure`, `motor_current`. Nilai yang di luar rentang ditolak dan berkas tidak diubah.

Skrip ini memakai engine yang sama dengan aplikasi, sehingga status dan alarm ikut berubah. **Perlu dipahami:** setiap pemanggilan adalah satu pembacaan, dan memori durasi hidup di dalam satu proses server. Karena itu, aturan **berdurasi** (R-01 dan R-02) tidak bisa dipicu dengan dua pemanggilan CLI terpisah. Aturan langsung (R-03, R-04, R-05) terpicu seketika. Untuk menguji durasi, gunakan Functional Test atau MQTT, yang mengirim beberapa pembacaan dalam satu proses.

Untuk menguji tanpa mengubah data asli, arahkan ke salinan:

```bash
DB_PATH=/tmp/salinan.json npm run set-reading -- vibration_rms 5
```

---

## Akun demo dan hak akses

Semua akun demo memakai kata sandi **`1234`**. Kata sandi disimpan sebagai hash scrypt di `db.json`, dan halaman login tidak menampilkan petunjuk apa pun.

| ID | Nama | Peran | Zona |
|---|---|---|---|
| `operator` | Budi Santoso | Plant Operator | Zone A |
| `engineer` | Siti Rahma | Maintenance / Reliability Engineer | Zone B |
| `manager` | Agus Wibowo | Management | All Zones |

Izin per peran (`src/utils/permissions.js`). Server menolak permintaan yang tidak diizinkan dengan status 403; antarmuka hanya menyembunyikan kontrol dan mengalihkan halaman.

| Izin | Operator | Engineer | Management |
|---|:---:|:---:|:---:|
| Melihat dashboard, mesin, alarm, dan tren | ✓ | ✓ | ✓ |
| Mengakui alarm (*acknowledge*) | ✓ | ✓ | |
| Membuat dan menghapus alarm manual | | ✓ | |
| Menambah, mengubah, dan menghapus mesin | | ✓ | |
| Functional Test | | ✓ | ✓ |
| Device Link (COM port dan MQTT) | | ✓ | ✓ |
| Mengelola akun dan nama perusahaan | | | ✓ |

Catatan tentang sesi: setiap tab menyimpan sesinya sendiri (`sessionStorage`), kecuali *Remember Me* dicentang (`localStorage`). Karena itu, dua tab di satu browser bisa memakai dua akun berbeda. Token kedaluwarsa setelah 8 jam. Lima kali gagal masuk memicu jeda 30 detik untuk akun tersebut.

---

## Halaman

| Halaman | Route | Izin | Fungsi |
|---|---|---|---|
| Login | `/login` | publik | Masuk dengan ID teknisi dan kata sandi. |
| Dashboard | `/dashboard` | lihat | Kartu status per mesin, KPI, konektivitas, sparkline, dan alarm terbaru yang belum diakui. |
| Equipment | `/equipment` | lihat (ubah: Engineer) | Daftar mesin; tambah, ubah, dan hapus untuk Engineer. |
| Equipment Detail | `/equipment/:id` | lihat | Gauge tiga zona, skema pompa, tile metrik dengan label sumber data, riwayat alarm, dan tren. |
| Trends | `/trends` | lihat | Grafik deret waktu per parameter (15 menit, 1 jam, 24 jam, 7 hari) dengan garis threshold. |
| Alarms | `/alarms` | lihat | Log alarm dengan filter severity dan tombol *Acknowledge*. |
| Functional Test | `/functional-test` | functional_test | Menaikkan nilai pompa bertahap (satu langkah per detik) menuju target, dengan penghitung durasi R-01 dan R-02 dan panel "Cara kerja". |
| Device Link | `/device-link` | device_link | Daftar COM port, hubungkan dan putuskan, status MQTT, log pesan, dan sakelar *Terapkan pembacaan ke pompa*. |
| Settings | `/settings` | lihat (akun: Management) | Profil sendiri; akun pengguna dan nama perusahaan untuk Management. |

Mesin yang dipantau: G-01 Genset A, P-101 Pump (pompa sentrifugal dengan aturan lengkap), CH-01 Chiller, M-301 Motor, C-201 Compressor, dan CV-02 Conveyor. Hanya **P-101** yang dinilai engine; mesin lain tetap status data demo.

---

## Aturan alarm

Aturan dari DESC 5.1, dinilai oleh `server/engine.js` pada setiap pembacaan.

| Aturan | Kondisi | Level | Syarat waktu |
|---|---|---|---|
| R-01 | Temperatur > 55.0 °C | Warning | bertahan ≥ 3 detik |
| R-02 | Temperatur > 70.0 °C | Critical | bertahan ≥ 2 detik |
| R-03 | Getaran RMS > 2.8 mm/s | Warning | seketika |
| R-04 | Getaran RMS > 4.5 mm/s | Critical | seketika |
| R-05 | Arus > 0.8 A **dan** tekanan < 0.3 bar | Critical (dry-running) | seketika |
| R-06 | Tidak ada data lebih dari 10 detik | STALE, alarm Warning | pengatur waktu server, 1 Hz |

Cara kerja:

- **Durasi diukur dari timestamp pembacaan** (waktu sensor), bukan dari jam server. Ini membuat hasilnya tidak bergantung pada jeda jaringan. Akibatnya, jam perangkat harus benar.
- Pembacaan yang kembali normal **mengulang penghitung dari nol**.
- **Status dihitung server.** Level tertinggi dari aturan yang sudah memenuhi syarat menjadi status pompa. Browser hanya menampilkan apa yang disimpan server.
- **Anti-banjir:** satu alarm per mesin dan aturan selama alarm itu belum diakui. Alarm buatan tangan tidak ikut dihitung, sehingga alarm lama tidak memblokir alarm baru.
- R-06 dicatat sebagai **Warning**, karena log alarm hanya memiliki Warning dan Critical.

---

## Sumber data

Ada tiga cara pembacaan masuk. Semuanya lewat `ingest` di `server/engine.js`, sehingga aturan yang diterapkan sama.

### 1. Functional Test (simulasi di server)

Browser meminta server menaikkan nilai satu langkah per detik. Server yang menyimpan dan menilai setiap langkah, jadi simulasi tetap berjalan meski Anda pindah halaman.

### 2. MQTT

Server berlangganan dua topik pada broker:

| Topik | Isi |
|---|---|
| `iiot/pump01/telemetry` | Pembacaan (JSON, lihat format di bawah). |
| `iiot/pump01/status` | Status perangkat (*Last Will*): `{"device_id": "...", "connectivity": "ONLINE" \| "OFFLINE"}`. |

Broker default adalah **Aedes tertanam** di port 1883 (JavaScript murni, tanpa instalasi). Isi kolom *URL broker* di Device Link untuk memakai broker lain, misalnya Mosquitto: `mqtt://127.0.0.1:1883`. Aktifkan dari halaman Device Link. Broker baru menerima pesan setelah status MQTT `connected`; pesan yang dikirim sebelum itu hilang.

Contoh mengirim pembacaan dengan klien MQTT (Node.js, paket `mqtt`):

```js
import mqtt from "mqtt";
const client = mqtt.connect("mqtt://127.0.0.1:1883");
client.on("connect", () => {
  client.publish("iiot/pump01/telemetry", JSON.stringify({
    device_id: "ESP32-PUMP-01",
    timestamp: new Date().toISOString(),
    metrics: { temperature: 60 },
  }), () => client.end());
});
```

### 3. COM port (serial)

Perangkat yang tersambung lewat USB-serial mengirim satu baris JSON per pembacaan (diakhiri `\n`). Baud default **115200**. Baris yang tidak valid dicatat di log dan tidak menyentuh data.

```text
{"device_id":"ESP32-PUMP-01","timestamp":"2026-11-30T09:00:00.120Z","metrics":{"temperature":42.5}}
```

Di Device Link, pilih port dari daftar, pilih baud, lalu tekan **Hubungkan**. Jika tidak ada COM port terdeteksi, daftar akan kosong. Komputer pengembangan yang digunakan untuk pengujian tidak memiliki port serial, sehingga jalur ini hanya diuji dengan data potongan (lihat [Pengujian](#pengujian)).

### Format pesan (MQTT dan COM port)

| Field | Wajib | Aturan |
|---|:---:|---|
| `device_id` | tidak | Identitas perangkat (default `unknown`). |
| `timestamp` | ya | ISO 8601. Waktu sensor; dipakai untuk durasi. |
| `metrics` | ya | Objek berisi kunci di bawah. Kunci tidak dikenal ditolak. |
| `data_source` | tidak | Per metrik: `PHYSICAL_SENSOR` atau `SIMULATED`. Diterima dan divalidasi, tetapi belum ditampilkan di antarmuka. |

Rentang nilai yang diterima (di luar rentang, pesan ditolak):

| Kunci | Satuan | Rentang |
|---|---|---|
| `temperature` | °C | −55 s.d. 200 |
| `vibration_rms` | mm/s | 0 s.d. 50 |
| `discharge_pressure` | bar | 0 s.d. 20 |
| `motor_current` | A | 0 s.d. 50 |

Pembacaan dari MQTT atau COM port mengubah pompa P-101. Pembacaan bisa dimatikan sementara dengan sakelar *Terapkan pembacaan ke pompa* di Device Link; pesan tetap tercatat di log.

---

## API

Semua endpoint di bawah `/api` (hanya mode dev) membutuhkan header `Authorization: Bearer <token>`, kecuali `login`.

| Metode dan path | Izin | Fungsi |
|---|---|---|
| `POST /login` | publik | Mengembalikan token dan data akun. |
| `GET /me` | sesi | Akun aktif dan daftar izinnya. |
| `GET /users` | lihat (semua) / kelola akun (lainnya) | Daftar akun; kelola akun hanya Management. |
| `POST`, `PATCH`, `DELETE /users/:id` | kelola akun | Tambah, ubah, hapus akun. |
| `GET /settings` | sesi | Nama perusahaan. |
| `PATCH /settings` | kelola akun | Ubah nama perusahaan. |
| `GET /equipment`, `GET /alarms` | lihat | Daftar mesin dan alarm. |
| `POST`, `PATCH`, `DELETE /equipment/:id` | kelola mesin | Tambah, ubah, hapus mesin. |
| `POST /alarms` | kelola alarm | Buat alarm manual. |
| `PATCH /alarms/:id` | akui (`acknowledged: true`) atau kelola alarm | Akui alarm. Pengakuan dicatat dari token, sekali saja. |
| `DELETE /alarms/:id` | kelola alarm | Hapus alarm. |
| `GET /functional-test/state` | functional_test | Penghitung durasi R-01 dan R-02. |
| `POST /functional-test/step` | functional_test | Satu pembacaan simulasi `{key, value}`. |
| `POST /functional-test/reset` | functional_test | Mengembalikan data ke seed dan membersihkan memori engine. |
| `GET /device-link/state` | device_link | Status COM port, MQTT, dan sakelar ingest. |
| `GET /device-link/ports` | device_link | Daftar COM port yang terdeteksi. |
| `GET /device-link/log?channel=serial\|mqtt` | device_link | Log terakhir. |
| `POST /device-link/serial/connect` | device_link | Hubungkan `{path, baudRate}`. |
| `POST /device-link/serial/disconnect` | device_link | Putuskan COM port. |
| `PATCH /device-link/mqtt` | device_link | `{enabled, url}`: nyalakan atau matikan MQTT. |
| `PATCH /device-link/ingest` | device_link | `{enabled}`: terapkan atau tidak pembacaan ke pompa. |

Token tidak valid atau kedaluwarsa menghasilkan 401. Pelanggaran izin menghasilkan 403.

---

## Struktur folder

```
UAS-PERVASIVE/
├── README.md                  dokumen ini
├── index.html                 titik masuk HTML
├── vite.config.js             Vite + plugin API (dev saja)
├── package.json               skrip dan dependensi
├── public/assets/             ikon dan grafik SVG
├── scripts/
│   ├── set-reading.mjs        menulis satu pembacaan pompa lewat engine
│   └── hash-passwords.mjs     mengubah kata sandi teks biasa menjadi hash (idempoten)
├── server/
│   ├── jsonApiPlugin.js       router API; memeriksa token dan izin setiap permintaan
│   ├── db.js                  penyimpanan: baca-ubah-tulis sinkron, tulis atomik
│   ├── auth.js                hash scrypt, token HMAC, pembatasan percobaan masuk
│   ├── engine.js              ingest: satu-satunya tempat pembacaan dinilai
│   ├── device-link.js         konfigurasi dan orkestrasi COM port dan MQTT
│   ├── hardware.js            driver serial (serialport) dan MQTT (mqtt, Aedes)
│   ├── ingest-format.js       parser dan validasi pesan (satu format untuk dua jalur)
│   ├── schema.sql             skema SQLite (rancangan, belum dihubungkan)
│   ├── reference_rules.sql    aturan alarm sebagai data referensi
│   ├── db.json                data yang dibaca dan ditulis aplikasi
│   └── db.seed.json           salinan data demo bersih (untuk reset)
├── src/
│   ├── main.jsx, App.jsx      routing
│   ├── api.js                 pemanggil fetch ke /api; menyimpan token
│   ├── context/               AuthContext (sesi), DataContext (data dan aksi)
│   ├── components/            AppLayout, ProtectedRoute, Sparkline, RadialGauge, TrendChart, Dialog
│   ├── pages/                 satu berkas per halaman (+ .css)
│   └── utils/                 fungsi murni, dengan tesnya
│       ├── rules.js           klasifikasi R-01..R-05 dan level
│       ├── duration.js        penghitung durasi R-01 dan R-02
│       ├── evaluate.js        evaluasi pompa, status, dan alarm per transisi
│       ├── permissions.js     peran dan izin (dipakai server dan antarmuka)
│       ├── alarms.js          seleksi alarm untuk dashboard dan mesin
│       ├── simulate.js        langkah simulasi menuju target
│       └── sparkline.js       pembentukan grafik garis kecil
└── server/*.test.mjs, src/utils/*.test.mjs   tes otomatis
```

---

## Kontrak data (`server/db.json`)

- **`users`**: `technicianId`, `password` (hash scrypt, format `scrypt$N$r$p$salt$hash`), `name`, `role`, `zone`.
- **`equipment`**: `id`, `name`, `status` (`Normal` | `Warning` | `Critical`), `connectivity` (`ONLINE` | `STALE`), `lastSeen` (ISO 8601, waktu sensor terakhir), `lastDerivedStatus` dan `statusDerived` (diisi engine untuk pompa), `value`, `sparkline`, dan `detail` (zona, metrik, tren, dan untuk pompa: `schema: "pump"`).
- **`alarms`**: `id`, `timestamp`, `machineId`, `machineName`, `parameter`, `value`, `rule`, `threshold`, `severity` (`Warning` | `Critical`), `acknowledged`, `ackBy`, `ackTimestamp`, dan `source` (`engine` untuk alarm dari aturan, tidak ada untuk alarm buatan tangan).
- **`settings`**: `companyName`.

Edit lewat aplikasi langsung menulis ke `db.json`. Sebelum commit, jalankan `npm run reset-data` agar data uji tidak ikut tersimpan.

Skema SQLite (`server/schema.sql`) adalah rancangan: sudah diverifikasi dapat dibuat, tetapi aplikasi masih membaca `db.json`.

---

## Pengujian

| Perintah | Jumlah | Cakupan |
|---|---:|---|
| `npm test` | 92 | Aturan, durasi (batas 2.99 dan 3.00 detik), seleksi alarm, sparkline, simulasi, izin. |
| `node --test server/*.test.mjs` | 38 | Engine (durasi, anti-banjir, R-06), autentikasi (scrypt, token, pembatasan), format pesan, Device Link, dan MQTT end-to-end. |

Tes MQTT menyalakan broker Aedes di port 1883 secara lokal. Jika port itu sedang dipakai program lain, tes akan gagal; tutup program tersebut lalu jalankan ulang.

Pengujian skenario (TC-01 sampai TC-08) dan bukti screenshot ada di `../LAPORAN/` (Bab 7 dan folder `evidence/`).

---

## Berkas lokal

Berkas berikut dibuat saat aplikasi berjalan. Semuanya di-`.gitignore`:

| Berkas | Isi |
|---|---|
| `server/.session-secret` | Rahasia penanda tangan token. Dibuat otomatis saat pertama dipakai. Jangan dibagikan. |
| `server/device-link.config.json` | Konfigurasi COM port, MQTT, dan sakelar ingest. |
| `server/*.tmp` | Sisa tulis atomik. Seharusnya tidak ada; jika muncul, aman dihapus. |

---

## Batasan yang diketahui

- **Tanpa sensor fisik.** ESP32 dan sensor belum dirakit. Semua pengujian skenario memakai simulator, dan hasilnya tidak membuktikan perilaku sensor sungguhan.
- **COM port belum diuji dengan perangkat.** Komputer pengembangan tidak memiliki port serial. Jalur ini diuji dengan data potongan dan pesan rusak.
- **Aturan hanya untuk P-101.** Mesin lain tetap status data demo.
- **Durasi lewat CLI tidak berfungsi.** Lihat [skrip set-reading](#skrip-set-reading).
- **Tidak ada HTTPS.** Token dikirim lewat HTTP. Aman hanya untuk jaringan tertutup.
- **MQTT tanpa autentikasi** pada broker tertanam. Jangan dibuka ke jaringan yang tidak dipercaya.
- **API hanya di mode dev.** Build produksi tidak menyertakan server.
- **Sinkronisasi dengan polling** setiap 2 detik; perubahan di perangkat lain terlihat dalam jeda itu.
- **Label sumber data belum ditampilkan.** `data_source` diterima tetapi tidak terlihat di antarmuka.
- **Tidak ada histeresis.** Nilai yang naik-turun di sekitar batas bisa membuat status berkedip.
- **Usability** baru dievaluasi secara heuristik; belum diuji dengan pengguna.

---

## Dokumen terkait

- `../DESC.md.txt`: rancangan dan aturan (sumber acuan).
- `../TESTPLAN.md`: rencana pengujian TC-01 sampai TC-08.
- `../LAPORAN/`: laporan akhir. Bangun dengan `bash build.sh` (HTML dan DOCX) dan `node render-pdf.mjs` (PDF).
