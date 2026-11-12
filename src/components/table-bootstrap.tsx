"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useCartStore } from "@/lib/cart-store";

/** Menyimpan nomor meja dari QR (`?meja=07`) lalu membersihkan URL. */
export function TableBootstrap({ code }: { code: string }) {  const setTableCode = useCartStore((state) => state.setTableCode);
  const router = useRouter();

  useEffect(() => {
    const cleaned = code.replace(/[^0-9A-Za-z-]/g, "").slice(0, 8).toUpperCase();
    if (cleaned) setTableCode(cleaned);
    router.replace("/", { scroll: false });
  }, [code, router, setTableCode]);

  return null;
}
