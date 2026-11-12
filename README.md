# cafe bdait malik — PWA cafe + kelontong

Aplikasi web (PWA) untuk satu usaha dengan dua lini: **cafe** (menu dibuat saat dipesan) dan
**kelontong** (produk rak). Pelanggan memesan tanpa akun, kasir mengelola antrean, admin membaca
ringkasan bisnis. Mobile-first, bisa dipasang ke layar utama, dan tetap menampilkan katalog terakhir
saat sinyal putus.

Dokumen kebutuhan: [`PRD.md`](./PRD.md).

---

## 1. Teknologi

| Kebutuhan PRD | Implementasi |
| --- | --- |
| Frontend + backend dalam satu proyek | **Next.js 16** (App Router, Route Handlers) + React 19 + TypeScript |
| Styling | **Tailwind CSS 4** (design token dari mockup Figma) |
| State klien | **Zustand** (keranjang, persist ke `localStorage`) |
| Offline / cache lokal | **Dexie (IndexedDB)** + **Service Worker** + manifest PWA |
| Database | **MySQL** — dapat memakai InfinityFree bila host mengizinkan koneksi dari server aplikasi |
| Akses DB | **mysql2** dengan SQL langsung (tanpa ORM) |
| Auth staf | PIN (scrypt) + cookie sesi HMAC `httpOnly`, berlaku 8 jam |
| Deploy | **Vercel** (Node.js runtime untuk route API) |

> **Catatan koneksi InfinityFree:** database InfinityFree umumnya hanya bisa diakses dari akun hosting
> mereka. Jika aplikasi dijalankan di Vercel atau komputer lokal, koneksi database dapat diblokir.
> Pastikan host mengizinkan koneksi dari server aplikasi sebelum menjalankan migrasi. Jika tidak,
> gunakan penyedia MySQL yang mendukung koneksi eksternal.

---

## 2. Menjalankan di lokal

```bash
npm install
npm run dev
```

Buka <http://localhost:3000>.

Tanpa konfigurasi database (`DB_HOST` atau `DATABASE_URL`), aplikasi otomatis berjalan dalam **mode demo**:

- katalog, kategori, meja, dan pengaturan dibaca dari [`db/seed.json`](./db/seed.json);
- keranjang, checkout, dan halaman status tetap bisa dibuka;
- pengiriman pesanan & login staf mengembalikan pesan jelas (HTTP 503) karena butuh database.

### Script

| Perintah | Fungsi |
| --- | --- |
| `npm run dev` | Server pengembangan |
| `npm run build` | Build produksi |
| `npm run start` | Menjalankan hasil build |
| `npm run lint` | Cek TypeScript (`tsc --noEmit`) |
| `npm run db:migrate` | Membuat semua tabel dari `db/schema.sql` |
| `npm run db:seed` | Mengisi data awal menu, meja, staf, promo (idempoten) |
| `npm run db:reset` | `migrate --fresh` + `seed` (hapus semua data) |
| `npm run icons` | Membuat ulang ikon PWA di `public/icons/` |

---

## 3. Menyiapkan database MySQL

### InfinityFree

1. Buat database MySQL dari panel hosting dan catat hostname, nama database, username, dan password.
   Gunakan nilai persis yang ditampilkan di panel MySQL Databases.
2. Salin `.env.example` menjadi `.env.local`, lalu isi variabel `DB_HOST`, `DB_PORT`, `DB_NAME`,
   `DB_USER`, `DB_PASSWORD`, dan `DB_SSL` sesuai nilai dari panel. Template sudah berisi contoh.
3. Pastikan host database menerima koneksi dari tempat aplikasi dijalankan. InfinityFree dapat
   membatasi koneksi luar, sehingga koneksi dari komputer lokal atau Vercel bisa gagal.
4. Jalankan migrasi dan seed dari lingkungan yang diizinkan:

   ```bash
   npm run db:migrate
   npm run db:seed
   ```

### Alternatif: TiDB Serverless

1. Daftar di <https://tidbcloud.com> → **Create Cluster** → pilih **Serverless**.
2. Setelah cluster aktif, buka **Connect** dan salin connection string. Bentuknya:

   ```text
   mysql://<user>:<password>@gateway01.<region>.prod.aws.tidbcloud.com:4000/<database>?ssl={"rejectUnauthorized":true}
   ```

3. Buat file `.env.local` (atau isi Environment Variables di Vercel) berisi:

   ```env
   DATABASE_URL="mysql://user:pass@host:4000/bdait_malik?ssl={\"rejectUnauthorized\":true}"
   AUTH_SECRET="string-acak-minimal-32-karakter"
   ```

   - Jika database belum ada, buat dulu lewat SQL editor TiDB: `CREATE DATABASE bdait_malik;`
   - `AUTH_SECRET` bisa dibuat dengan `openssl rand -base64 32` (atau string acak panjang lain).
     Nilai ini dipakai untuk menandatangani cookie sesi — **wajib** di produksi.
   - TLS diaktifkan otomatis untuk host `*.tidbcloud.com`, tetapi parameter `ssl` tetap disarankan.

