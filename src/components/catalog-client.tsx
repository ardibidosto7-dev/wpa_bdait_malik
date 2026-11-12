"use client";

import { useDeferredValue, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ProductCard } from "@/components/product-card";
import { TablePicker } from "@/components/table-picker";
import { cacheCatalog, readCachedCatalog } from "@/lib/offline-db";
import type { Category, Product, Section, StoreTable } from "@/lib/types";

type Sort = "popular" | "price-asc" | "price-desc" | "name";

const SORT_LABEL: Record<Sort, string> = {
  popular: "Terlaris",
  "price-asc": "Harga terendah",
  "price-desc": "Harga tertinggi",
  name: "Nama A-Z",
};

type Props = {
  products: Product[];
  categories: Category[];
  tables: StoreTable[];
  initialSection?: Section;
  initialCategory?: string;
  openTablePicker?: boolean;
};

export function CatalogClient({
  products,
  categories,
  tables,
  initialSection,
  initialCategory,
  openTablePicker = false,
}: Props) {
  const [section, setSection] = useState<Section>(initialSection ?? "cafe");
  const [category, setCategory] = useState<string | null>(initialCategory ?? null);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("popular");
  const [cached, setCached] = useState<Product[] | null>(null);
  const deferredQuery = useDeferredValue(query);

  useEffect(() => {
    if (products.length > 0) void cacheCatalog(products);
    else void readCachedCatalog().then((rows) => setCached(rows));
  }, [products]);

  const source = products.length > 0 ? products : (cached ?? []);

  const visibleCategories = useMemo(
    () => categories.filter((item) => item.section === section),
    [categories, section],
  );

  const filtered = useMemo(() => {
    const term = deferredQuery.trim().toLowerCase();
    let rows = source.filter((product) => product.section === section);

    if (category) rows = rows.filter((product) => product.categorySlug === category);
    if (term) {
      rows = rows.filter(
        (product) =>
          product.name.toLowerCase().includes(term) ||
          product.description.toLowerCase().includes(term) ||
          product.categoryName.toLowerCase().includes(term),
      );
    }

    switch (sort) {
      case "price-asc":
        rows = [...rows].sort((a, b) => a.price - b.price);
        break;
      case "price-desc":
        rows = [...rows].sort((a, b) => b.price - a.price);
        break;
      case "name":
        rows = [...rows].sort((a, b) => a.name.localeCompare(b.name, "id"));
        break;
      default:
        rows = [...rows].sort(
          (a, b) => Number(b.isPopular) - Number(a.isPopular) || a.name.localeCompare(b.name, "id"),
        );
    }
    return rows;
  }, [source, section, category, deferredQuery, sort]);

  return (
    <div>
      <div className="mt-3 flex items-center justify-between gap-2">
        <div className="flex flex-1 items-center gap-2">
          <div className="flex rounded-full border border-line bg-white p-0.5">
            {(["cafe", "kelontong"] as Section[]).map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => {
                  setSection(value);
                  setCategory(null);
                }}
                aria-pressed={section === value}
                className={`min-h-8 rounded-full px-3 text-[11.5px] font-semibold transition-colors ${
                  section === value ? "bg-ink text-white" : "text-muted"
                }`}
              >
                {value === "cafe" ? "Cafe" : "Toko"}
              </button>
            ))}
          </div>
        </div>
        <TablePicker tables={tables} initialOpen={openTablePicker} />
      </div>

      <div className="sticky top-14 z-20 -mx-4 mt-3 border-b border-line-soft bg-cream/95 px-4 pb-2.5 pt-2 backdrop-blur">
        <label className="relative block">
          <span className="sr-only">Cari produk</span>
          <svg viewBox="0 0 24 24" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden="true">
            <path
              fill="currentColor"
              d="M10.5 3a7.5 7.5 0 1 1-4.6 13.4l-3.2 3.2-1.4-1.4 3.2-3.2A7.5 7.5 0 0 1 10.5 3Zm0 2a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11Z"
            />
          </svg>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={section === "cafe" ? "Cari kopi, roti bakar…" : "Cari snack, air mineral…"}
            className="field h-11 pl-9"
            enterKeyHint="search"
          />
        </label>

        <div className="mt-2 flex items-center gap-2 overflow-x-auto pb-0.5 no-scrollbar">
          <button
            type="button"
            className="chip"
            data-active={category === null}
            onClick={() => setCategory(null)}
          >
            Semua
          </button>
          {visibleCategories.map((item) => (
            <button
              key={item.slug}
              type="button"
              className="chip"
              data-active={category === item.slug}
              onClick={() => setCategory(item.slug)}
            >
              {item.name}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between">
        <p className="text-[11.5px] text-muted">
          {filtered.length} produk · {section === "cafe" ? "dibuat saat dipesan" : "siap dari rak"}
        </p>
        <label className="flex items-center gap-1.5 text-[11.5px] font-medium text-ink-soft">
          <span className="sr-only">Urutkan</span>
          <select
            value={sort}
            onChange={(event) => setSort(event.target.value as Sort)}
            className="h-8 rounded-lg border border-line bg-white px-2 text-[11.5px]"
          >
            {Object.entries(SORT_LABEL).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {!products.length && cached ? (
        <p className="mt-3 rounded-xl border border-sand bg-peach px-3 py-2 text-[11px] text-ink-soft">
          Menampilkan katalog tersimpan di perangkat. Harga terbaru tampil setelah online.
        </p>
      ) : null}

      {filtered.length === 0 ? (
        <div className="card mt-4 px-5 py-8 text-center">
          <p className="text-sm font-semibold">Belum ada yang cocok</p>
          <p className="mt-1 text-[12px] text-muted">
            Coba kata kunci lain atau ganti kategori.
          </p>
          <button
            type="button"
            className="btn btn-secondary mt-4"
            onClick={() => {
              setQuery("");
              setCategory(null);
            }}
          >
            Reset filter
          </button>
        </div>
      ) : (
        <div className="mt-3 grid grid-cols-2 gap-3 pb-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {filtered.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}

      <p className="pb-2 text-center text-[10.5px] text-muted">
        Butuh bantuan memilih?{" "}
        <Link href="/info" className="font-semibold text-clay">
          Lihat info toko
        </Link>
      </p>
    </div>
  );
}
