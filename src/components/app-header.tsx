"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cartCount, useCartStore } from "@/lib/cart-store";

export function AppHeader() {
  const lines = useCartStore((state) => state.lines);
  const hydrated = useCartStore((state) => state.hydrated);
  const tableCode = useCartStore((state) => state.tableCode);
  const pathname = usePathname();
  const count = hydrated ? cartCount(lines) : 0;

  if (pathname.startsWith("/kasir") || pathname.startsWith("/admin")) return null;

  return (
    <header className="sticky top-0 z-30 border-b border-line-soft bg-cream/85 backdrop-blur-md">
      <div className="app-shell flex h-14 items-center justify-between px-4">
        <Link href="/" className="flex items-center gap-2.5" aria-label="Beranda cafe bdait malik">
          <span className="grid size-9 place-items-center rounded-xl bg-ink text-sm font-bold text-sand">
            bd
          </span>
          <span className="leading-tight">
            <span className="block text-[13.5px] font-bold tracking-tight text-ink">cafe bdait malik</span>
            <span className="block text-[10px] font-medium uppercase tracking-[0.12em] text-muted">
              cafe &amp; kelontong
            </span>
          </span>
        </Link>

        <nav className="hidden items-center gap-6 md:flex" aria-label="Navigasi pelanggan">
          {[
            { href: "/", label: "Beranda" },
            { href: "/menu", label: "Menu" },
            { href: "/info", label: "Info toko" },
            { href: "/pesanan", label: "Pesanan" },
          ].map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`text-sm font-semibold transition-colors ${
                  active ? "text-clay" : "text-muted hover:text-ink"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-1.5">
          <Link
            href={tableCode ? "/menu" : "/menu?pilih=meja"}
            className="flex h-9 items-center gap-1 rounded-full border border-line bg-white px-2.5 text-[11.5px] font-semibold text-ink-soft"
          >
            <svg viewBox="0 0 24 24" className="size-3.5 text-clay" aria-hidden="true">
              <path
                fill="currentColor"
                d="M4 10h16a1 1 0 0 1 1 1c0 4-2.5 7-6 7v2H9v-2c-3.5 0-6-3-6-7a1 1 0 0 1 1-1Zm1.4-5.2 1.1 1.6A7.9 7.9 0 0 0 4 10H2c0-2.1.9-3.9 2.3-5.2h1.1ZM17.5 4.8A8 8 0 0 1 22 10h-2a7.9 7.9 0 0 0-2.5-3.6l1.1-1.6h-1.1Z"
              />
            </svg>
            {hydrated && tableCode ? `Meja ${tableCode}` : "Pilih meja"}
          </Link>

          <Link
            href="/keranjang"
            className="relative grid size-9 place-items-center rounded-full border border-line bg-white text-ink"
            aria-label={`Keranjang${count > 0 ? `, ${count} item` : ""}`}
          >
            <svg viewBox="0 0 24 24" className="size-4.5" aria-hidden="true">
              <path
                fill="currentColor"
                d="M7 4h10l1.2 14.1a2 2 0 0 1-2 2.2H7.8a2 2 0 0 1-2-2.2L7 4Zm2.2 2-.9 12h7.4l-.9-12H9.2Z"
              />
              <path fill="currentColor" d="M9 2h2v4H9zM13 2h2v4h-2z" />
            </svg>
            {count > 0 ? (
              <span className="absolute -right-1 -top-1 grid min-w-4.5 place-items-center rounded-full bg-clay px-1 text-[10px] font-bold leading-4.5 text-white">
                {count > 99 ? "99+" : count}
              </span>
            ) : null}
          </Link>
        </div>
      </div>
    </header>
  );
}
