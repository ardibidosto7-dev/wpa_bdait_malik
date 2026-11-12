"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cartCount, useCartStore } from "@/lib/cart-store";

type Item = {
  href: string;
  label: string;
  path: string;
  badge?: boolean;
};

const ITEMS: Item[] = [
  { href: "/", label: "Beranda", path: "M12 3.2 3 10.4V21h6.4v-5.6h5.2V21H21V10.4L12 3.2Z" },
  {
    href: "/menu",
    label: "Menu",
    path: "M4 4h7v7H4V4Zm9 0h7v7h-7V4ZM4 13h7v7H4v-7Zm9 0h7v7h-7v-7Z",
  },
  {
    href: "/keranjang",
    label: "Keranjang",
    path: "M7 4h10l1.2 14.1a2 2 0 0 1-2 2.2H7.8a2 2 0 0 1-2-2.2L7 4Zm2.2 2-.9 12h7.4l-.9-12H9.2ZM9 2h2v4H9Zm4 0h2v4h-2Z",
    badge: true,
  },
  {
    href: "/pesanan",
    label: "Pesanan",
    path: "M6 3h12a2 2 0 0 1 2 2v16l-3-2-2 2-2-2-2 2-2-2-3 2V5a2 2 0 0 1 2-2Zm2 5h8v1.6H8V8Zm0 3.4h8v1.6H8v-1.6Zm0 3.4h5v1.6H8v-1.6Z",
  },
  {
    href: "/masuk",
    label: "Akun",
    path: "M12 3a4.2 4.2 0 1 1 0 8.4A4.2 4.2 0 0 1 12 3Zm0 10.2c4.6 0 7.5 2.3 7.5 5.3V21H4.5v-2.5c0-3 2.9-5.3 7.5-5.3Z",
  },
];

export function BottomNav() {
  const pathname = usePathname();
  const lines = useCartStore((state) => state.lines);
  const hydrated = useCartStore((state) => state.hydrated);
  const count = hydrated ? cartCount(lines) : 0;

  if (pathname.startsWith("/kasir") || pathname.startsWith("/admin") || pathname.startsWith("/offline")) {
    return null;
  }

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line-soft bg-white/95 backdrop-blur-md safe-bottom md:hidden"
      aria-label="Navigasi utama"
    >
      <div className="app-shell grid grid-cols-5 px-1 pt-1">
        {ITEMS.map((item) => {
          const active =
            item.href === "/" ? pathname === "/" : pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`relative flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl text-[10.5px] font-semibold transition-colors ${
                active ? "text-clay" : "text-muted"
              }`}
            >
              <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
                <path fill="currentColor" d={item.path} />
              </svg>
              <span>{item.label}</span>
              {item.badge && count > 0 ? (
                <span className="absolute right-3 top-1.5 grid min-w-4 place-items-center rounded-full bg-clay px-1 text-[9px] font-bold leading-4 text-white">
                  {count > 9 ? "9+" : count}
                </span>
              ) : null}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
