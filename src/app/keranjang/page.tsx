import { CartClient } from "@/components/cart-client";

export const metadata = { title: "Keranjang" };

export default function CartPage() {
  return (
    <div className="px-4 pt-4">
      <header>
        <h1 className="text-[22px] font-bold tracking-tight">Keranjang</h1>
        <p className="mt-1 text-[12px] text-muted">
          Tersimpan otomatis di perangkat, aman kalau aplikasi tertutup.
        </p>
      </header>
      <CartClient />
    </div>
  );
}
