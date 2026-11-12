import type { OrderStatus, PaymentMethod, OrderType } from "./types";

export const STATUS_LABEL: Record<OrderStatus, string> = {
  draf: "Draf",
  menunggu_pembayaran: "Menunggu pembayaran",
  menunggu_verifikasi: "Menunggu verifikasi kasir",
  dibayar: "Dibayar",
  diterima: "Diterima",
  disiapkan: "Disiapkan",
  siap: "Siap diambil",
  selesai: "Selesai",
  dibatalkan: "Dibatalkan",
  refund: "Refund",
};

export const STATUS_TONE: Record<OrderStatus, string> = {
  draf: "bg-paper text-muted",
  menunggu_pembayaran: "bg-peach text-ink-soft",
  menunggu_verifikasi: "bg-peach text-ink-soft",
  dibayar: "bg-leaf-soft text-leaf",
  diterima: "bg-leaf-soft text-leaf",
  disiapkan: "bg-clay-soft text-clay",
  siap: "bg-sage text-leaf",
  selesai: "bg-leaf text-white",
  dibatalkan: "bg-paper text-muted",
  refund: "bg-paper text-muted",
};

export const TIMELINE: { status: OrderStatus; hint: string }[] = [
  { status: "menunggu_pembayaran", hint: "Pesanan tercatat, selesaikan pembayaran." },
  { status: "dibayar", hint: "Pembayaran diterima kasir." },
  { status: "diterima", hint: "Pesanan masuk ke dapur & kasir." },
  { status: "disiapkan", hint: "Sedang disiapkan." },
  { status: "siap", hint: "Siap diambil / diantar." },
  { status: "selesai", hint: "Terima kasih sudah memesan." },
];

const RANK: Record<string, number> = {
  menunggu_pembayaran: 0,
  menunggu_verifikasi: 0,
  dibayar: 1,
  diterima: 2,
  disiapkan: 3,
  siap: 4,
  selesai: 5,
};

export function timelineIndex(status: OrderStatus): number {
  return RANK[status] ?? -1;
}

export function isTerminal(status: OrderStatus): boolean {
  return status === "selesai" || status === "dibatalkan" || status === "refund";
}

export const PAYMENT_LABEL: Record<PaymentMethod, string> = {
  cash: "Tunai di kasir",
  transfer: "Transfer bank",
};

export const ORDER_TYPE_LABEL: Record<OrderType, string> = {
  "dine-in": "Makan di tempat",
  takeaway: "Bawa pulang",
  delivery: "Diantar",
};

export const ACTIVE_ORDER_STATUSES: OrderStatus[] = [
  "menunggu_pembayaran",
  "menunggu_verifikasi",
  "dibayar",
  "diterima",
  "disiapkan",
  "siap",
];
