# Vercel Control Center

Dashboard monitoring pribadi berbasis web untuk memantau seluruh project Vercel yang aktif, status deployment, domain production, dan penggunaan Vercel Blob Storage dalam satu tempat. Dibangun menggunakan **Next.js App Router, TypeScript, Tailwind CSS, Recharts, Zod, dan `@vercel/blob`**.

---

## Kegunaan Project

- **Memantau Project Aktif:** Menampilkan daftar seluruh project pada akun personal maupun team Vercel beserta framework, branch utama, domain production, dan status deployment terakhir.
- **Melacak Aktivitas Deployment:** Memantau status build (`READY`, `BUILDING`, `QUEUED`, `ERROR`, `CANCELED`), grafik aktivitas harian (7 hari atau 30 hari), filter berdasarkan project/environment, serta melihat log build deployment.
- **Memantau Vercel Blob Storage:** Mendeteksi Blob Store yang terhubung dan memindai jumlah file serta total ukuran byte inventaris Blob secara manual (dipisahkan secara jelas dari metrik tagihan GB-month).
- **Keamanan Token Server-Side:** Semua panggilan ke Vercel REST API dijalankan lewat Route Handler Next.js di server. Token tidak pernah dikirim ke browser, bundle client, maupun `localStorage`.

---

## Teknologi yang Digunakan

- **Framework & Bahasa:** Next.js (`^16.0.0`, App Router & Turbopack), React (`^19.0.0`), dan TypeScript (`^5.8.2`, strict mode).
- **Styling & Tema:** Tailwind CSS v4 (`^4.1.0`), CSS Custom Properties untuk mode Light/Dark berbasis class `.dark`, `clsx` (`^2.1.1`), dan `tailwind-merge` (`^3.0.2`).
- **Font & Ikon:** `Inter` dan `JetBrains Mono` melalui `next/font/google`, serta ikon SVG geometris kustom (`src/components/icons.tsx`).
- **Visualisasi Data:** Recharts (`^2.15.3`) untuk grafik aktivitas deployment harian (7 hari / 30 hari).
- **API, Storage & Validasi:** Vercel REST API (`https://api.vercel.com`), `@vercel/blob` (`^1.1.1`), dan Zod (`^3.24.2`) untuk validasi payload route handler.
- **Keamanan & Sesi:** Node.js `crypto` (`AES-256-GCM`, `scryptSync`, `timingSafeEqual`) untuk cookie sesi `HttpOnly` berdurasi 30 hari.
- **Tooling & Hosting:** ESLint 9 (`^9.22.0` + `eslint-config-next`), GitHub, dan Vercel.

---

## Cara Penggunaan

1. **Buka Dashboard:** Saat pertama kali diakses, dashboard sengaja tidak langsung mengambil data akun Vercel dan menampilkan halaman kunci autentikasi.
2. **Login Lewat Logo Profil:** Klik tombol **Sign In** pada ikon profil di kanan atas (atau tombol **Sign in from Profile** di halaman utama), lalu pilih salah satu metode:
   - **Server Password:** Masukkan password (`DASHBOARD_LOGIN_PASSWORD`) untuk membuka akses `VERCEL_ACCESS_TOKEN` yang tersimpan aman di server.
   - **Vercel Access Token:** Tempel token akun Vercel Anda secara langsung melalui form login.
3. **Sesi Persisten:** Setelah login berhasil, dashboard langsung memuat data project, deployment, dan storage Anda. Sesi disimpan di cookie `HttpOnly` terenkripsi **AES-256-GCM** yang berlaku hingga **30 hari**, sehingga refresh halaman tidak meminta password lagi sampai Anda klik **Sign Out**.
4. **Navigasi & Tema:** Gunakan sidebar (atau menu bawah di mobile) untuk berpindah antara **Overview**, **Projects**, **Deployments**, **Storage**, dan **Settings**, serta tombol matahari/bulan di kanan atas untuk mengganti mode **Light** dan **Dark**.

---

## Cara Pengambilan Data Project & Storage

