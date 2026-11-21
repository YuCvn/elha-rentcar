# Elha Rent Car Subang — Sistem Manajemen Rental Mobil

Aplikasi manajemen operasional rental mobil **Elha Rent Car Subang** berbasis **Laravel 13**, **Inertia v3**, **React 19**, **TypeScript**, dan **Tailwind CSS v4** dengan alur kerja berbasis peran (_Role-Based Access Control_), pencegahan _double booking_ transaksional, modul serah terima armada (**BAST**), pencetakan dokumen resmi A4, serta pelaporan keuangan teragregasi SQL.

---

## Ringkasan Fitur & Arsitektur

### 1. Pemisahan Peran (_Role-Based Access Control_)

Proteksi berlapis menggunakan middleware rute (`EnsureUserHasRole` / `role:...`) dan Laravel Policies (`BookingPolicy`, `CarPolicy`):

- **Calon Penyewa / Publik (`/`)**: Menjelajahi katalog armada, memilih preferensi plat nomor (_Bebas_ atau _Spesifik_), menghitung estimasi tarif harian + sopir + _overtime_ secara otomatis, mengajukan pesanan, serta melacak status pesanan melalui kode booking (`ELH-YYYYMM-XXXX`) dengan penyamaran data sensitif (`PublicBookingResource`).
- **Marketing (`/dashboard`, `/bookings`, `/fleet`)**: Menerima _leads_ pesanan baru, mengklaim pesanan (_row-level scoping_ — staf Marketing lain tidak dapat mengakses transaksi yang sudah diklaim), menginput NIK KTP / SIM A / KK serta mengunggah bukti bayar dan dokumen identitas ke disk privat, lalu meneruskan pesanan ke Admin (`waiting_admin`). Halaman armada Marketing hanya menampilkan unit berstatus `available`.
- **Admin Operasional (`/dashboard`, `/bookings`, `/fleet`, `/android-guide`)**: Meninjau verifikasi Marketing, mengonfirmasi pesanan (`confirmed`), mengunci transaksi lunas (`is_locked`), mengelola status operasional (`ongoing`, `completed`, `cancelled`) dengan sinkronisasi otomatis status unit & jumlah perjalanan (`total_trips`), mencatat checklist **BAST Check-Out & Check-In**, mencetak dokumen resmi A4, serta CRUD penuh data armada (dengan _Soft Deletes_ agar histori transaksi tetap utuh).
- **Owner / Direktur (`/dashboard`, `/bookings`, `/fleet`, `/users`, `/reports/monthly-export`)**: Akses _read-only_ terhadap transaksi dan armada, ringkasan keuangan eksekutif (Pendapatan Lunas, Total DP Masuk aktual, Total Transaksi, Tarif Unit vs Sopir, Utilisasi Armada), manajemen akun staf (dengan proteksi anti _self-demotion_ / _self-deletion_), serta ekspor laporan bulanan CSV (_streaming chunk_ hemat memori dengan perlindungan formula injection).

### 2. Logika Bisnis Inti & Keamanan Data

- **Pencegahan Double Booking & Pre-Booking**: Seluruh pembuatan dan verifikasi pesanan berjalan di dalam `DB::transaction()` + `lockForUpdate()` melalui `App\Services\BookingService`, memeriksa irisan jadwal (`Car::hasScheduleConflict()`) terhadap pesanan aktif sehingga unit yang sedang berjalan (`rented`) tetap dapat di-_pre-book_ untuk tanggal mendatang yang kosong.
- **Perhitungan Jam & DP Fleksibel**: `Booking::calculateRentalSchedule()` menghitung durasi harian, _overtime_ per jam (`10%` tarif harian), serta nominal DP aktual (`dp_amount` / `paid_amount`) tanpa pembulatan paksa `50%`.
- **Modul BAST & Cetak Dokumen A4**:
    - Checklist BAST (`SaveBastRequest`, `AdminController::saveBast`): Odometer awal & akhir (validasi `final_odometer >= initial_odometer`), level BBM awal & akhir, uang jaminan (`security_deposit`, `deposit_status`), denda/penalti kerusakan & keterlambatan, serta upload foto kondisi unit ke disk privat.
    - Dokumen Cetak Resmi (`/bookings/{booking}/print/{docType}`): **Invoice Tagihan** (`INV/ELH/...`), **Kwitansi Pembayaran** (`KWT/ELH/...`), dan **Surat Perjanjian Sewa & BAST** (`SPK/ELH/...`).
