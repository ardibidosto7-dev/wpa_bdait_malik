"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/kasir", label: "Antrean" },
  { href: "/kasir/pos", label: "POS" },
  { href: "/kasir/shift", label: "Shift" },
];

export function KasirNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Menu kasir"
      className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 md:mx-0 md:overflow-visible md:px-0"
    >
      {LINKS.map((link) => {
        const active = pathname === link.href;
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? "page" : undefined}
            className={`chip min-h-8 shrink-0 px-3.5 text-[11.5px] font-semibold ${
              active ? "bg-ink text-white" : "text-ink-soft"
            }`}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
