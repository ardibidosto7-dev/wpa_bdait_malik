import { CheckoutClient } from "@/components/checkout-client";
import { getTables } from "@/lib/catalog";
import { hasDatabase } from "@/lib/db";
import { getSettings, pickPublicSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export const metadata = { title: "Checkout" };

export default async function CheckoutPage() {
  const [settings, tables] = await Promise.all([getSettings(), getTables()]);

  return (
    <div className="mx-auto px-4 pt-4 md:max-w-5xl md:pt-8">
      <header>
        <h1 className="text-[22px] font-bold tracking-tight">Checkout</h1>
        <p className="mt-1 text-[12px] text-muted">
          Tanpa akun. Cukup nama, lalu pilih cara bayar.
        </p>
      </header>

      <CheckoutClient
        settings={pickPublicSettings(settings)}
        tables={tables}
        dbReady={hasDatabase()}
      />
    </div>
  );
}