- **Perlindungan Data Pribadi (UU No. 27/2022 tentang PDP)**:
    - Seluruh dokumen unggahan (KTP, SIM A, KK, bukti transfer, foto kondisi BAST) disimpan pada disk privat `local` (`storage/app/private/bookings`) menggunakan ekstensi terdeteksi MIME (`$file->extension()`), dan disajikan melalui endpoint terautentikasi ber-otorisasi (`bookings.documents.show`) dengan header `Cache-Control: private, no-store` dan `X-Content-Type-Options: nosniff`.
    - Pencarian publik & REST API (`/api/v1/*`) dilengkapi _rate limiting_ (`throttle:*`), honeypot anti-bot (`website`, `honeypot`), serta sanitasi respons via `PublicBookingResource`.
- **Clean Architecture & Skalabilitas**:
    - Validasi terpusat pada `FormRequest` (`app/Http/Requests/Rental/`).
    - Logika bisnis dan agregasi SQL (`SUM`/`COUNT`/`AVG`) dipisahkan ke `BookingService` dan `RentalMetricsService`.
    - Daftar data utama (`/bookings`, `/fleet`, `/users`, `/api/v1/cars`) menggunakan _database pagination_ dengan komponen UI `PaginationBar` dan indeks operasional pada kolom status, kategori, tanggal sewa, role, serta composite index `bookings_schedule_lookup_idx`.

---

## Teknologi Utama

- **Backend**: PHP `^8.4`, Laravel `13`, Laravel Fortify (tanpa registrasi publik terbuka; manajemen staf oleh Owner)
- **Frontend**: Inertia.js `v3`, React `19`, TypeScript `5`, Tailwind CSS `v4`, shadcn/ui (Radix Dialog), Lucide Icons, Sonner Toast, Vite (`@voidzero-dev/vite-plus`)
- **Quality & Testing**: PHPUnit `12`, Larastan / PHPStan Level 5 (`phpstan analyse`), Laravel Pint

---

## Instalasi & Menjalankan Secara Lokal

### Prasyarat

- PHP `>= 8.4` (ekstensi `pdo_sqlite` / `pdo_mysql` / `pdo_pgsql`, `mbstring`, `openssl`, `fileinfo`)
- Composer
- Node.js `>= 20` & NPM

### Setup Cepat

```bash
composer setup
```

Atau langkah manual:

```bash
composer install
cp .env.example .env
php artisan key:generate
php artisan migrate --seed
npm install
npm run build
```

### Menjalankan Mode Pengembangan

```bash
composer dev
```

Perintah di atas menjalankan server Laravel (`php artisan serve`), antrean (_queue worker_), log viewer (`pail`), dan Vite dev server secara bersamaan.

### Daftar Akun Simulasi / Awal

Database seeder menyediakan akun contoh sesuai peran (lihat `database/seeders/DatabaseSeeder.php`) serta pengalih peran (_Role Switcher_) di antarmuka untuk kebutuhan demo lokal. **Nonaktifkan/hapus akun demo sebelum masuk lingkungan produksi.**

---

## Pengujian & Pemeriksaan Kualitas Kode (CI)

Jalankan rangkaian pemeriksaan lengkap (format & lint JS/TS, typecheck TypeScript, Laravel Pint, PHPStan Level 5, serta seluruh test suite PHPUnit) menggunakan satu perintah:

```bash
composer ci:check
```

Perintah parsial yang tersedia:

