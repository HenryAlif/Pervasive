# Bukti Pengujian

Semua bukti di folder ini dihasilkan dari aplikasi yang berjalan dengan **simulator server**
(pembacaan dikirim lewat jalur MQTT dengan timestamp perangkat, bukan sensor fisik).
Tidak ada hasil yang dikarang: setiap angka berasal dari berkas di folder ini.

| Berkas | Isi | TC |
|---|---|---|
| `tc02-tc04-hasil.json` | Status dan alarm per waktu sensor untuk suhu, getaran, dan dry-running | TC-02, TC-03, TC-04 |
| `tc08-peran-operator-alarm.png` | Tampilan Operator: tombol acknowledge ada, menu Functional Test dan Device Link tidak ada | TC-08 |
| `tc08-peran-manager-devicelink.png` | Tampilan Management: menu Device Link ada, tombol acknowledge tidak ada | TC-08 |

Pengukuran TC-05, TC-06, dan TC-07 dicatat di Bab 7 (lihat tabel waktu respons).

Keterbatasan: semua pengujian ini memakai simulator. Pengujian dengan sensor fisik (TC-02 s.d. TC-06
pada perangkat keras) belum dilakukan.
