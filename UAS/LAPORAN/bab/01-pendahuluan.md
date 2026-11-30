# BAB 1 — PENDAHULUAN

## 1.1 Latar Belakang

Pompa sentrifugal industri merupakan komponen vital dalam sirkulasi fluida proses dan sistem pendingin di berbagai fasilitas manufaktur. Kerusakan mendadak pada unit pompa dapat menyebabkan terhentinya lini produksi (*downtime*) dengan kerugian finansial yang signifikan.

Praktik pemeliharaan konvensional mengandalkan inspeksi manual berkala, berbasis shift atau harian. Pendekatan ini memiliki kelemahan mendasar: anomali sesaat sebelum kerusakan struktural permanen sering tidak terdeteksi tepat waktu. Tiga risiko kegagalan utama yang umum terjadi pada pompa sentrifugal adalah:

1. **Overheating** — peningkatan temperatur berlebih pada *bearing house* atau casing akibat hilangnya lubrikasi atau friksi mekanikal, yang berisiko merusak *mechanical seal*.
2. **Abnormal vibration** — amplitudo getaran di luar batas normal akibat misalignment poros, unbalance impeller, atau degradasi bearing.
3. **Dry-running** — pompa beroperasi tanpa fluida alir, memicu lonjakan panas gesek dan kavitasi yang dapat merusak komponen internal impeller dalam hitungan menit.

Berdasarkan kondisi tersebut, dibutuhkan sistem monitoring yang berbasis *Pervasive Computing* dan *Industrial IoT* (IIoT): mampu mengakuisisi parameter fisik secara kontinu, sadar akan status konektivitas, memicu alarm proaktif, dan dapat diakses dari berbagai perangkat.

> **Catatan status:** Bab ini menjelaskan latar belakang dan kebutuhan. Sistem yang dilaporkan pada bab-bab berikutnya membedakan antara yang sudah berjalan (perangkat lunak HMI dengan data demonstrasi) dan yang masih rancangan (akuisisi sensor, rules engine, komunikasi perangkat).

## 1.2 Tujuan

1. Merancang sistem monitoring kesehatan pompa sentrifugal berbasis pervasive computing.
2. Merancang antarmuka HMI web yang dapat diakses dari perangkat desktop dan smartphone.
3. Mendefinisikan aturan deteksi kondisi abnormal dan alarm berdasarkan threshold yang diturunkan dari standar teknis.
4. Membuktikan bagian HMI dan logika alarm melalui pengujian yang terdokumentasi.

## 1.3 Ruang Lingkup

- **Objek:** pompa sentrifugal industri (P-101 pada sistem ini). Sistem juga memuat lima peralatan lain sebagai data pendukung tampilan multi-mesin: G-01 Genset, CH-01 Chiller, M-301 Motor, C-201 Compressor, dan CV-02 Conveyor.
- **Parameter pompa:** temperatur bearing/casing, RMS kecepatan getaran, tekanan discharge, dan arus motor.
- **Di dalam ruang lingkup:** komunikasi MQTT dan COM port diimplementasikan dan diuji dengan simulator; durasi dan alarm pompa diterapkan dari pembacaan.
- **Di luar ruang lingkup versi ini:** perangkat ESP32 dan sensor fisik (dirancang, belum dirakit), serta integrasi dengan sistem ERP.

## 1.4 Sistematika Penulisan

Bab 2 membahas analisis kebutuhan. Bab 3 merancang arsitektur sistem. Bab 4 menjelaskan HMI. Bab 5 menjelaskan implementasi. Bab 6 menjelaskan logika monitoring. Bab 7 memuat pengujian dan hasil. Bab 8 membahas temuan. Bab 9 berisi keterbatasan dan kesimpulan.
