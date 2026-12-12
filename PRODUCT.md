# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Pasien dewasa yang ingin menyiapkan konsultasi, memantau gejala, mengelola jadwal kesehatan, dan memahami hasil laboratorium dalam Bahasa Indonesia.

## Product Purpose

MedAI membantu pasien mengorganisasi informasi kesehatan, melakukan skrining awal, menyimpan riwayat, dan menyiapkan percakapan dengan tenaga kesehatan.

## Positioning

MedAI adalah ruang kerja kesehatan terintegrasi yang menggabungkan health brief, skrining, rekam lab, pengingat, dan konsultasi AI dengan konteks pasien yang konsisten.

## Operating Context

Digunakan sebagai aplikasi web desktop/mobile untuk penggunaan pribadi. Seluruh keluaran AI bersifat pendamping dan harus ditandai sebagai informasi awal, bukan diagnosis atau pengganti tenaga medis berlisensi.

## Capabilities and Constraints

- Autentikasi akun dan session yang aman untuk pengguna lokal.
- Penyimpanan SQLite untuk pasien, lab, skrining, agenda, percakapan, pengingat, dan audit log.
- Enkripsi data kesehatan sensitif saat disimpan dan proteksi endpoint dengan validasi serta rate limit.
- Peringatan tanda bahaya dan batasan penggunaan pada setiap alur klinis AI.
- Integrasi Gemini dapat dinonaktifkan atau dikonfigurasi melalui environment variable.
- Fase ini belum termasuk pemeriksaan klinis oleh tenaga kesehatan, kepatuhan regulasi produksi, atau telehealth video nyata.

## Brand Commitments

- Nama produk: MedAI.
- Bahasa utama: Bahasa Indonesia.
- Identitas visual: Material 3, hijau teal sebagai warna utama, dashboard operasional yang ringkas dan mudah dipindai.

## Evidence on Hand

- Implementasi React + TypeScript + Vite + Express yang sudah tersedia.
- Alur prototipe untuk dashboard, skrining, konsultasi AI, lab, jadwal, dan Personal Health Brief.
- Sampel aset lokal untuk avatar dan dokumen laboratorium.

## Product Principles

- Keamanan dan privasi pasien menjadi prioritas sebelum kemudahan fitur.
- AI memberi konteks dan tindak lanjut, bukan diagnosis final.
- Tanda bahaya selalu memiliki jalur eskalasi ke tenaga kesehatan atau layanan darurat.
- Riwayat pengguna harus dapat ditelusuri dan diekspor secara transparan.
- Antarmuka harus jelas, ringkas, dan dapat digunakan pada layar mobile maupun desktop.
