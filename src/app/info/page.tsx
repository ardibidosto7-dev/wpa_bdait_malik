import Link from "next/link";
import { getSettings } from "@/lib/settings";
import { formatIDR } from "@/lib/money";

export const metadata = { title: "Info toko" };
export const dynamic = "force-dynamic";

export default async function InfoPage() {
  const settings = await getSettings();
  const whatsapp = (settings.whatsapp ?? "6281234567890").replace(/\D/g, "");

  return (
    <div className="px-4 pt-4 pb-4">
      <header>
        <h1 className="text-[22px] font-bold tracking-tight">Info toko</h1>
        <p className="mt-1 text-[12px] text-muted">{settings.tagline}</p>
      </header>

      <section className="card mt-4 overflow-hidden">
        <div className="bg-ink p-4 text-cream">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-sand">Buka setiap hari</p>
          <p className="mt-1 text-[19px] font-bold">{settings.open_hours ?? "08.00 - 22.00"}</p>
          <p className="mt-1 text-[11.5px] text-cream/70">{settings.address}</p>
        </div>
        <div className="grid grid-cols-2 divide-x divide-line-soft">
          <a
            href={`https://wa.me/${whatsapp}`}
            target="_blank"
            rel="noreferrer"
            className="flex flex-col gap-0.5 p-3.5 text-[11.5px]"
          >
            <span className="font-semibold">WhatsApp</span>
            <span className="text-muted">{settings.phone ?? "-"}</span>
          </a>
          <a
            href={settings.maps_url ?? "https://maps.google.com"}
            target="_blank"
            rel="noreferrer"
            className="flex flex-col gap-0.5 p-3.5 text-[11.5px]"
          >
            <span className="font-semibold">Petunjuk arah</span>
            <span className="text-muted">Buka di Google Maps</span>
          </a>
        </div>
      </section>

      <section className="card mt-3 p-3.5">
        <h2 className="text-[13px] font-bold">Cara pesan</h2>
        <ol className="mt-2 space-y-2 text-[11.5px] leading-relaxed text-ink-soft">
          <li>
            <span className="font-semibold">1. Pilih meja.</span> Pindai QR di meja atau ketuk nomor meja di
            bagian atas. Bisa juga pilih bawa pulang atau diantar.
          </li>
          <li>
            <span className="font-semibold">2. Isi keranjang.</span> Menu cafe dan produk kelontong bisa
            digabung dalam satu pesanan.
          </li>
          <li>
            <span className="font-semibold">3. Bayar.</span> Tunai di kasir atau transfer bank. Status
            pesanan bisa dipantau dari halaman pesanan.
          </li>
        </ol>
      </section>

      <section className="card mt-3 p-3.5">
        <h2 className="text-[13px] font-bold">Ongkir &amp; pembayaran</h2>
        <dl className="mt-2 space-y-1.5 text-[11.5px]">
          <div className="flex justify-between">
            <dt className="text-muted">Ongkir dalam kota</dt>
            <dd className="font-semibold">
              {formatIDR(Number(settings.delivery_fee ?? 0))} / radius {settings.delivery_max_km ?? 5} km
            </dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted">Pajak</dt>
            <dd className="font-semibold">{Number(settings.tax_percent ?? 0)}%</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted">Biaya layanan</dt>
            <dd className="font-semibold">{Number(settings.service_percent ?? 0)}%</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted">Metode</dt>
            <dd className="font-semibold">Tunai · Transfer bank</dd>
          </div>
        </dl>
      </section>

      <section className="card mt-3 p-3.5">
        <h2 className="text-[13px] font-bold">Pasang aplikasi</h2>
        <p className="mt-1 text-[11.5px] leading-relaxed text-muted">
          Di Android/Chrome: buka menu browser → <em>Tambahkan ke layar utama</em>. Di iPhone/Safari:
          tombol Bagikan → <em>Tambahkan ke Layar Utama</em>. Setelah terpasang, katalog terakhir tetap
          terbuka walau sinyal putus.
        </p>
      </section>

      <section className="card mt-3 p-3.5">
        <h2 className="text-[13px] font-bold">Privasi</h2>
        <p className="mt-1 text-[11.5px] leading-relaxed text-muted">
          Kami hanya menyimpan nama dan nomor HP (opsional) untuk keperluan pesanan. Nomor HP tidak
          dibagikan ke pihak lain. Minta penghapusan data kapan saja lewat WhatsApp toko.
        </p>
      </section>

      <div className="mt-4 grid grid-cols-2 gap-2">
        <Link href="/menu" className="btn btn-primary">
          Lihat menu
        </Link>
        <Link href="/masuk" className="btn btn-secondary">
          Masuk staf
        </Link>
      </div>

      <p className="mt-6 text-center text-[10px] text-muted">
        cafe bdait malik · {settings.phone ?? "-"}
      </p>
    </div>
  );
}
