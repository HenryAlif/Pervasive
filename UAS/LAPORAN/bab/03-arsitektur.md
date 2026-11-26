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

## 3.5 Diagram

Diagram arsitektur, DFD, dan flowchart monitoring (Bab 6) dirender dari sumber teks di `UAS/LAPORAN/diagram/`.
