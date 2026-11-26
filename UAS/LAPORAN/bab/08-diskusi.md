# BAB 8 — DISKUSI

## 8.1 Kesesuaian Rancangan dan Implementasi

Rancangan yang disusun di DESC mencakup lima lapis arsitektur, empat tampilan HMI, dan enam aturan alarm. Implementasi yang berjalan mencakup lapisan HMI secara penuh (empat tampilan wajib ditambah halaman pendukung), logika aturan sebagai fungsi yang teruji, dan penyimpanan berbasis berkas. Lapisan sensing, edge, dan komunikasi belum diimplementasikan.

Kesenjangan ini bukan kegagalan dalam perancangan. Perancangan lapisan HMI dan logika aturan dapat dikerjakan dan diuji tanpa perangkat keras. Lapisan yang bergantung pada perangkat keras menunggu perangkat tersedia.

## 8.2 Keputusan Desain yang Dibahas

**Gauge dan sumber data.** Parameter pompa ditampilkan sebagai gauge dengan zona warna, bukan grafik garis. Gauge menjawab pertanyaan "seberapa dekat nilai ini dengan batas" dalam satu pandangan, sedangkan grafik lebih baik untuk pertanyaan "bagaimana nilai berubah". Keduanya ditampilkan: gauge untuk status saat ini, grafik tren untuk riwayat.

**Label sumber data.** Setiap metrik pompa diberi label *Physical Sensor* atau *Simulated*. Label ini mencegah pengguna menganggap data simulasi sebagai pengukuran nyata, dan merupakan pertimbangan kejujuran data yang sengaja dibuat.

**Acknowledge satu arah.** Pengakuan alarm tidak dapat dibatalkan, karena nama operator dan waktu dicatat sebagai bukti tindakan. Pilihan ini sesuai dengan kebutuhan traceability (NFR-4), tetapi berarti kesalahan klik tidak dapat dibatalkan dari antarmuka.

**Sparkline dari data.** Grafik kecil pada kartu dibuat dari deret nilai, bukan gambar statis. Ini memastikan grafik berubah ketika data berubah, meskipun saat ini data masih statis.

## 8.3 Pelajaran dari Pengembangan

1. **Data demonstrasi dan data uji harus dipisahkan.** Selama pengembangan, data uji yang tertulis ke berkas demonstrasi beberapa kali ikut tersimpan. Solusinya adalah salinan data bersih (`db.seed.json`) dan perintah reset.
2. **Status yang ditulis manual dapat bertentangan dengan nilai.** Contoh: G-01 berstatus Normal dengan tekanan 0.8 bar. Dengan logika aturan yang sudah teruji, status seharusnya dihitung, bukan ditulis.
3. **Pengujian fungsi dan pengujian aliran data adalah dua hal berbeda.** Logika yang lulus pengujian fungsi belum membuktikan bahwa sistem bekerja dari sensor ke layar.

## 8.4 Pertimbangan Pervasive Computing

Sistem ini memenuhi aspek *ubiquitous access* secara terbatas: antarmuka dapat diakses dari perangkat berbeda dalam jaringan yang sama dan menyesuaikan tampilan dengan lebar layar. Aspek *ambient sensing* (pengukuran otomatis tanpa interaksi pengguna) dan *context awareness* (sistem memahami kondisi tanpa diminta) merupakan bagian dari rancangan yang belum diimplementasikan.

> [ISI OLEH HENRY] Kaitkan ke lima prinsip pervasive computing dari perkuliahan. Daftar prinsipnya belum tersedia di DESC.
