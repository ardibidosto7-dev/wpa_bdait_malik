"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { CartLine } from "@/lib/types";

export function lineKey(productId: number, optionValueIds: number[], note: string): string {
  const options = [...optionValueIds].sort((a, b) => a - b).join("-");
  const suffix = note.trim().toLowerCase().replace(/\s+/g, " ").slice(0, 60);
  return `${productId}|${options}|${suffix}`;
}

type CartState = {
  lines: CartLine[];
  tableCode: string | null;
  hydrated: boolean;
  setHydrated: (value: boolean) => void;
  setTableCode: (code: string | null) => void;
  addLine: (line: CartLine) => void;
  setQty: (key: string, qty: number) => void;
  removeLine: (key: string) => void;
  clear: () => void;
};

export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      lines: [],
      tableCode: null,
      hydrated: false,
      setHydrated: (value) => set({ hydrated: value }),
      setTableCode: (code) => set({ tableCode: code ? code.replace(/\D/g, "").slice(0, 3) : null }),
      addLine: (line) =>
        set((state) => {
          const existing = state.lines.find((item) => item.key === line.key);
          if (existing) {
            return {
              lines: state.lines.map((item) =>
                item.key === line.key ? { ...item, qty: Math.min(item.qty + line.qty, 99) } : item,
              ),
            };
          }
          return { lines: [...state.lines, line] };
        }),
      setQty: (key, qty) =>
        set((state) => ({
          lines: state.lines
            .map((item) => (item.key === key ? { ...item, qty: Math.max(1, Math.min(qty, 99)) } : item))
            .filter((item) => item.qty > 0),
        })),
      removeLine: (key) => set((state) => ({ lines: state.lines.filter((item) => item.key !== key) })),
      clear: () => set({ lines: [] }),
    }),
    {
      name: "bdm-cart-v1",
      version: 1,
      partialize: (state) => ({ lines: state.lines, tableCode: state.tableCode }),
      onRehydrateStorage: () => (state) => {
        state?.setHydrated(true);
      },
    },
  ),
);

export function cartCount(lines: CartLine[]): number {
  return lines.reduce((sum, line) => sum + line.qty, 0);
}

export function cartSubtotal(lines: CartLine[]): number {
  return lines.reduce((sum, line) => sum + line.unitPrice * line.qty, 0);
}
