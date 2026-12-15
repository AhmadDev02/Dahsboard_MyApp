# My AhDev App Dashboard

Dashboard monitoring pribadi berbasis web untuk memantau seluruh project aktif di **Vercel** dan repository **GitHub** Anda dalam satu tempat: status deployment, domain production, penggunaan Vercel Blob Storage, daftar repository, riwayat commit (git log), serta progres ngoding harian. Dibangun menggunakan **Next.js App Router, TypeScript, Tailwind CSS, Recharts, Zod, dan `@vercel/blob`**.

---

## Kegunaan Project

- **Memantau Project Aktif Vercel:** Menampilkan daftar seluruh project pada akun personal maupun team Vercel beserta framework, branch utama, domain production, dan status deployment terakhir.
- **Melacak Aktivitas Deployment & Coding Trend:** Memantau status build (`READY`, `BUILDING`, `QUEUED`, `ERROR`, `CANCELED`), memilih tampilan grafik **Pipeline** (batang berarsir diagonal) atau **Trend** (kurva area harian Vercel vs GitHub dalam 7 atau 30 hari), grafik step-line **Coding Rhythm**, dan log build deployment.
- **Memantau Repository & Progres GitHub:** Mengambil daftar repository (public maupun private jika memakai `GITHUB_TOKEN`), breakdown bahasa pemrograman, jumlah commit per hari, serta log commit per project langsung di halaman **GitHub**.
- **Memantau Vercel Blob Storage:** Mendeteksi Blob Store yang terhubung dan memindai jumlah file serta total ukuran byte inventaris Blob secara manual (dipisahkan secara jelas dari metrik tagihan GB-month).
- **Keamanan Token Server-Side:** Semua panggilan ke Vercel REST API dan GitHub REST API dijalankan lewat Route Handler Next.js di server. Token tidak pernah dikirim ke browser, bundle client, maupun `localStorage`.

---

## Teknologi yang Digunakan

- **Framework & Bahasa:** Next.js (`^16.0.0`, App Router & Turbopack), React (`^19.0.0`), dan TypeScript (`^5.8.2`, strict mode).
- **Styling & Tema:** Tailwind CSS v4 (`^4.1.0`), CSS Custom Properties untuk mode Light/Dark berbasis class `.dark`, `clsx` (`^2.1.1`), dan `tailwind-merge` (`^3.0.2`).
- **Font & Ikon:** `Plus Jakarta Sans` dan `JetBrains Mono` melalui `next/font/google`, logo kustom Light/Dark (`public/logo-light.png` & `public/logo-dark.png`), serta ikon SVG geometris kustom (`src/components/icons.tsx`).
- **Visualisasi Data:** Recharts (`^2.15.3`) dan grafik SVG kustom untuk mode **Pipeline**, **Trend**, **Coding Rhythm** step-line, serta **Dot-Matrix** mini cards.
- **API, Storage & Validasi:** Vercel REST API (`https://api.vercel.com`), GitHub REST API (`https://api.github.com`, `X-GitHub-Api-Version: 2026-03-10`), `@vercel/blob` (`^1.1.1`), dan Zod (`^3.24.2`).
- **Keamanan & Sesi:** Node.js `crypto` (`AES-256-GCM`, `scryptSync`, `timingSafeEqual`) untuk cookie sesi `HttpOnly` berdurasi 30 hari.
- **Tooling & Hosting:** ESLint 9 (`^9.22.0` + `eslint-config-next`), GitHub, dan Vercel.

---

## Cara Penggunaan

1. **Buka Dashboard:** Saat pertama kali diakses, dashboard sengaja tidak langsung mengambil data akun Vercel/GitHub dan menampilkan halaman kunci autentikasi.
2. **Login Lewat Logo Profil:** Klik tombol **Sign In** pada ikon profil di kanan atas (atau tombol **Sign in from Profile** di halaman utama), lalu pilih salah satu metode:
   - **Server Password:** Masukkan password (`DASHBOARD_LOGIN_PASSWORD`) untuk membuka akses token yang tersimpan aman di server.
   - **Vercel Access Token:** Tempel token akun Vercel Anda secara langsung melalui form login.
