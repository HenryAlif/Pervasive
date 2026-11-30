# BAB 9 — KETERBATASAN DAN KESIMPULAN

## 9.1 Keterbatasan

Keterbatasan dicatat secara eksplisit agar hasil laporan tidak dibaca melampaui yang sebenarnya dibuktikan.

1. **Tidak ada perangkat keras fisik.** Sensor, ESP32, dan pengujian dengan pembacaan sungguhan belum dilakukan. Seluruh pengujian skenario memakai simulator yang mengirim pesan MQTT dengan format perangkat (Bab 7.1).
2. **Tidak ada port serial di komputer uji.** Jalur COM port diuji dengan potongan data dan pesan rusak, tetapi belum dengan perangkat yang terhubung.
3. **Aturan hanya untuk pompa.** Engine memantau P-101. Mesin lain (G-01, CH-01, M-301, C-201, CV-02) tetap status manual, karena DESC hanya mendefinisikan aturan untuk pompa.
4. **Sumber data belum ditampilkan.** Label `PHYSICAL_SENSOR` atau `SIMULATED` diterima tetapi belum tampil di antarmuka. Pengguna belum bisa membedakan simulasi dari sensor di layar.
5. **Keamanan terbatas untuk jaringan lab.** Kata sandi sudah di-hash (scrypt) dan token ditandatangani, tetapi: API hanya ada pada mode pengembangan; token dikirim tanpa HTTPS; broker MQTT uji menerima koneksi anonim; dan rahasia token disimpan di berkas lokal. Aplikasi aman untuk jaringan tertutup, bukan untuk internet.
6. **Sinkronisasi memakai polling.** Perubahan di satu perangkat terlihat di perangkat lain dalam 2 detik. Tidak ada push (WebSocket atau SSE).
7. **Durasi bergantung pada jam perangkat.** R-01 dan R-02 diukur dari timestamp yang dikirim perangkat. Jika jam perangkat salah, durasi ikut salah.
8. **Usability belum diuji pengguna.** Bab 8.5 adalah evaluasi heuristik oleh penulis, bukan uji pengguna.
9. **Pengujian skenario terbatas.** TC-03 hanya menguji R-04 (R-03 belum). Hasil TC-02 sampai TC-08 berasal dari simulator dan belum dibuktikan pada perangkat.

## 9.2 Kesimpulan

Laporan ini merancang dan membangun sistem monitoring pompa sentrifugal berbasis web. Sistem mencakup antarmuka dengan delapan halaman, mesin aturan dengan durasi sesuai DESC (R-01 3 detik, R-02 2 detik, R-06 10 detik), hak akses per peran yang ditegakkan di server, dan dua jalur masuk data: MQTT dan COM port.

Dengan simulator, skenario TC-02, TC-04, TC-05, TC-06, dan TC-07 lulus dan terukur. Aturan R-01 dan R-02 aktif tepat pada 3 dan 2 detik sensor. Status STALE tercatat 11 detik setelah data terakhir. Acknowledge mencatat operator dari token, bukan dari klien.

Kontribusi sistem terhadap deteksi dini kerusakan **belum dapat dibuktikan** dengan sensor sungguhan. Yang sudah dibuktikan adalah jalurnya: pembacaan, penilaian, durasi, alarm, dan tampilan berjalan dari awal sampai akhir.

## 9.3 Saran Pengembangan

1. Merakit perangkat keras sesuai Bab 3.3 dan 3.4, lalu mengulang TC-02 sampai TC-06 dengan sensor fisik.
2. Menampilkan label sumber data (sensor atau simulasi) di setiap nilai.
3. Menyelesaikan R-03 pada aliran data dan mengujinya.
4. Menerapkan HTTPS dan kredensial untuk broker MQTT sebelum digunakan di jaringan bersama.
5. Mengganti polling dengan push (SSE atau WebSocket).
6. Menerapkan aturan untuk mesin lain dan histeresis pada batas status.