- `php artisan test` — Menjalankan suite pengujian fitur & unit (60+ skenario operasional, keamanan PDP, kebijakan role, BAST, agregasi & paginasi).
- `composer lint:check` / `composer lint` — Pemeriksaan/perbaikan gaya kode PHP dengan Laravel Pint.
- `npm run check` / `npm run check:fix` — Pemeriksaan/perbaikan format & lint TypeScript/React melalui `vp check`.
- `npm run types:check` — Validasi tipe TypeScript (`tsc --noEmit`).
- `npm run build` — Build aset frontend produksi via Vite.

---

## REST API v1 (`/api/v1`)

Dokumentasi ringkas endpoint API yang tersedia pada `routes/api.php`:

- `GET /api/v1/stats` — Ringkasan jumlah armada publik (`total_cars`, `available_cars`, `total_trips`, `avg_rating`; metrik internal hanya tampil untuk staf terautentikasi).
- `GET /api/v1/cars` — Daftar armada terpaginasi (`?category=`, `?status=`, `?transmission=`, `?per_page=20&page=1`).
- `GET /api/v1/cars/{id}` — Detail spesifikasi satu unit kendaraan.
- `POST /api/v1/bookings` — Pembuatan pesanan publik dengan validasi aturan bisnis yang identik dengan formulir web (`throttle:15,1`).
- `GET /api/v1/bookings/lookup/{bookingCode}` — Pelacakan status pesanan tersanitasi melalui `PublicBookingResource` (`throttle:20,1`).

---

## Checklist Siap Produksi (_Production Deployment Checklist_)

Sebelum melakukan _deploy_ ke server produksi, pastikan seluruh poin berikut terpenuhi:

1. **Konfigurasi Lingkungan (`.env`)**:
    - Set `APP_ENV=production`, `APP_DEBUG=false`, `APP_URL=https://domain-anda.com`, `APP_TIMEZONE=Asia/Jakarta`, dan `APP_LOCALE=id`.
    - Hasilkan `APP_KEY` unik (`php artisan key:generate --force`) dan jangan pernah menyertakan `.env` ke repositori Git.
2. **Database Relasional Produksi**:
    - Migrasikan dari SQLite ke **MySQL 8+** atau **PostgreSQL** (`DB_CONNECTION=mysql` atau `pgsql`) agar penguncian baris `SELECT ... FOR UPDATE` pada transaksi _booking_ berjalan optimal di bawah konkurensi tinggi.
    - Jalankan `php artisan migrate --force` (pastikan seluruh indeks operasional pada `2026_11_22_000001_add_operational_indexes_to_rental_tables` aktif).
3. **Cache, Session, & Queue**:
    - Gunakan **Redis** (`CACHE_STORE=redis`, `SESSION_DRIVER=redis`, `QUEUE_CONNECTION=redis`) dengan `SESSION_SECURE_COOKIE=true`.
    - Jalankan proses supervisor/systemd untuk `php artisan queue:work --tries=3 --timeout=90`.
4. **Email & Monitoring**:
    - Konfigurasikan `MAIL_MAILER=smtp` dengan penyedia email transaksional (Postmark, Mailgun, SES, atau SMTP resmi perusahaan) untuk notifikasi & reset kata sandi.
    - Aktifkan pelacakan error produksi (`SENTRY_LARAVEL_DSN` atau `FLARE_KEY`) dan atur `LOG_LEVEL=warning`.
5. **Keamanan & Penyimpanan Privat**:
    - Pastikan server web (Nginx/Apache) berjalan di atas **HTTPS/TLS** dan hanya mengekspos direktori `public/` sebagai _document root_.
    - Jadwalkan _backup_ rutin untuk database serta direktori dokumen sensitif `storage/app/private/bookings` (foto KTP, SIM, KK, bukti transfer, dan foto BAST).
    - Verifikasi ulang kredensial seluruh akun Owner, Admin, dan Marketing agar tidak menggunakan kata sandi _seeder_ default.
6. **Optimasi Build & Cache Laravel**:
    - Jalankan `npm run build`, kemudian jalankan `php artisan optimize` (`config:cache`, `route:cache`, `view:cache`, `event:cache`).
    - Pastikan `composer ci:check` lulus 100% sebelum rilis.