3. **Sesi Persisten:** Setelah login berhasil, dashboard langsung memuat data Vercel dan GitHub Anda. Sesi disimpan di cookie `HttpOnly` terenkripsi **AES-256-GCM** yang berlaku hingga **30 hari**, sehingga refresh halaman tidak meminta password lagi sampai Anda klik **Sign Out**.
4. **Navigasi, Grafik & Tema:** Gunakan top navbar (atau drawer/menu bawah di mobile) untuk berpindah antara **Overview**, **Projects**, **Deployments**, **GitHub**, **Storage**, dan **Settings**. Anda dapat mengganti tampilan grafik antara **Pipeline** dan **Trend** di kartu utama Overview, serta mengganti tema **Light** dan **Dark** lewat tombol ikon di kanan atas.

---

## Cara Pengambilan Data Vercel & GitHub

### 1. Vercel REST API & Blob SDK
Diakses oleh server melalui [Vercel REST API](https://vercel.com/docs/rest-api) dengan header `Authorization: Bearer <VERCEL_ACCESS_TOKEN>` (dan query `?teamId=...` jika memilih scope team):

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

### 2. GitHub REST API (`apiVersion: 2026-03-10`)
Diakses oleh server melalui [GitHub REST API](https://docs.github.com/en/rest?apiVersion=2026-03-10) dengan header `Accept: application/vnd.github+json` dan `X-GitHub-Api-Version: 2026-03-10`:

| Endpoint | Data yang Diambil |
|---|---|
| `GET /user` atau `/users/{username}` | Profil GitHub, avatar, dan ringkasan jumlah repository |
| `GET /user/repos` atau `/users/{username}/repos` | Daftar repository aktif (public + private jika memakai `GITHUB_TOKEN`), bahasa, branch default, dan waktu push terakhir |
| `GET /repos/{owner}/{repo}/commits` | Riwayat git commit per repository (SHA, pesan commit, author, waktu, dan link ke GitHub) |
| `GET /users/{username}/events` | Aktivitas push harian untuk menghitung progres ngoding pada grafik 7d/30d |

---

## Cara Mendapatkan Token & Konfigurasi Environment

Salin `.env.example` menjadi `.env.local` untuk dijalankan di komputer lokal, atau masukkan variable berikut ke **Vercel Project Settings -> Environment Variables** saat deploy:

1. **`VERCEL_ACCESS_TOKEN`** *(gratis di akun Hobby maupun Pro)*
   - Buka [vercel.com/account/tokens](https://vercel.com/account/tokens).
   - Klik **Create Token**, beri nama (misalnya `dashboard-monitor`), pilih scope akun Anda, lalu salin tokennya.
2. **`VERCEL_TEAM_ID`** *(opsional)*
   - Diperlukan jika project Anda berada di dalam Team/Scope tertentu (diawali `team_...`). Kosongkan jika hanya memakai akun personal.
3. **`DASHBOARD_LOGIN_PASSWORD`** *(disarankan untuk deployment publik)*
   - Password pilihan Anda sendiri untuk mengunci form login profil saat token disimpan di server.
4. **`SESSION_SECRET`** *(wajib)*
   - String acak minimal 32 karakter untuk mengenkripsi cookie sesi. Buat melalui terminal dengan perintah:
     ```bash
     openssl rand -hex 32
     ```
5. **Konfigurasi GitHub *(disarankan)***
   - **`GITHUB_USERNAME`**: username GitHub Anda (misalnya `AhmadDev02`) untuk membaca repository dan aktivitas public.
   - **`GITHUB_TOKEN`** *(opsional, untuk repo private & rate limit 5.000/jam)*: buat **Fine-grained personal access token** di GitHub (**Settings -> Developer settings -> Personal access tokens -> Fine-grained tokens**), pilih repository access, lalu beri izin **Repository permissions -> Contents: `Read-only`** dan **Metadata: `Read-only`**.
6. **Konfigurasi Vercel Blob *(opsional)***
   - Buka **Vercel Dashboard -> Storage**, pilih Blob Store Anda, buka tab **`.env.local`**, lalu salin **`BLOB_READ_WRITE_TOKEN`** (`vercel_blob_rw_...`), **`BLOB_STORE_NAME`**, dan **`BLOB_STORE_REGION`**.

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
git commit -m "docs: update README for Vercel and GitHub dashboard"
git push
```
Import repository di Vercel, masukkan seluruh environment variable dari `.env.local` ke **Settings -> Environment Variables** (tandai token dan secret sebagai **Secret / Sensitive**), lalu jalankan **Deploy**.
