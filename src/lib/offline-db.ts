"use client";

import Dexie, { type Table } from "dexie";
import type { Product } from "@/lib/types";

type CachedCatalog = {
  key: string;
  products: Product[];
  updatedAt: number;
};

type OrderHistoryEntry = {
  code: string;
  total: number;
  createdAt: number;
  status: string;
};

class BdmOfflineDb extends Dexie {
  catalog!: Table<CachedCatalog, string>;
  orders!: Table<OrderHistoryEntry, string>;

  constructor() {
    super("bdm-offline");
    this.version(1).stores({
      catalog: "key, updatedAt",
      orders: "code, createdAt",
    });
  }
}

let instance: BdmOfflineDb | null = null;

function db(): BdmOfflineDb | null {
  if (typeof window === "undefined") return null;
  if (!instance) instance = new BdmOfflineDb();
  return instance;
}

export async function cacheCatalog(products: Product[]): Promise<void> {
  const store = db();
  if (!store) return;
  try {
    await store.catalog.put({ key: "products", products, updatedAt: Date.now() });
  } catch {
    // cache offline bersifat opsional
  }
}

export async function readCachedCatalog(): Promise<Product[] | null> {
  const store = db();
  if (!store) return null;
  try {
    const row = await store.catalog.get("products");
    return row?.products ?? null;
  } catch {
    return null;
  }
}

export async function rememberOrder(entry: OrderHistoryEntry): Promise<void> {
  const store = db();
  if (!store) return;
  try {
    await store.orders.put(entry);
  } catch {
    // abaikan
  }
}

export async function listRememberedOrders(): Promise<OrderHistoryEntry[]> {
  const store = db();
  if (!store) return [];
  try {
    return await store.orders.orderBy("createdAt").reverse().toArray();
  } catch {
    return [];
  }
}

export async function forgetOrder(code: string): Promise<void> {
  const store = db();
  if (!store) return;
  try {
    await store.orders.delete(code);
  } catch {
    // abaikan
  }
}