Seluruh data diambil oleh server melalui [Vercel REST API](https://vercel.com/docs/rest-api) dengan header `Authorization: Bearer <VERCEL_ACCESS_TOKEN>` (dan query `?teamId=...` jika memilih scope team):

| Endpoint / SDK | Data yang Diambil |
|---|---|
| `GET /v2/user` | Verifikasi token, username, nama akun, dan avatar profil |
| `GET /v2/teams` | Daftar team workspace yang dapat diakses oleh token |
| `GET /v9/projects` | Daftar project, framework, domain production, dan deployment terbaru |
| `GET /v9/projects/{idOrName}` & `/domains` | Detail build command, root/output directory, versi Node.js, dan verifikasi domain |
| `GET /v6/deployments` | Riwayat dan status deployment lintas project beserta data grafik 7d/30d |
| `GET /v13/deployments/{idOrUrl}` & `/events` | Metadata deployment tunggal, region, error build, dan log build |
| `GET /v1/storage/stores` | Daftar store Vercel Blob yang terhubung beserta ringkasan ukuran dan jumlah item |
| `@vercel/blob` (`list`) | Pemindaian daftar file (pathname, ukuran, tanggal upload) pada Blob Store terkonfigurasi |
| `GET /v1/billing/charges` | Data biaya FOCUS v1.3 untuk scope Team/Pro yang memiliki izin billing (untuk akun Hobby personal ditampilkan sebagai *Unavailable*) |

---

## Cara Mendapatkan Token & Konfigurasi Environment

Salin `.env.example` menjadi `.env.local` untuk dijalankan di komputer lokal, atau masukkan variable berikut ke **Vercel Project Settings -> Environment Variables** saat deploy:

1. **`VERCEL_ACCESS_TOKEN`** *(gratis di akun Hobby maupun Pro)*
   - Buka [vercel.com/account/tokens](https://vercel.com/account/tokens).
   - Klik **Create Token**, beri nama (misalnya `dashboard-monitor`), pilih scope akun Anda, lalu salin tokennya.
2. **`VERCEL_TEAM_ID`** *(opsional)*
   - Diperlukan jika project Anda berada di dalam Team/Scope tertentu (diawali `team_...`). Anda bisa melihatnya di URL pengaturan team Vercel atau lewat response `GET /v2/teams`. Kosongkan jika hanya memakai akun personal.
3. **`DASHBOARD_LOGIN_PASSWORD`** *(disarankan untuk deployment publik)*
   - Password pilihan Anda sendiri untuk mengunci form login profil saat `VERCEL_ACCESS_TOKEN` disimpan di server.
4. **`SESSION_SECRET`** *(wajib)*
   - String acak minimal 32 karakter untuk mengenkripsi cookie sesi. Buat melalui terminal dengan perintah:
     ```bash
     openssl rand -hex 32
     ```
5. **Konfigurasi Vercel Blob *(opsional)***
   - Buka **Vercel Dashboard -> Storage**, lalu pilih Blob Store Anda.
   - Masuk ke tab **`.env.local`** pada halaman store tersebut, klik **Show Secret**, lalu salin nilai **`BLOB_READ_WRITE_TOKEN`** (`vercel_blob_rw_...`).
   - Tambahkan juga `BLOB_STORE_NAME` (nama store Anda) dan `BLOB_STORE_REGION` (kode region, misalnya `iad1`). Jika memiliki lebih dari satu store, Anda bisa memakai `BLOB_STORE_CONFIG` dalam format JSON array sesuai contoh di `.env.example`.

---

## Menjalankan di Lokal & Deploy ke Vercel

### Menjalankan Secara Lokal
```bash
cp .env.example .env.local
# Isi variable di .env.local sesuai panduan di atas
npm install
npm run dev
```
Buka `http://localhost:3000` di browser.

### Push ke GitHub & Deploy ke Vercel
Pastikan `.env.local` tetap tidak ter-commit (sudah otomatis diabaikan oleh `.gitignore`):
```bash
git add .
git commit -m "docs: update README with usage and token guide"
git push
```
Import repository di Vercel, masukkan environment variable dari `.env.local` ke **Settings -> Environment Variables** (tandai token dan secret sebagai **Secret / Sensitive**), lalu jalankan **Deploy**.