4. Jalankan migrasi dan seed:

   ```bash
   npm run db:migrate
   npm run db:seed
   ```

   `db:seed` aman dijalankan berulang: data diperbarui, bukan diduplikasi.

### Akun staf hasil seeding

| Username | PIN | Peran |
| --- | --- | --- |
| `admin` | `246810` | Admin (dasbor + kasir) |
| `kasir` | `112233` | Kasir (antrean + konfirmasi bayar) |

> Ganti PIN dan `AUTH_SECRET` sebelum dipakai produksi. PIN disimpan sebagai hash scrypt.

### Skema singkat

`settings`, `users`, `categories`, `products`, `product_options`, `product_option_values`, `tables`,
`orders`, `order_items`, `order_status_history`, `payments`, `refund_requests`, `stock_movements`,
`shifts`, `promos`, `loyalty_points`, `audit_logs`.

`db:migrate` menjalankan `schema.sql` lalu menyinkronkan kolom/indeks baru yang belum ada di
database lama (mis. `products.cost`, `orders.shift_id`, `payments.cash_received`), jadi aman
dijalankan pada database yang sudah berisi data.

TiDB Serverless tidak mengaktifkan foreign key, jadi relasi dan konsistensi dijaga di lapisan
aplikasi (`src/lib/orders.ts`), termasuk pengurangan/restorasi stok dan transisi status pesanan.

---

## 4. Deploy ke Vercel

1. Push folder ini ke repositori GitHub/GitLab.
   ```bash
   git init
   git add .
   git commit -m "cafe bdait malik: fondasi PWA + alur pelanggan"
   git branch -M main
   git remote add origin <url-repo>
   git push -u origin main
   ```
2. Di <https://vercel.com> → **Add New Project** → import repositori tersebut.
   Framework terdeteksi otomatis sebagai **Next.js**; tidak perlu mengubah build command.
3. Tambahkan Environment Variables untuk **Production** (dan Preview bila perlu):

   | Key | Nilai |
   | --- | --- |
   | `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` | kredensial MySQL |
   | `AUTH_SECRET` | string acak ≥ 32 karakter |

4. **Deploy**. Setelah selesai, jalankan migrasi & seed sekali dari lingkungan yang bisa terhubung
   ke database (`npm run db:migrate && npm run db:seed`).
5. Buka domain Vercel di HP → menu browser → **Tambahkan ke layar utama** untuk memasang PWA.

Catatan Vercel:

- Semua route `/api/*` memakai `runtime = "nodejs"` karena `mysql2` butuh TCP.
- Status pesanan diperbarui dengan polling 5 detik di halaman pelanggan — tidak butuh WebSocket.
- Service worker (`public/sw.js`) menyimpan app shell, halaman terakhir, dan katalog
  (stale-while-revalidate). API pesanan/auth **tidak pernah** di-cache.

---

## 5. Alur yang sudah berjalan

### Pelanggan (publik, tanpa akun)

- Beranda, katalog dengan tab **Cafe / Toko**, pencarian, filter kategori, urutan harga.
- Detail produk + varian/add-on + catatan dapur.
- Keranjang tersimpan otomatis (Zustand persist) dan hitung ulang di server saat checkout.
- Checkout: nama, HP opsional (untuk poin), tipe pesanan (dine-in/takeaway/delivery), nomor meja,
  alamat, metode bayar **tunai atau transfer bank**, dan **kode promo**.
- Kode pesanan `BDM-YYMMDD-XXXX`, halaman status dengan timeline, polling 5 detik,
  tombol **"Saya sudah bayar"** untuk transfer, rekening toko, dan tautan WhatsApp kasir.
- Pesanan tunai yang tidak dikonfirmasi kasir otomatis dibatalkan setelah `order_expiry_minutes`.
- Riwayat pesanan per perangkat (IndexedDB + `localStorage`), bisa dibuka lewat kode.
- Halaman info toko, offline fallback, ajakan pasang PWA, manifest + ikon + service worker.

### Kasir

- Login PIN, antrean pesanan (aktif/semua), ringkasan omzet/pesanan hari ini.
- **POS walk-in** (`/kasir/pos`): cari/ketuk produk, pilih varian & add-on, diskon manual,
  nama/HP pelanggan, meja untuk dine-in, uang diterima + kembalian, lalu satu klik membuat pesanan,
  mengonfirmasi pembayaran, dan menutupnya sebagai `selesai`.
- **Shift** (`/kasir/shift`): buka shift dengan modal awal, lihat penjualan tunai/transfer,
  refund, kas seharusnya, tutup shift dengan hitung uang fisik + selisih. POS wajib shift terbuka.
- **Konfirmasi bayar** (tunai meminta uang diterima & menghitung kembalian) → stok kelontong
  berkurang, `stock_movements` tercatat, pembayaran `paid`.
