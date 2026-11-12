import { notFound } from "next/navigation";
import Link from "next/link";
import { OrderStatusClient } from "@/components/order-status-client";
import { getOrderByCode } from "@/lib/orders";
import { getSettings } from "@/lib/settings";
import type { Order } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return { title: `Pesanan ${code.toUpperCase()}` };
}

export default async function OrderStatusPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;

  let order: Order | null = null;
  let error: string | null = null;

  try {
    order = await getOrderByCode(code);
  } catch (caught) {
    error = caught instanceof Error ? caught.message : "Gagal memuat pesanan.";
  }

  if (error) {
    return (
      <div className="px-4 pt-8 text-center">
        <h1 className="text-lg font-bold">Status belum bisa dimuat</h1>
        <p className="mx-auto mt-2 max-w-xs text-[12.5px] leading-relaxed text-muted">{error}</p>
        <Link href="/pesanan" className="btn btn-secondary mt-5">
          Kembali ke riwayat
        </Link>
      </div>
    );
  }

  if (!order) notFound();

  const settings = await getSettings();

  return (
    <div className="px-4 pt-4">
      <OrderStatusClient
        initialOrder={order}
        whatsapp={settings.whatsapp ?? "6281234567890"}
        notes={{
          cash: settings.cash_note ?? "Bayar di kasir.",
          transfer: settings.transfer_note ?? "Transfer lalu tunjukkan bukti.",
        }}
        bank={{
          account: settings.bank_account ?? "BCA 1234567890",
          holder: settings.bank_holder ?? "cafe bdait malik",
        }}
        receiptFooter={settings.receipt_footer ?? "Terima kasih sudah mampir."}
      />
    </div>
  );
}
