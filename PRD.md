PRD – cafe bdait malik
Versi: 1.0 | Status: Draft untuk review | Platform: Progressive Web App (mobile-first) | Peran: Publik, Admin, Kasir
1. Ringkasan Eksekutif
Produk ini adalah aplikasi web berbasis PWA yang menggabungkan dua lini bisnis dalam satu sistem: cafe (minuman dan makanan racikan, dibuat saat dipesan) dan toko kelontong (snack dan barang kemasan, dijual langsung dari rak). Pelanggan bisa melihat menu, memesan dari meja atau dari rumah, dan membayar. Kasir mengelola pesanan dan transaksi di tempat. Admin mengelola produk, stok, harga, laporan, dan pengguna.
Prinsip desain: teknologi sederhana, interaktif, dan mobile friendly. Tanpa instalasi dari app store, bisa dipakai di HP murah dengan koneksi tidak stabil, dan alur pemesanan selesai dalam beberapa ketukan.
2. Latar Belakang dan Masalah
• Pencatatan manual (buku/nota) menyebabkan selisih stok dan kasir lambat saat ramai.
• Pelanggan harus antre atau memanggil pelayan hanya untuk melihat menu dan memesan.
• Stok snack kelontong dan bahan cafe tidak terpantau, sehingga sering kehabisan atau menumpuk.
• Pemilik tidak punya data penjualan harian yang cepat dibaca.
• Aplikasi native mahal dibuat dan dirawat, sedangkan PWA cukup untuk kebutuhan ini.
3. Tujuan dan Metrik Keberhasilan
Tujuan
Metrik
Target (3 bulan setelah rilis)
Mempercepat pemesanan
Waktu dari buka menu sampai pesanan terkirim
≤ 90 detik
Mengurangi antrean kasir
Rata-rata waktu transaksi kasir
≤ 30 detik per transaksi
Akurasi stok
Selisih stok sistem vs fisik
≤ 3%
Adopsi pesan mandiri
Persentase pesanan dari HP pelanggan
≥ 40%
Kecepatan aplikasi
Largest Contentful Paint di 4G
≤ 2,5 detik
Kepuasan
Rating pelanggan rata-rata
≥ 4,5 / 5
Visibilitas bisnis
Laporan harian tersedia otomatis
100% hari operasional
Non-tujuan (fase 1): program afiliasi, multi-cabang penuh, integrasi akuntansi penuh, aplikasi kurir sendiri.
4. Lingkup Produk
Dalam lingkup: katalog gabungan (menu cafe + produk kelontong), keranjang dan checkout, pesan dari meja via QR, dine-in, take-away, dan pesan-antar sederhana, POS kasir, manajemen stok, laporan, promo dan poin loyalitas sederhana, notifikasi, mode offline terbatas.
Di luar lingkup fase 1: pengiriman dengan pelacakan GPS, perhitungan HPP otomatis lanjutan, marketplace multi-penjual.
5. Persona dan Peran Pengguna
5.1 Publik (Pelanggan)
Pengunjung cafe, pembeli snack, atau warga sekitar. Bisa memesan sebagai tamu tanpa akun atau login untuk riwayat dan poin. Perangkat dominan: HP Android kelas menengah ke bawah, koneksi bervariasi.
5.2 Kasir
Staf garis depan. Butuh layar cepat, tombol besar, minim langkah, tetap bisa bekerja saat internet putus sebentar. Perangkat: tablet atau HP.
5.3 Admin
Pemilik atau manajer. Mengelola data master, harga, stok, staf, promo, dan membaca laporan. Perangkat: HP dan laptop.
Matriks Hak Akses
Fitur
Publik
Kasir
Admin
Lihat katalog dan promo
✓
✓
✓
Pesan dan bayar
✓
✓ (atas nama pelanggan)
✓
Riwayat dan poin sendiri
✓
–
–
Terima dan proses pesanan
–
✓
✓
Transaksi POS, tutup shift
–
✓
✓
Refund / void
–
Dengan persetujuan
✓
Kelola produk, harga, kategori
–
–
✓
Kelola stok masuk dan opname
–
Lihat saja
✓
Kelola promo dan voucher
–
–
✓
Kelola pengguna dan peran
–
–
✓
Laporan penjualan dan stok
–
Laporan shift sendiri
✓
Pengaturan toko
–
–
✓
6. Perjalanan Pengguna Utama
A. Pelanggan pesan dari meja: scan QR meja → menu terbuka (tanpa login) → pilih item, atur varian dan catatan → keranjang → pilih bayar (QRIS atau tunai di kasir) → pesanan masuk → status berubah real-time (Diterima, Disiapkan, Siap) → notifikasi saat siap.
B. Pelanggan beli snack kelontong: buka tab Toko → cari atau filter kategori → tambah ke keranjang (campur dengan minuman cafe) → ambil di kasir atau antar ke meja.
C. Kasir transaksi langsung: buka shift (input modal kas) → ketuk produk atau scan barcode → pilih pembayaran → cetak atau kirim struk → transaksi tersimpan, stok berkurang otomatis.
D. Admin restok: cek notifikasi stok menipis → catat barang masuk → harga dan stok terbarui → laporan terbarui.
7. Kebutuhan Fungsional
7.1 Modul Publik
ID
Kebutuhan
Prioritas
PUB-01
Beranda: banner promo, kategori, produk terlaris, tombol pesan cepat
Wajib
PUB-02
Katalog dengan tab Cafe dan Toko, pencarian, filter kategori, urutan harga/terlaris
Wajib
PUB-03
Detail produk: foto, deskripsi, harga, varian (ukuran, gula, es), tambahan (topping), catatan
Wajib
PUB-04
Indikator stok: tersedia, tinggal sedikit, habis (menu cafe memakai status tersedia/tidak)
Wajib
PUB-05
Keranjang interaktif: ubah jumlah, hapus, ringkasan harga real-time, simpan otomatis di perangkat
Wajib
PUB-06
Checkout tamu: nama, nomor meja atau pilih take-away/antar, catatan
Wajib
PUB-07
Pembayaran: tunai di kasir, QRIS statis/dinamis, transfer; status pembayaran terlihat
Wajib
PUB-08
Lacak status pesanan real-time dan halaman riwayat
Wajib
PUB-09
Akun opsional (nomor HP + OTP atau email): riwayat, favorit, poin
Sebaiknya
PUB-10
Voucher dan poin loyalitas sederhana
Sebaiknya
PUB-11
Pesan-antar sederhana dalam radius tertentu dengan ongkir tetap
Sebaiknya
PUB-12
Ulasan dan rating setelah pesanan selesai
Opsional
PUB-13
Halaman info: jam buka, lokasi (peta), kontak, tombol WhatsApp
Wajib
PUB-14
Ajakan pasang ke layar utama (install PWA)
Wajib
7.2 Modul Kasir
ID
Kebutuhan
Prioritas
KSR-01
Login dengan PIN atau username, sesi singkat dan aman
Wajib
KSR-02
Buka dan tutup shift dengan hitungan kas dan selisih
Wajib
KSR-03
Antrean pesanan masuk (online/QR) dengan suara dan penanda baru
Wajib
KSR-04
Ubah status pesanan: Diterima, Disiapkan, Siap, Selesai, atau Batal
Wajib
KSR-05
POS: grid produk, pencarian, scan barcode lewat kamera, keranjang cepat
Wajib
KSR-06
Pembayaran: tunai (hitung kembalian), QRIS, transfer, split payment
Wajib
KSR-07
Struk digital (tautan/WhatsApp) dan opsi cetak thermal Bluetooth
Wajib
KSR-08
Diskon manual terbatas dan penerapan voucher
Wajib
KSR-09
Void/refund dengan alasan dan persetujuan admin
Wajib
KSR-10
Mode offline: transaksi tunai tetap dicatat lokal dan disinkronkan saat online
Sebaiknya
KSR-11
Tandai menu cafe habis secara cepat
Sebaiknya
KSR-12
Laporan ringkas shift sendiri
Wajib
7.3 Modul Admin
ID
Kebutuhan
Prioritas
ADM-01
Dasbor: penjualan hari ini, pesanan aktif, produk terlaris, stok menipis, grafik mingguan
Wajib
ADM-02
Manajemen produk: tambah/ubah/arsip, foto, kategori, harga, varian, tipe (cafe atau kelontong)
Wajib
ADM-03
Manajemen kategori dan urutan tampil
Wajib
ADM-04
Stok kelontong: barang masuk, penyesuaian, stok minimum, opname, barcode/SKU
Wajib
ADM-05
Bahan baku cafe sederhana: stok bahan dan pengurangan manual atau per resep dasar
Sebaiknya
ADM-06
Promo: diskon persen/nominal, voucher kode, periode aktif, paket bundling
Wajib
ADM-07
Manajemen pengguna: kasir, reset PIN, nonaktifkan
Wajib
ADM-08
Manajemen meja dan pembuatan QR per meja
Wajib
ADM-09
Laporan: penjualan harian/mingguan/bulanan, per kategori, per kasir, per metode bayar, laba kotor kasar
Wajib
ADM-10
Ekspor laporan ke CSV/Excel dan PDF
Wajib
ADM-11
Persetujuan void/refund dan log aktivitas (audit trail)
Wajib
ADM-12
Pengaturan toko: nama, logo, jam buka, pajak, biaya layanan, ongkir, metode bayar, template struk
Wajib
ADM-13
Pelanggan dan poin: daftar, riwayat, penyesuaian poin
Sebaiknya
ADM-14
Pemasok dan pembelian sederhana
Opsional
8. Kebutuhan PWA
• Web App Manifest: nama, ikon (192 dan 512 px, maskable), warna tema, display standalone, start_url.
• Service Worker: cache app shell (stale-while-revalidate), cache gambar katalog, halaman fallback offline.
• Offline: katalog terakhir tetap dapat dilihat; keranjang tersimpan lokal; kasir dapat mencatat transaksi dalam antrean sinkronisasi (Background Sync bila didukung).
• Push notification: pesanan siap (publik), pesanan baru dan stok menipis (kasir/admin); izin diminta kontekstual, bukan saat pertama buka.
• Install prompt: ajakan memasang tampil setelah interaksi bermakna.
• HTTPS wajib, pembaruan aplikasi dengan banner versi baru tersedia.
• Catatan kompatibilitas: push di iOS hanya berjalan jika PWA sudah dipasang ke layar utama; sediakan alternatif (WhatsApp atau halaman status).
9. Desain UX dan Interaksi
• Mobile first, layout 360 px sebagai dasar, area sentuh minimal 44 px, navigasi bawah (Beranda, Menu, Keranjang, Pesanan, Akun).
• Interaktif sederhana: tombol +/- langsung di kartu produk, keranjang melayang dengan total, animasi ringan saat tambah ke keranjang, skeleton loading, swipe pada kategori, pull-to-refresh pada status pesanan.
• Aksesibilitas: kontras WCAG AA, ukuran font dapat diperbesar, label formulir jelas.
• Bahasa: Bahasa Indonesia utama; struktur siap multi-bahasa.
• Kasir: tema terang kontras tinggi, tombol besar, mode landscape tablet, pintasan produk favorit.
• Admin: tabel responsif yang berubah menjadi kartu di HP, grafik sederhana, aksi massal untuk harga dan stok.
• Mode gelap opsional.
10. Alur Status Pesanan
Draf → Menunggu Pembayaran → Dibayar → Diterima → Disiapkan → Siap → Selesai, dengan cabang Dibatalkan dan Refund. Pesanan campuran (minuman cafe + snack) dipecah secara internal: item cafe masuk antrean dapur/bar, item kelontong langsung siap diambil.
11. Model Data (Tingkat Tinggi)
• users: id, nama, peran (publik/kasir/admin), kontak, PIN/hash, status
• products: id, tipe (cafe/kelontong), nama, kategori, harga, SKU/barcode, foto, aktif
• variants dan addons: opsi per produk, selisih harga
• inventory dan stock_movements: stok, stok minimum, satuan; pergerakan masuk, keluar, penyesuaian, alasan, pelaku
• orders: kode, sumber (QR/online/POS), tipe (dine-in/take-away/antar), meja, status, total, pelanggan
• order_items: produk, varian, jumlah, harga saat transaksi, catatan
• payments: metode, jumlah, status, referensi
• shifts: kasir, kas awal, kas akhir, selisih
• promos, vouchers, loyalty_points, tables, settings, audit_logs
12. Arsitektur dan Teknologi (Sederhana)
• Frontend: satu codebase PWA, misalnya Next.js atau Vite + React/Vue, Tailwind CSS, state ringan (Zustand/Pinia), IndexedDB (Dexie) untuk data offline.
• Backend: REST API (Node.js) atau layanan terkelola (Supabase/Firebase) agar cepat dibangun dan murah dirawat.
• Database: PostgreSQL dengan aturan akses per peran (RLS atau middleware).
• Real-time: WebSocket/Server-Sent Events atau fitur realtime bawaan layanan untuk status pesanan.
• Pembayaran: agregator QRIS (misalnya Midtrans atau Xendit) dengan webhook, serta opsi tunai dan transfer manual.
• Gambar: object storage dengan kompresi dan format WebP.
• Hosting: VPS kecil atau platform serverless dengan CDN; pencadangan basis data harian.
• Monitoring: log kesalahan dan uptime check.
13. Kebutuhan Non-Fungsional
Aspek
Kebutuhan
Performa
LCP ≤ 2,5 dtk di 4G; bundel awal ≤ 200 KB gzip; skor Lighthouse ≥ 90
Ketersediaan
≥ 99,5% pada jam operasional
Keamanan
HTTPS, hash PIN/kata sandi, RBAC, rate limiting, validasi input, proteksi XSS/CSRF, verifikasi tanda tangan webhook
Privasi
Data pribadi minimum (nama, nomor HP), persetujuan jelas, kebijakan privasi, hapus data atas permintaan
Skalabilitas
Mendukung ≥ 200 pesanan/hari dan 30 pengguna bersamaan pada fase awal
Kompatibilitas
Chrome/Edge/Samsung Internet 2 versi terakhir, Safari iOS 16.4+, Android 8+
Keandalan data
Pembulatan dan pajak konsisten, harga dikunci saat transaksi, sinkronisasi offline tanpa duplikasi
Pemeliharaan
Kode modular, dokumentasi API, migrasi basis data terversi
14. Aturan Bisnis Penting
1. Harga yang tersimpan di pesanan tidak berubah meski harga produk diubah kemudian.
2. Stok kelontong berkurang saat pesanan dibayar (atau dikonfirmasi), dan kembali bila dibatalkan.
3. Pesanan online tunai otomatis kedaluwarsa jika tidak dikonfirmasi dalam batas waktu (default 30 menit).
4. Void/refund wajib alasan dan persetujuan admin; setiap aksi tercatat di audit trail.
5. Voucher memiliki masa berlaku, batas pemakaian, dan minimal belanja.
6. Poin loyalitas diberikan setelah pesanan berstatus Selesai.
7. Produk habis tidak bisa dimasukkan ke keranjang; menu cafe dapat dinonaktifkan sementara.
15. Keamanan dan Pencegahan Penyalahgunaan
• Pelanggan tamu dibatasi: batas pesanan per jam per perangkat/IP untuk mencegah spam.
• Kasir tidak dapat mengubah harga master atau menghapus riwayat.
• Sesi kasir otomatis terkunci setelah tidak aktif; kunci layar dengan PIN.
• Akun admin memakai kata sandi kuat dan verifikasi tambahan bila memungkinkan.
• Webhook pembayaran divalidasi; status bayar tidak diambil dari klien.
16. Analitik dan Pelaporan
• Peristiwa yang dilacak: lihat menu, tambah keranjang, mulai checkout, pesanan selesai, pembayaran gagal, instal PWA.
• Corong konversi: kunjungan, keranjang, checkout, bayar.
• Laporan admin: omzet, jumlah transaksi, rata-rata nilai pesanan, jam ramai, produk terlaris dan kurang laku, perputaran stok snack, perbandingan cafe vs kelontong.
17. Rencana Rilis dan Fase
Fase
Isi
Perkiraan
0. Persiapan
Konfirmasi kebutuhan, data produk, desain UI, pilih tech stack
1–2 minggu
1. MVP
Katalog gabungan, keranjang, pesan via QR, POS kasir, status pesanan, stok dasar, dasbor dan laporan dasar, PWA install
6–8 minggu
2. Penguatan
QRIS otomatis, offline kasir, push notifikasi, voucher, struk Bluetooth, ekspor laporan
4–6 minggu
3. Pertumbuhan
Akun dan poin, pesan-antar, ulasan, bahan baku/resep, pemasok
4–6 minggu
18. Strategi Pengujian
• Uji unit untuk perhitungan harga, pajak, diskon, dan stok.
• Uji alur end-to-end tiga peran (Playwright atau Cypress).
• Uji perangkat nyata: Android murah, iPhone, tablet kasir.
• Uji jaringan: 3G lambat dan mode offline.
• Uji beban ringan jam sibuk.
• Uji penerimaan pengguna (UAT) bersama kasir dan pemilik sebelum rilis.
19. Risiko dan Mitigasi
Risiko
Dampak
Mitigasi
Internet cafe tidak stabil
Transaksi terhambat
Mode offline kasir, antrean sinkronisasi
Keterbatasan push di iOS
Notifikasi terlewat
Halaman status real-time dan alternatif WhatsApp
Selisih stok kelontong
Laporan tidak akurat
Opname berkala, log pergerakan stok
Staf sulit beradaptasi
Adopsi rendah
Antarmuka sederhana, pelatihan singkat, panduan dalam aplikasi
Pembayaran QRIS gagal atau ganda
Sengketa transaksi
Webhook idempoten, rekonsiliasi harian
Foto produk berat
Aplikasi lambat
Kompresi otomatis, lazy loading, WebP
20. Asumsi dan Pertanyaan Terbuka
1. Apakah ada satu atau beberapa cabang? (asumsi: satu lokasi)
2. Apakah pesan-antar dibutuhkan sejak MVP? (asumsi: fase 3)
3. Metode pembayaran apa yang tersedia sekarang? (asumsi: tunai, QRIS, transfer)
4. Apakah sudah ada printer thermal dan perangkat barcode? (asumsi: printer Bluetooth opsional, scan lewat kamera)
5. Apakah perlu pajak dan biaya layanan? (asumsi: dapat diatur di pengaturan)
6. Apakah dapur memerlukan layar terpisah? (asumsi: memakai antrean di perangkat kasir)
7. Anggaran dan tenggat peluncuran?
21. Kriteria Penerimaan MVP
• Pelanggan dapat membuka menu via QR tanpa login dan mengirim pesanan campuran cafe + snack.
• Kasir menerima pesanan baru secara real-time, memprosesnya, dan menyelesaikan pembayaran.
• Stok kelontong berkurang otomatis dan admin menerima peringatan stok minimum.
• Admin dapat mengubah harga/produk dan perubahan tampil di publik dalam hitungan detik.
• Aplikasi dapat dipasang ke layar utama dan katalog tetap tampil saat offline.
• Laporan penjualan harian akurat terhadap transaksi tercatat.