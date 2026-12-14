<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# MedAI Health Workspace

Aplikasi full-stack React + TypeScript + Vite + Express untuk persiapan konsultasi medis (**Prototipe** & **Project**), skrining gejala awal, pemindaian AI OCR hasil lab/resep, konsultasi chat live AI, jadwal kesehatan, serta **Personal Health Brief** + **Mode Konsultasi**.

Halaman Project dapat dibuka tanpa login. Kondisi awal aplikasi menggunakan data kosong sehingga
pengguna dapat langsung mengunggah lab, menyusun skrining, atau menambah jadwal. Contoh data
yang terdapat di kode tetap digunakan hanya sebagai fallback pembacaan berkas demo.

## Menjalankan di VS Code (Lokal)

**Prasyarat:** Node.js (v22+)

1. **Pasang dependensi** *(sudah disiapkan; jalankan ulang bila perlu)*:
   - Di terminal Linux/macOS/Git Bash/CMD: `npm install`
   - Di PowerShell Windows (bila skrip `.ps1` dibatasi): `npm.cmd install`
2. **Atur API Key Gemini**:
   - Buka file `.env` (atau `.env.local`) di root project, lalu isi `GEMINI_API_KEY` dengan kunci API dari [Google AI Studio](https://aistudio.google.com/apikey).
   - Untuk konfigurasi lokal disarankan membuat `.env.local`, karena file tersebut sudah masuk dalam `.gitignore`.
   - Contoh: `GEMINI_MODEL="gemini-3.5-flash-lite"` dan `GEMINI_API_KEY="kunci-baru-Anda"`.
3. **Jalankan server pengembangan**:
   - Tekan **`F5`** di VS Code (**MedAI: Debug Dev Server**) untuk menjalankan server dan membuka `http://localhost:3000` otomatis, **atau**
   - Jalankan di terminal VS Code: `npm.cmd run dev` (Windows PowerShell) / `npm run dev` (CMD / Git Bash / macOS / Linux).
4. **Cek TypeScript & Build Produksi**:
   - Typecheck: `npm.cmd run lint` (atau `npm run lint`)
   - Build: `npm.cmd run build` (atau `npm run build`)

## Deploy ke Vercel

Vercel menjalankan UI Vite sebagai halaman statis dan endpoint Express melalui
Vercel Functions di `api/`. Endpoint konsultasi memakai rute langsung
`api/ai/chat.ts`; endpoint lainnya diteruskan melalui `api/[...route].ts`.
Tambahkan `GEMINI_API_KEY` pada
**Project Settings → Environment Variables** di Vercel, lalu redeploy. Jangan
menaruh API key di source code atau variabel `VITE_*`.

Penyimpanan SQLite di Vercel berada di direktori sementara function dan tidak
permanen. Login serta rekam kesehatan yang disimpan di server tidak dijamin
bertahan setelah function dimulai ulang; gunakan database dengan penyimpanan
permanen sebelum mengandalkan fitur tersebut atau menyimpan data kesehatan nyata.
