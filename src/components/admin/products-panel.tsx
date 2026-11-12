"use client";

import { useMemo, useState } from "react";
import type { AdminCategory, AdminProduct, ProductInput } from "@/lib/admin";
import type { StockMovementRow } from "@/lib/types";
import type { Section } from "@/lib/types";
import { apiRequest } from "@/lib/client-api";
import { formatIDR } from "@/lib/money";

type Props = {
  initialProducts: AdminProduct[];
  initialCategories: AdminCategory[];
  initialMovements: StockMovementRow[];
  dbReady: boolean;
};

type Draft = {
  id?: number;
  name: string;
  categoryId: string;
  price: string;
  cost: string;
  stock: string;
  minStock: string;
  sku: string;
  barcode: string;
  emoji: string;
  description: string;
  trackStock: boolean;
  isAvailable: boolean;
  isPopular: boolean;
};

const EMPTY: Draft = {
  name: "",
  categoryId: "",
  price: "",
  cost: "",
  stock: "0",
  minStock: "0",
  sku: "",
  barcode: "",
  emoji: "",
  description: "",
  trackStock: false,
  isAvailable: true,
  isPopular: false,
};

export function ProductsPanel({ initialProducts, initialCategories, initialMovements, dbReady }: Props) {
  const [products, setProducts] = useState(initialProducts);
  const [categories, setCategories] = useState(initialCategories);
  const [movements, setMovements] = useState(initialMovements);
  const [query, setQuery] = useState("");
  const [section, setSection] = useState<"semua" | Section>("semua");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [catName, setCatName] = useState("");
  const [catSection, setCatSection] = useState<Section>("cafe");
  const [showCategories, setShowCategories] = useState(false);

  const [stockTarget, setStockTarget] = useState<string>("");
  const [stockMode, setStockMode] = useState<"in" | "opname">("in");
  const [stockValue, setStockValue] = useState("");
  const [stockNote, setStockNote] = useState("");

  const visible = useMemo(() => {
    const term = query.trim().toLowerCase();
    return products.filter((product) => {
      if (section !== "semua" && product.section !== section) return false;
      if (!term) return true;
      return (
        product.name.toLowerCase().includes(term) ||
        product.categoryName.toLowerCase().includes(term) ||
        (product.sku ?? "").toLowerCase().includes(term)
      );
    });
  }, [products, query, section]);

  const lowStock = products.filter((product) => product.trackStock && product.stock <= product.minStock);

  async function reload() {
    const [nextProducts, nextMovements] = await Promise.all([
      apiRequest<AdminProduct[]>("/api/admin/products"),
      apiRequest<StockMovementRow[]>("/api/admin/stock?limit=40"),
    ]);
    setProducts(nextProducts);
    setMovements(nextMovements);
  }

  function startCreate() {
    setDraft({ ...EMPTY, categoryId: String(categories[0]?.id ?? "") });
    setError(null);
    setNotice(null);
  }

  function startEdit(product: AdminProduct) {
    setDraft({
      id: product.id,
      name: product.name,
      categoryId: String(product.categoryId),
      price: String(product.price),
      cost: String(product.cost),
      stock: String(product.stock),
      minStock: String(product.minStock),
      sku: product.sku ?? "",
      barcode: product.barcode ?? "",
      emoji: product.emoji ?? "",
      description: product.description,
      trackStock: product.trackStock,
      isAvailable: product.isAvailable,
      isPopular: product.isPopular,
    });
    setError(null);
    setNotice(null);
  }

  async function saveProduct(event: React.FormEvent) {
    event.preventDefault();
    if (!draft) return;
    setBusy(true);
    setError(null);
    const payload: ProductInput = {
      name: draft.name,
      categoryId: Number(draft.categoryId),
      price: Number(draft.price) || 0,
      cost: Number(draft.cost) || 0,
      stock: Number(draft.stock) || 0,
      minStock: Number(draft.minStock) || 0,
      sku: draft.sku,
      barcode: draft.barcode,
      emoji: draft.emoji,
      description: draft.description,
      trackStock: draft.trackStock,
      isAvailable: draft.isAvailable,
      isPopular: draft.isPopular,
    };
    try {
      if (draft.id) {
        await apiRequest(`/api/admin/products/${draft.id}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
        setNotice(`Produk ${draft.name} diperbarui.`);
      } else {
        await apiRequest("/api/admin/products", { method: "POST", body: JSON.stringify(payload) });
        setNotice(`Produk ${draft.name} ditambahkan.`);
      }
      setDraft(null);
      await reload();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Gagal menyimpan produk.");
    } finally {
      setBusy(false);
    }
  }

  async function removeProduct(product: AdminProduct) {
    if (!window.confirm(`Arsipkan ${product.name}? Produk tidak muncul lagi di menu publik.`)) return;
    setBusy(true);
    setError(null);
    try {
      await apiRequest(`/api/admin/products/${product.id}`, { method: "DELETE" });
      setNotice(`${product.name} diarsipkan.`);
      await reload();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Gagal mengarsipkan produk.");
    } finally {
      setBusy(false);
    }
  }

  async function addCategory(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const next = await apiRequest<AdminCategory[]>("/api/admin/categories", {
        method: "POST",
        body: JSON.stringify({ name: catName, section: catSection }),
      });
      setCategories(next);
      setCatName("");
      setNotice("Kategori ditambahkan.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Gagal menambah kategori.");
    } finally {
      setBusy(false);
    }
  }

  async function removeCategory(category: AdminCategory) {
    if (category.productCount > 0) {
      setError("Kategori masih dipakai produk. Pindahkan produknya dulu.");
      return;
    }
    if (!window.confirm(`Nonaktifkan kategori ${category.name}?`)) return;
    setBusy(true);
    try {
      await apiRequest(`/api/admin/categories/${category.id}`, { method: "DELETE" });
      setCategories(await apiRequest<AdminCategory[]>("/api/admin/categories"));
      setNotice("Kategori dinonaktifkan.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Gagal menghapus kategori.");
    } finally {
      setBusy(false);
    }
  }

  async function submitStock(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const result = await apiRequest<{ productName: string; before: number; after: number }>(
        "/api/admin/stock",
        {
          method: "POST",
          body: JSON.stringify({
            productId: Number(stockTarget),
            mode: stockMode,
            qty: stockMode === "in" ? Number(stockValue) : undefined,
            count: stockMode === "opname" ? Number(stockValue) : undefined,
            note: stockNote,
          }),
        },
      );
      setNotice(
        stockMode === "in"
          ? `${result.productName}: stok ${result.before} → ${result.after}.`
          : `${result.productName}: opname ${result.before} → ${result.after}.`,
      );
      setStockValue("");
      setStockNote("");
      await reload();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Gagal menyesuaikan stok.");
    } finally {
      setBusy(false);
    }
  }

  const trackedProducts = products.filter((product) => product.trackStock);

  return (
    <div className="space-y-3">
      {!dbReady ? (
        <p className="rounded-xl border border-sand bg-peach px-3 py-2 text-[11.5px] text-ink-soft">
          Mode demo: perubahan produk butuh konfigurasi database.
        </p>
      ) : null}

      {error ? (
        <p role="alert" className="rounded-xl bg-clay-soft px-3 py-2 text-[11.5px] text-clay">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="rounded-xl bg-leaf-soft px-3 py-2 text-[11.5px] text-leaf">{notice}</p>
      ) : null}

      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-[15px] font-bold">Produk &amp; stok</h2>
          <p className="text-[11px] text-muted">{products.length} produk aktif · {lowStock.length} stok menipis</p>
        </div>
        <button type="button" onClick={startCreate} disabled={!dbReady} className="btn btn-primary min-h-9 px-3 text-[12px]">
          + Produk
        </button>
      </div>

      {draft ? (
        <form onSubmit={saveProduct} className="card space-y-2.5 p-3.5">
          <div className="flex items-center justify-between">
            <h3 className="text-[13px] font-bold">{draft.id ? "Edit produk" : "Produk baru"}</h3>
            <button type="button" onClick={() => setDraft(null)} className="text-[11px] text-muted underline">
              Tutup
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <label className="col-span-2">
              <span className="label">Nama produk</span>
              <input
                value={draft.name}
                onChange={(event) => setDraft({ ...draft, name: event.target.value })}
                className="field"
                required
                maxLength={120}
              />
            </label>
            <label>
              <span className="label">Kategori</span>
              <select
                value={draft.categoryId}
                onChange={(event) => setDraft({ ...draft, categoryId: event.target.value })}
                className="field"
                required
              >
                <option value="">Pilih</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="label">Emoji</span>
              <input
                value={draft.emoji}
                onChange={(event) => setDraft({ ...draft, emoji: event.target.value })}
                className="field"
                maxLength={8}
                placeholder="☕"
              />
            </label>
            <label>
              <span className="label">Harga jual</span>
              <input
                type="number"
                min={0}
                value={draft.price}
                onChange={(event) => setDraft({ ...draft, price: event.target.value })}
                className="field"
                required
              />
            </label>
            <label>
              <span className="label">Harga modal</span>
              <input
                type="number"
                min={0}
                value={draft.cost}
                onChange={(event) => setDraft({ ...draft, cost: event.target.value })}
                className="field"
              />
            </label>
            <label>
              <span className="label">Stok</span>
              <input
                type="number"
                min={0}
                value={draft.stock}
                onChange={(event) => setDraft({ ...draft, stock: event.target.value })}
                className="field"
              />
            </label>
            <label>
              <span className="label">Stok minimum</span>
              <input
                type="number"
                min={0}
                value={draft.minStock}
                onChange={(event) => setDraft({ ...draft, minStock: event.target.value })}
                className="field"
              />
            </label>
            <label>
              <span className="label">SKU</span>
              <input
                value={draft.sku}
                onChange={(event) => setDraft({ ...draft, sku: event.target.value })}
                className="field"
                maxLength={40}
              />
            </label>
            <label>
              <span className="label">Barcode</span>
              <input
                value={draft.barcode}
                onChange={(event) => setDraft({ ...draft, barcode: event.target.value })}
                className="field"
                maxLength={64}
              />
            </label>
            <label className="col-span-2">
              <span className="label">Deskripsi</span>
              <textarea
                value={draft.description}
                onChange={(event) => setDraft({ ...draft, description: event.target.value })}
                rows={2}
                className="field resize-none"
                maxLength={1000}
              />
            </label>
          </div>

          <div className="flex flex-wrap gap-3 text-[11.5px]">
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={draft.trackStock}
                onChange={(event) => setDraft({ ...draft, trackStock: event.target.checked })}
              />
              Lacak stok
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={draft.isAvailable}
                onChange={(event) => setDraft({ ...draft, isAvailable: event.target.checked })}
              />
              Tersedia
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={draft.isPopular}
                onChange={(event) => setDraft({ ...draft, isPopular: event.target.checked })}
              />
              Populer
            </label>
          </div>

          <button type="submit" disabled={busy} className="btn btn-primary w-full">
            {busy ? "Menyimpan…" : draft.id ? "Simpan perubahan" : "Tambah produk"}
          </button>
        </form>
      ) : null}

      <div className="card p-3">
        <button
          type="button"
          onClick={() => setShowCategories((value) => !value)}
          className="flex w-full items-center justify-between text-[12.5px] font-semibold"
        >
          <span>Kategori ({categories.length})</span>
          <span className="text-[11px] text-muted">{showCategories ? "Tutup" : "Kelola"}</span>
        </button>
        {showCategories ? (
          <div className="mt-2.5 space-y-2">
            <ul className="space-y-1">
              {categories.map((category) => (
                <li key={category.id} className="flex items-center justify-between rounded-lg bg-paper px-2.5 py-1.5 text-[11.5px]">
                  <span>
                    <span className="font-semibold">{category.name}</span>
                    <span className="text-muted"> · {category.section} · {category.productCount} produk</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => void removeCategory(category)}
                    disabled={busy}
                    className="text-[10.5px] font-semibold text-clay"
                  >
                    Nonaktifkan
                  </button>
                </li>
              ))}
            </ul>
            <form onSubmit={addCategory} className="flex gap-2">
              <input
                value={catName}
                onChange={(event) => setCatName(event.target.value)}
                placeholder="Nama kategori baru"
                className="field flex-1"
                required
                maxLength={80}
              />
              <select
                value={catSection}
                onChange={(event) => setCatSection(event.target.value as Section)}
                className="field w-28"
              >
                <option value="cafe">Cafe</option>
                <option value="kelontong">Kelontong</option>
              </select>
              <button type="submit" disabled={busy || !dbReady} className="btn btn-secondary px-3 text-[12px]">
                Tambah
              </button>
            </form>
          </div>
        ) : null}
      </div>

      <div className="card p-3">
        <h3 className="text-[12.5px] font-bold">Stok masuk / opname</h3>
        <form onSubmit={submitStock} className="mt-2 grid grid-cols-2 gap-2">
          <label className="col-span-2">
            <span className="label">Produk</span>
            <select
              value={stockTarget}
              onChange={(event) => setStockTarget(event.target.value)}
              className="field"
              required
            >
              <option value="">Pilih produk</option>
              {trackedProducts.map((product) => (
                <option key={product.id} value={product.id}>
                  {product.name} (stok {product.stock})
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="label">Jenis</span>
            <select
              value={stockMode}
              onChange={(event) => setStockMode(event.target.value as "in" | "opname")}
              className="field"
            >
              <option value="in">Barang masuk</option>
              <option value="opname">Stok opname</option>
            </select>
          </label>
          <label>
            <span className="label">{stockMode === "in" ? "Jumlah masuk" : "Hasil hitung"}</span>
            <input
              type="number"
              min={0}
              value={stockValue}
              onChange={(event) => setStockValue(event.target.value)}
              className="field"
              required
            />
          </label>
          <label className="col-span-2">
            <span className="label">Catatan (opsional)</span>
            <input
              value={stockNote}
              onChange={(event) => setStockNote(event.target.value)}
              className="field"
              maxLength={160}
              placeholder="Contoh: kiriman supplier pagi"
            />
          </label>
          <button type="submit" disabled={busy || !dbReady || !stockTarget} className="btn btn-leaf col-span-2">
            {busy ? "Menyimpan…" : "Simpan stok"}
          </button>
        </form>
      </div>

      <div className="flex gap-2">
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Cari produk, SKU, kategori…"
          className="field flex-1"
          aria-label="Cari produk"
        />
        <select
          value={section}
          onChange={(event) => setSection(event.target.value as "semua" | Section)}
          className="field w-28"
          aria-label="Filter bagian"
        >
          <option value="semua">Semua</option>
          <option value="cafe">Cafe</option>
          <option value="kelontong">Kelontong</option>
        </select>
      </div>

      <ul className="space-y-2">
        {visible.map((product) => {
          const margin = product.price > 0 ? Math.round(((product.price - product.cost) / product.price) * 100) : 0;
          return (
            <li key={product.id} className="card p-3">
              <div className="flex items-start gap-2.5">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-paper text-lg" aria-hidden="true">
                  {product.emoji || (product.section === "cafe" ? "☕" : "🛒")}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <p className="truncate text-[12.5px] font-semibold">{product.name}</p>
                    {!product.isAvailable ? (
                      <span className="rounded-full bg-paper px-1.5 py-0.5 text-[9px] font-semibold text-muted">nonaktif</span>
                    ) : null}
                  </div>
                  <p className="text-[10.5px] text-muted">
                    {product.categoryName} · {formatIDR(product.price)} · modal {formatIDR(product.cost)} ({margin}%)
                  </p>
                  <p className="mt-0.5 text-[10.5px] text-muted">
                    {product.trackStock ? (
                      <span className={product.stock <= product.minStock ? "font-semibold text-clay" : ""}>
                        Stok {product.stock} / min {product.minStock}
                      </span>
                    ) : (
                      "Dibuat saat dipesan"
                    )}
                    {product.sku ? ` · SKU ${product.sku}` : ""}
                  </p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <button type="button" onClick={() => startEdit(product)} className="text-[10.5px] font-semibold text-clay">
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => void removeProduct(product)}
                    disabled={busy}
                    className="text-[10.5px] text-muted"
                  >
                    Arsipkan
                  </button>
                </div>
              </div>
            </li>
          );
        })}
        {visible.length === 0 ? (
          <li className="card px-4 py-6 text-center text-[11.5px] text-muted">Belum ada produk yang cocok.</li>
        ) : null}
      </ul>

      <div className="card p-3">
        <h3 className="text-[12.5px] font-bold">Riwayat stok terakhir</h3>
        {movements.length === 0 ? (
          <p className="mt-1.5 text-[11px] text-muted">Belum ada pergerakan stok.</p>
        ) : (
          <ul className="mt-2 divide-y divide-line-soft">
            {movements.slice(0, 15).map((movement) => (
              <li key={movement.id} className="flex items-center justify-between gap-2 py-1.5 text-[11px]">
                <div className="min-w-0">
                  <p className="truncate font-medium">{movement.productName}</p>
                  <p className="text-[10px] text-muted">
                    {movement.type === "in" ? "Masuk" : movement.type === "out" ? "Terjual" : movement.type === "return" ? "Retur" : "Opname"}
                    {movement.note ? ` · ${movement.note}` : ""}
                  </p>
                </div>
                <span className={`shrink-0 font-semibold ${movement.afterQty < movement.beforeQty ? "text-clay" : "text-leaf"}`}>
                  {movement.beforeQty} → {movement.afterQty}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