- Ubah status: diterima → disiapkan → siap → selesai; poin loyalitas diberikan saat `selesai`.
- **Ajukan refund** untuk pesanan lunas; eksekusi menunggu persetujuan admin.
- Auto-refresh 12 detik, suara notifikasi pesanan baru (bisa dimatikan), dan audit log tiap aksi.

### Admin

- Login PIN (role admin), ringkasan omzet lunas hari ini, pesanan aktif, stok menipis,
  produk terlaris, dan badge refund menunggu.
- **Produk & kategori**: tambah/edit/arsipkan produk, harga jual & modal (untuk laba kotor),
  SKU/barcode, emoji, lacak stok, ketersediaan, populer; kelola kategori cafe/kelontong.
- **Stok**: barang masuk dan stok opname dengan riwayat pergerakan.
- **Promo/voucher**: persen atau nominal, maks. diskon, min. belanja, periode, kuota pemakaian.
- **Meja & QR**: CRUD meja, generator QR (`/menu?meja=KODE`) dan cetak.
- **Pelanggan & loyalitas**: daftar pelanggan ber-HP, total belanja, poin, penyesuaian poin manual.
- **Tim & akses**: tambah/edit pengguna, peran publik/kasir/admin, reset PIN, nonaktifkan akun
  (dengan proteksi agar minimal satu admin aktif tetap ada).
- **Pengaturan toko**: identitas, jam buka, pembayaran tunai/transfer + rekening, pajak/layanan,
  ongkir, batas bayar tunai, aturan poin, dan ucapan struk.
- **Laporan**: omzet lunas per rentang tanggal (WIB), per hari/kategori/metode bayar/kasir,
  laba kotor, produk terlaris, stok menipis, dan **ekspor CSV**.
- **Refund**: setujui (stok dikembalikan, pesanan/pembayaran menjadi `refund`) atau tolak.
- **Audit**: jejak aktivitas staf terbaru.

### Aturan bisnis yang sudah diterapkan

- Harga, diskon promo, diskon manual, pajak, biaya layanan, dan ongkir **selalu dihitung ulang
  di server**; kuota promo dihitung dan ditambah dalam transaksi yang sama.
- Stok diperiksa saat pesanan dibuat; stok fisik dipotong saat kasir mengonfirmasi pembayaran
  (sesuai PRD, agar pesanan yang tidak dibayar tidak mengunci stok).
- Idempotency key mencegah pesanan ganda saat koneksi putus/timeout.
- Rate limit sederhana untuk pembuatan pesanan, cek promo, dan percobaan login.
- Refund/void wajib persetujuan admin; stok dan poin loyalitas dikembalikan/ditarik otomatis.
- Tagihan pajak/layanan mengikuti tabel `settings` (default 0%).
- Tanggal laporan memakai zona waktu WIB (UTC+7).

---

## 6. Struktur proyek

```text
src/
  app/
    api/            # route handler publik, auth, pesanan, POS, shift, dan admin/*
    menu/           # katalog + detail produk
    keranjang/      # keranjang
    checkout/       # form & pengiriman pesanan
    pesanan/        # riwayat + status per kode
    kasir/          # antrean, POS walk-in, shift (butuh login staf)
    admin/          # dasbor admin dengan 10 tab modul
    masuk/          # login staf
    info/ offline/  # info toko, fallback offline
  components/
    admin/          # panel produk, promo, laporan, meja, pelanggan, tim, dll.
    kasir/          # nav kasir, POS, panel shift
    ...             # header, nav, katalog, keranjang, checkout, kasir, dll.
  lib/              # db, auth, guard, catalog, orders, admin, shifts, reports,
                    # settings, cart-store, offline-db, dll.
db/
  schema.sql        # skema MySQL/TiDB
  seed.json         # data awal + fallback mode demo
scripts/
  migrate.mjs seed.mjs env.mjs make-icons.mjs
public/
  sw.js icons/ images/   # service worker, ikon PWA, foto produk
design-reference/        # ekspor Figma asli (referensi desain, tidak dipakai runtime)
```

---

## 7. Status & rencana berikutnya

Seluruh modul inti PRD sudah tersedia: katalog & checkout publik, pembayaran tunai/transfer dengan
verifikasi kasir, POS walk-in + shift kas, promo/voucher, refund berjenjang, loyalitas pelanggan,
CRUD produk/kategori/stok, meja + QR, pengguna & peran, pengaturan toko, laporan + ekspor CSV,
dan jejak audit. Aplikasi berjalan dalam mode demo tanpa database dan siap dideploy ke Vercel
dengan TiDB Serverless.

Kandidat iterasi berikutnya:

- Notifikasi push (web push) untuk pesanan baru, di samping suara di layar kasir.
- Pemindai barcode kamera untuk POS (kolom `products.barcode` sudah tersedia).
- Integrasi payment gateway (mis. Midtrans/Xendit) bila ingin pembayaran online otomatis;
  saat ini hanya tunai dan transfer bank, tanpa QRIS.
- Uji beban & pemantauan produksi (log terpusat, alert stok menipis via WhatsApp).
# wpa_bdait_malik
