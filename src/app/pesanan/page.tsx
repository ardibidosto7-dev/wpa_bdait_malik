import { OrderHistoryClient } from "@/components/order-history-client";

export const metadata = { title: "Pesanan saya" };

export default function OrdersPage() {
  return (
    <div className="px-4 pt-4">
      <header>
        <h1 className="text-[22px] font-bold tracking-tight">Pesanan</h1>
        <p className="mt-1 text-[12px] leading-relaxed text-muted">
          Riwayat tersimpan di perangkat ini. Simpan kode pesanan untuk membuka status dari HP lain.
        </p>
      </header>
      <OrderHistoryClient />
    </div>
  );
}
