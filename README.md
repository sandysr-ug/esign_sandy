# Tanda tangan barcode

Setiap dokumen yang dimasukkan mendapat barcode (QR) unik. Saat dipindai, barcode membuka halaman
di GitHub Pages yang menampilkan nama dokumen, tanggal, dan penanda tangannya.

## Pasang (sekali saja)

1. Repo ini harus **public** supaya GitHub Pages gratis bisa dipakai dan barcode bisa dibuka siapa pun.
2. Buka **Settings > Pages**, pilih **Deploy from a branch**, branch `main`, folder `/ (root)`, lalu **Save**.
3. Setelah satu atau dua menit, buka `https://sandysr-ug.github.io/esign_sandy/`.
4. Isi nama Anda dan token GitHub. Cara membuat token ada di halaman itu.

## Pakai

1. Atur tanggal dan posisi barcode, lalu masukkan PDF, JPG, atau PNG. Dokumen Word disimpan sebagai PDF dulu.
2. Klik **Unduh dokumen**. Nama dokumen yang tampil saat dipindai bisa diubah di bawahnya.

## Yang perlu diketahui

- Isi dokumen tidak pernah diunggah. Yang tersimpan di `data/`, dan terlihat publik, adalah nama dokumen,
  tanggal, nama penanda tangan, waktu pembuatan, dan sidik jari file (SHA-256).
- Jangan ganti nama akun atau repo, dan jangan hapus isi `data/`. Barcode yang sudah dicetak akan mati.
- Barcode bisa disalin ke dokumen lain. Karena itu cocokkan nama dan tanggalnya, atau pakai
  **Cek keaslian file** di halaman hasil pindai.
- Ini bukan tanda tangan elektronik tersertifikasi (PSrE).
- Token memberi hak menulis ke repo ini. Jangan isi token di komputer umum.

Pustaka: [pdf-lib](https://github.com/Hopding/pdf-lib) dan
[qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator), keduanya berlisensi MIT.
