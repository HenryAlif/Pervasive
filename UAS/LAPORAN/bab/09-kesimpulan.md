# BAB 9 — KETERBATASAN DAN KESIMPULAN

## 9.1 Keterbatasan

Keterbatasan dicatat secara eksplisit agar hasil laporan tidak dibaca melampaui yang sebenarnya dibuktikan.

1. **Tidak ada perangkat keras.** Sensor, ESP32, dan jalur komunikasi MQTT belum dirakit atau diimplementasikan. Lapisan sensing, edge, dan komunikasi (Bab 3.1) berstatus rancangan.
2. **Data statis.** Seluruh nilai pada aplikasi berasal dari berkas demonstrasi. Nilai tidak berubah sendiri, sehingga latensi sensor-ke-layar tidak dapat diukur (NFR-1).
3. **Logika aturan terhubung hanya untuk pompa, dan nilainya manual.** Status P-101 dihitung dari nilainya, tetapi nilai itu disuntik lewat `set-reading`, bukan dari sensor. Syarat durasi dan R-06 belum ditegakkan, dan mesin non-pompa tetap status manual.
4. **Sinkronisasi real-time belum ada.** Perubahan di satu perangkat baru terlihat di perangkat lain setelah muat ulang.
5. **Keamanan belum diterapkan.** Password disimpan dalam bentuk teks biasa, API tidak memerlukan autentikasi, dan hak akses tidak dibedakan per peran. Aplikasi hanya aman digunakan pada jaringan tertutup dan untuk keperluan demonstrasi.
6. **Pengujian skenario terbatas.** Dari delapan skenario, empat belum diuji karena bergantung pada perangkat keras (Bab 7.5).

## 9.2 Kesimpulan

Laporan ini merancang dan membangun antarmuka monitoring untuk pompa sentrifugal industri berbasis web yang dapat diakses dari perangkat desktop dan smartphone. Antarmuka mencakup empat tampilan wajib dan halaman pendukung, dengan keputusan desain yang dijelaskan dan dibandingkan dengan rancangan awal di Figma.

Logika aturan deteksi kondisi abnormal (R-01 s.d. R-04) dirumuskan dari standar teknis yang disebut dalam rancangan dan diuji sebagai fungsi, termasuk nilai batas. Pengujian fungsi tersebut berhasil. Namun, kontribusi sistem terhadap deteksi dini kerusakan belum dapat dibuktikan, karena logika tersebut belum terhubung ke data sensor dan lapisan perangkat keras belum diimplementasikan.

Dengan demikian, hasil yang dapat dipertanggungjawabkan dalam laporan ini adalah: (1) rancangan sistem yang lengkap, (2) HMI yang berjalan dan teruji pada tampilan dan alur pengguna, (3) logika aturan yang teruji sebagai fungsi, dan (4) daftar pekerjaan yang diperlukan untuk membuktikan integrasi sensor-ke-layar.

## 9.3 Saran Pengembangan

1. Merakit perangkat keras sesuai Bab 3.4 dan mengirim telemetri ke backend melalui MQTT.
2. Menghubungkan fungsi aturan ke aliran data, sehingga status dihitung dan bukan ditulis manual.
3. Menambahkan simulator telemetri sebagai pengganti sensor selama perangkat belum tersedia, dengan label sumber data yang jelas.
4. Menerapkan autentikasi token dan pembatasan akses per peran.
5. Menambahkan sinkronisasi real-time (SSE atau WebSocket).
