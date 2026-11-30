# BAB 8 — DISKUSI

## 8.1 Kesesuaian Rancangan dan Implementasi

Rancangan di DESC mencakup lima lapis arsitektur, empat tampilan HMI, dan enam aturan alarm. Implementasi yang berjalan mencakup lapisan HMI (empat tampilan wajib dan halaman pendukung), engine aturan dengan durasi, autentikasi dan hak akses per peran, jalur MQTT dan COM port, serta penyimpanan berbasis berkas.

Yang belum ada adalah **perangkat keras fisik**: sensor, ESP32, dan pengujian dengan pembacaan sungguhan. Jalur ini diuji dengan simulator yang mengirim pesan MQTT dengan format perangkat. Pengujian ini membuktikan jalur perangkat lunak; ia tidak membuktikan perilaku sensor.

## 8.2 Keputusan Desain yang Dibahas

**Status dihitung di server.** Keputusan ini diambil setelah kesalahan pada tahap pengujian. Awalnya browser menghitung ulang status dari nilai tanpa durasi, sehingga suhu 75 °C tampil Normal sebelum 2 detik berlalu, atau tampil Critical sebelum waktunya. Status kini hanya diputuskan engine. Browser menampilkan apa yang disimpan server.

**Durasi dengan waktu sensor.** R-01 dan R-02 diukur dari timestamp pembacaan, bukan waktu server. Keputusan ini membuat hasil tidak bergantung pada jeda jaringan atau kecepatan skrip. Konsekuensinya, jam perangkat harus benar.

**Acknowledge satu arah.** Pengakuan alarm tidak dapat dibatalkan. Server mencatat nama dari token dan waktu, sehingga klien tidak dapat memalsukan pengakuan. Pilihan ini sesuai kebutuhan traceability (NFR-4), tetapi kesalahan klik tidak dapat dibatalkan dari antarmuka.

**Label sumber data.** Setiap metrik dapat membawa `data_source` (PHYSICAL_SENSOR atau SIMULATED). Nilai itu diterima dan divalidasi, tetapi **belum ditampilkan** di antarmuka. Ini kekurangan yang tercatat: pengguna belum bisa membedakan data simulasi dari sensor di layar.

**Satu format untuk dua jalur.** COM port dan MQTT memakai format pesan yang sama, sehingga firmware dapat memilih jalur tanpa mengubah isi pesan.

## 8.3 Pelajaran dari Pengembangan

1. **Satu sumber kebenaran.** Perhitungan status di dua tempat (server dan browser) menghasilkan dua jawaban yang berbeda. Perbaikannya: satu tempat (engine).
2. **Waktu sensor, bukan waktu server.** Durasi yang diukur dengan jam server bergantung pada jeda pengiriman. Pengujian menjadi tidak deterministik.
3. **Reset harus membersihkan memori.** Setelah reset data, engine masih menganggap aturan sedang aktif, sehingga alarm tidak dibuat lagi. Reset kini juga mengosongkan memori engine.
4. **Penulisan atomik di Windows.** Penggantian berkas bisa gagal karena berkas sedang dibaca proses lain. Akibatnya ratusan berkas sementara tertinggal. Perbaikannya: ulang singkat, dan berkas sementara dihapus bila gagal.
5. **Hasil pengujian harus dibaca dengan hati-hati.** Dua kali pengukuran R-06 tampak gagal, padahal sebabnya adalah cara membaca hasil (pembacaan terlalu cepat terhadap pengatur waktu 1 detik). Pengukuran per detik menunjukkan perilaku yang benar.
6. **Data uji harus dipisahkan.** Data uji yang tertulis ke berkas demonstrasi harus dikembalikan dengan reset ke `db.seed.json`.

## 8.4 Pertimbangan Pervasive Computing

Sistem ini menunjukkan beberapa aspek pervasive computing, tetapi secara terbatas:

- **Ubiquitous access.** Antarmuka dapat diakses dari perangkat berbeda dalam jaringan yang sama dan menyesuaikan tampilan dengan lebar layar (48 kombinasi halaman dan lebar tanpa gulir horizontal, Bab 7.4).
- **Context awareness.** Status pompa dihitung dari konteks pembacaan (nilai dan durasinya), bukan dari satu nilai.
- **Connectivity awareness.** Sistem mendeteksi perangkat yang diam lebih dari 10 detik (R-06) dan kembali ke ONLINE saat data masuk lagi.
- **Ambient sensing.** Belum ada sensor fisik. Simulator membuktikan jalurnya, tetapi bukan pengukuran ambien yang sesungguhnya.

Penilaian ini dibuat oleh penulis, tidak diambil dari daftar prinsip perkuliahan. Lima prinsip yang dirujuk di sini diusulkan penulis dan perlu disesuaikan dengan daftar dari dosen.

## 8.5 Evaluasi Usability

Evaluasi ini **evaluasi heuristik** oleh penulis terhadap sepuluh heuristik Nielsen. Ini bukan uji pengguna: tidak ada partisipan, dan tidak ada data pengguna yang diklaim.

| Heuristik | Temuan |
|---|---|
| Visibilitas status sistem | Status pompa, koneksi, dan alarm terlihat di dashboard. Sumber data (simulasi atau sensor) belum terlihat. |
| Kesesuaian dengan dunia nyata | Istilah industri dipakai (bearing, RMS, dry-running). Pengguna non-teknis mungkin perlu penjelasan. |
| Kendali dan kebebasan pengguna | Acknowledge tidak dapat dibatalkan. Ini disengaja, tetapi kesalahan klik tidak dapat dipulihkan. |
| Konsistensi dan standar | Warna status dan label dipakai konsisten di seluruh halaman. |
| Pencegahan kesalahan | Kontrol yang tidak diizinkan disembunyikan, dan halaman terlarang dialihkan. |
| Mengingat, bukan mengenali | Daftar alarm dan menu tetap; pengguna tidak perlu mengingat perintah. |
| Fleksibilitas dan efisiensi | Pengguna berpengalaman belum memiliki pintasan keyboard. |
| Desain estetis dan minimalis | Dashboard memisahkan KPI, kartu, dan alarm. Beberapa halaman padat. |
| Bantu pengguna mengenali dan memulihkan kesalahan | Pesan galat ditampilkan di halaman terkait (mis. Device Link). Pesan untuk peran yang tidak berhak belum menjelaskan jalan keluarnya. |
| Bantuan dan dokumentasi | Halaman Functional Test memiliki panel "Cara kerja". Dokumentasi pengguna lain belum ada. |

Temuan ini tidak diuji dengan pengguna. Temuan itu menjadi daftar perbaikan, bukan bukti usability.
