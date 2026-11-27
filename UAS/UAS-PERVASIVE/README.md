# UAS-PERVASIVE — Industrial Equipment Monitoring (Prototype)

Web HMI untuk memantau kesehatan peralatan industri: status mesin, parameter telemetri, alarm, dan tren historis. Dibuat untuk laporan akhir mata kuliah Pervasive / Ubiquitous Computing (sesuai `../DESC.md.txt`).

> **Status: prototype.** Data masih statis (`server/db.json`). Belum ada sensor, MQTT, atau Rules Engine live. Lihat bagian *Batasan yang diketahui*.

---

## Menjalankan

Prasyarat: Node.js 18+ dan npm.

```bash
npm install
npm run dev          # http://localhost:5173
```

Akses dari perangkat lain dalam satu jaringan (mis. HP):

```bash
npm run dev:lan      # lalu buka http://<IP-PC>:5173 dari perangkat lain
```

Skrip lain:

| Perintah | Fungsi |
|---|---|
| `npm run build` | Build produksi ke `dist/` |
| `npm run preview` | Menjalankan hasil build. **Catatan:** API `/api` hanya hidup di mode dev, jadi preview tidak punya data. |
| `npm test` | Menjalankan tes fungsi murni (`src/utils/*.test.mjs`) |
| `npm run reset-data` | Mengembalikan `server/db.json` ke data demo (`server/db.seed.json`) |

## Akun demo

Password semua akun: **`1234`**

| ID | Nama | Peran | Zona |
|---|---|---|---|
| `operator` | Budi Santoso | Plant Operator | Zone A |
| `engineer` | Siti Rahma | Maintenance / Reliability Engineer | Zone B |
| `manager` | Agus Wibowo | Management | All Zones |

---

## Halaman dan cakupan requirement (DESC)

| Halaman | Route | Cakupan DESC |
|---|---|---|
| Login | `/login` | Autentikasi sederhana (tanpa token) |
| Dashboard (Site Overview) | `/dashboard` | Halaman 1: kartu status per mesin (Normal/Warning/Critical), KPI, status konektivitas, sparkline dari data, Recent Alarms (hari ini, belum selesai, maks 5) |
| Equipment | `/equipment` | Kelola daftar mesin (tambah, ubah, hapus) |
| Equipment Detail | `/equipment/:id` | Halaman 2: radial gauge dengan segmen threshold dan label sumber data (Physical/Simulated), skema komponen pompa (P-101), tile metrik dengan sparkline, riwayat alarm 3 terbaru, Performance Trend |
| Historical Trends | `/trends` | Halaman 3: grafik deret waktu per parameter, rentang 15 menit / 1 jam / 24 jam / 7 hari, garis threshold kuning (warning) dan merah (critical) |
| Alarms | `/alarms` | Halaman 4: log alarm (waktu, ID, mesin, parameter, nilai, rule, threshold, severity), tombol Acknowledge yang menyimpan nama operator dan waktu |
| Settings | `/settings` | Kelola akun pengguna |

Mesin yang dipantau: G-01 Genset A, P-101 Pump (pompa sentrifugal, parameter sesuai DESC), CH-01 Chiller, M-301 Motor, C-201 Compressor, CV-02 Conveyor.

---

## Struktur folder

```
UAS-PERVASIVE/
├── README.md                 dokumen ini
├── index.html                titik masuk HTML
├── vite.config.js            Vite + plugin API JSON (dev saja)
├── package.json              skrip dan dependensi
├── public/assets/            ikon dan grafik SVG (ikon navigasi, sparkline lama)
├── server/
│   ├── jsonApiPlugin.js      API REST sederhana di atas db.json (dev middleware)
│   ├── db.json               data yang dibaca/ditulis aplikasi
│   └── db.seed.json          salinan data demo bersih (untuk reset)
└── src/
    ├── main.jsx, App.jsx     routing
    ├── api.js                pemanggil fetch ke /api
    ├── context/              AuthContext (sesi), DataContext (data + aksi CRUD)
    ├── components/           AppLayout, Sparkline, RadialGauge, TrendChart, Dialog, ProtectedRoute
    ├── pages/                satu file per halaman (+ .css)
    └── utils/                fungsi murni: sparkline.js, alarms.js (+ tes .test.mjs)
```

## Kontrak data (`server/db.json`)

- **`users`**: `technicianId`, `password`, `name`, `role`, `zone`.
- **`equipment`**: `id`, `name`, `status` (`Normal` | `Warning` | `Critical`), `connectivity` (`ONLINE` | `OFFLINE` | `STALE`), `metric`, `value`, `unit`, `graph`, `alert`, `sparkline` (angka, 12 titik, titik terakhir = nilai kartu), `detail` (`zone`, `metrics`, `trend`, dan untuk pompa: `schema: "pump"` dan `history` per rentang).
- **`alarms`**: `id`, `timestamp` (ISO 8601), `machineId`, `machineName`, `parameter`, `value`, `rule`, `threshold`, `severity` (`Warning` | `Critical`), `acknowledged`, `ackBy`, `ackTimestamp`.
- **`settings`**: `companyName`.

Edit data lewat aplikasi (CRUD) langsung menulis ke `db.json`. Sebelum commit, jalankan `npm run reset-data` jika data uji ikut tersimpan.

---

## Batasan yang diketahui

- **Data statis.** Nilai telemetri, `connectivity`, dan `sparkline` tidak berubah sendiri; tidak ada simulator atau sensor. Status ONLINE/OFFLINE/STALE belum dihitung dari waktu data terakhir.
- **Tidak ada Rules Engine live.** Status dan alarm dibuat manual (atau dari data demo), bukan dihitung dari threshold.
- **API hanya daftar penuh untuk GET.** Tidak ada endpoint GET satu item (`/api/alarms/:id`); aplikasi memuat daftar lengkap.
- **Tanpa autentikasi API.** Password disimpan plaintext di `db.json` dan semua endpoint `/api` terbuka. Jangan jalankan `npm run dev:lan` di jaringan yang tidak dipercaya.
- **Hak akses per peran belum diterapkan.** Ketiga peran melihat dan dapat mengubah hal yang sama.
- **Tombol Work Order belum ada.** Akan ditambahkan setelah fiturnya tersedia.
- **Tidak ada perangkat keras.** ESP32, MQTT, dan sensor berstatus HOLD di DESC dan belum diimplementasikan.

## Functional Test (halaman uji)

Halaman `/functional-test` menaikkan atau menurunkan nilai pompa P-101 **secara bertahap** (satu langkah per detik) menuju target, supaya aturan alarm bisa diuji langsung di layar.

- **Akses:** hanya akun Management dan Maintenance / Reliability Engineer. Server juga menolak peran lain (403), jadi tidak cukup dengan menyembunyikan menu.
- **Yang ditulis:** setiap langkah menulis nilai ke `server/db.json`. Reset (`Reset to demo data`, atau `npm run reset-data`) mengembalikan data demo.
- **Alarm otomatis:** alarm dibuat saat status pompa **naik** ke Warning atau Critical, satu alarm per aturan yang terpicu. Tidak dibuat ulang selama status bertahan, dan tidak dibuat saat status turun.
- **Sumber nilai:** nilai ini hasil simulasi, bukan pembacaan sensor.
