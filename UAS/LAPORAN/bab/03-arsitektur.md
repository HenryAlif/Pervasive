# BAB 3 — PERANCANGAN ARSITEKTUR SISTEM (RANCANGAN)

> **Status bab:** Bab ini menjelaskan **rancangan**. Sebagian besar belum diimplementasikan (lihat Bab 5). Setiap komponen diberi label status.

## 3.1 Arsitektur Lima Lapis

| Lapis | Komponen | Fungsi | Status |
|---|---|---|---|
| 1. Sensing | Sensor DS18B20 (temperatur), MPU6050 (getaran), sensor tekanan dan arus (atau simulasi) | Pembacaan parameter fisik pompa | ⏸ Rancangan |
| 2. Edge computing | Mikrokontroler ESP32 | Sampling 1 Hz, hitung RMS getaran, kemas data JSON | ⏸ Rancangan |
| 3. Komunikasi | MQTT over Wi-Fi dengan broker Mosquitto, Last Will and Testament | Transport telemetri dan status perangkat | ⏸ Rancangan |
| 4. Backend dan analitik | Node.js: subscriber MQTT, rules engine, penyimpanan, WebSocket | Evaluasi aturan, penyimpanan, distribusi data | 🟡 Sebagian: penyimpanan dan API REST ada sebagai JSON; MQTT dan rules engine belum ada |
| 5. Aplikasi HMI | Web app React (Vite): Dashboard, Detail, Trends, Alarms | Tampilan dan interaksi pengguna | ✅ Berjalan |

## 3.2 Alur Data (DFD)

```
[Sensor fisik] --(1-Wire, I2C, ADC)--> [ESP32]
[ESP32] --(MQTT publish iiot/pump01/telemetry, 1 Hz)--> [Broker Mosquitto]
[Broker] --(MQTT subscribe)--> [Backend: rules engine dan penyimpanan]
[Backend] --(REST / WebSocket)--> [HMI web: desktop dan smartphone]
```

> Hanya panah terakhir (backend ke HMI) yang berjalan dalam bentuk sederhana, dengan data statis. Bagian lain adalah rancangan.

## 3.3 Skema Pesan

Topik telemetri `iiot/pump01/telemetry` (rancangan) memuat `device_id`, `timestamp` (ISO 8601), `status`, dan `metrics` (temperature, vibration_rms, discharge_pressure, motor_current). Field `data_source` menandai `PHYSICAL_SENSOR` atau `SIMULATED` untuk tiap metrik.

Topik alarm `iiot/pump01/alarm` (rancangan) memuat `alarm_id`, `rule_triggered`, `severity`, `parameter`, `trigger_value`, `threshold`, dan status acknowledge.

Topik status `iiot/pump01/status` memakai LWT: `{"connectivity": "OFFLINE"}` saat koneksi putus dan `{"connectivity": "ONLINE"}` saat pulih.

Kontrak data yang sudah berjalan di aplikasi (`server/db.json`) memakai nama field yang sejalan untuk alarm (`timestamp`, `severity`, `acknowledged`, `ackBy`, `ackTimestamp`), sehingga pesan rancangan dapat dipetakan langsung ke data yang sudah dipakai HMI.

## 3.4 Spesifikasi Perangkat Keras (Rancangan)

| Komponen | Model | Pin ESP32 | Rentang ukur | Keterangan |
|---|---|---|---|---|
| Mikrokontroler | ESP32 NodeMCU-32S | Wi-Fi 2.4 GHz | – | Edge controller |
| Sensor suhu | DS18B20 waterproof | GPIO 4 (1-Wire, pull-up 4.7 kΩ) | −55 s.d. +125 °C | Casing |
| Sensor getaran | MPU6050 accelerometer | GPIO 21 (SDA), GPIO 22 (SCL) | ±2 g / ±4 g (I2C) | Bearing |
| Sensor tekanan | Pressure transducer (atau simulasi) | GPIO 34 (ADC) | 0 – 10 bar | Pipa keluar |
| Sensor arus | ACS712 (atau simulasi) | GPIO 35 (ADC) | 0 – 20 A | Motor pompa |

> [ISI OLEH HENRY] Wiring diagram bergambar dan konfirmasi pin sesuai perakitan fisik. Tabel di atas adalah rancangan dari DESC 2.4 dan belum diverifikasi dengan perangkat nyata.

## 3.5 Diagram Arsitektur

Gambar 3.1 menunjukkan lima lapis arsitektur beserta status implementasi tiap komponen. Warna kotak mengikuti status: hijau berjalan, kuning sebagian, dan biru putus-putus rancangan.

![Gambar 3.1 — Arsitektur lima lapis dengan status implementasi](diagram/arsitektur.png)

## 3.6 Model Data

Gambar 3.2 memperlihatkan model data yang dirancang dalam SQLite (`server/schema.sql`). Skema ini sudah diverifikasi: dapat dibuat dengan bersih, dapat dijalankan dua kali tanpa galat, dan seluruh data demonstrasi (users 3, settings 1, equipment 6, metrics 24, zona gauge 15, alarm 8) dapat dimuat tanpa melanggar constraint. Aplikasi saat ini masih membaca `db.json`; SQLite belum dihubungkan ke aplikasi.

![Gambar 3.2 — Model entitas-relasi](diagram/er-database.png)

Keputusan desain yang dicatat:

- **Deret angka demo** (sparkline, tren, riwayat) disimpan sebagai kolom JSON, karena itu cuplikan tampilan. Data sensor nanti masuk ke tabel `telemetry`.
- **Waktu** disimpan dalam ISO 8601 UTC. Data demo memakai offset `+07:00`, sehingga pemuat data harus menormalkannya.
- **Constraint** mencegah data tidak konsisten: status dan severity terbatas pada nilai yang diizinkan, acknowledge harus mencantumkan siapa yang mengakui, dan alarm tidak boleh merujuk mesin atau aturan yang tidak ada.
- **Foreign key tidak aktif secara default** di SQLite dan berlaku per koneksi. Setiap sesi harus menjalankan `PRAGMA foreign_keys = ON;`. Ini telah diuji: dengan PRAGMA aktif, 14 uji (11 penolakan, 3 penerimaan) lolos.

## 3.7 Diagram Sambungan Hardware

Gambar 3.3 adalah **diagram blok** sambungan ESP32 berdasarkan pin pada DESC 2.4. Ini bukan skema kelistrikan: nilai resistor, rel daya, dan pin-out modul harus diperiksa langsung pada perangkat.

![Gambar 3.3 — Diagram blok sambungan ESP32 (rancangan)](diagram/koneksi-hardware.png)

> [PERLU DICEK HENRY] Pin GPIO 34 dan 35 adalah masukan ADC dengan batas 3,3 V. Keluaran transduser tekanan dan ACS712 dapat melebihi batas itu, sehingga mungkin perlu pembagi tegangan. Modul yang dipakai belum ditetapkan di DESC.

[ISI OLEH HENRY] Wiring diagram bergambar dari perakitan fisik.
