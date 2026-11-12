"use client";

import { useState } from "react";
import type {
  AdminCategory,
  AdminProduct,
  AdminTable,
} from "@/lib/admin";
import type {
  AuditLogRow,
  CustomerRow,
  Promo,
  RefundRequest,
  ReportData,
  StaffUser,
  StockMovementRow,
} from "@/lib/types";
import type { DashboardSummary } from "@/lib/orders";
import { formatIDR } from "@/lib/money";
import { formatDay } from "@/lib/datetime";
import { ProductsPanel } from "./products-panel";
import { PromosPanel } from "./promos-panel";
import { ReportsPanel } from "./reports-panel";
import { TablesPanel } from "./tables-panel";
import { CustomersPanel } from "./customers-panel";
import { TeamPanel } from "./team-panel";
import { SettingsPanel } from "./settings-panel";
import { RefundsPanel } from "./refunds-panel";
import { AuditPanel } from "./audit-panel";

export type AdminTab =
  | "ringkasan"
  | "produk"
  | "promo"
  | "laporan"
  | "meja"
  | "pelanggan"
  | "tim"
  | "pengaturan"
  | "refund"
  | "audit";

const TABS: { id: AdminTab; label: string }[] = [
  { id: "ringkasan", label: "Ringkasan" },
  { id: "produk", label: "Produk" },
  { id: "promo", label: "Promo" },
  { id: "laporan", label: "Laporan" },
  { id: "meja", label: "Meja" },
  { id: "pelanggan", label: "Pelanggan" },
  { id: "tim", label: "Tim" },
  { id: "pengaturan", label: "Atur" },
  { id: "refund", label: "Refund" },
  { id: "audit", label: "Audit" },
];

type Props = {
  currentUserId: number;
  dbReady: boolean;
  summary: DashboardSummary;
  products: AdminProduct[];
  categories: AdminCategory[];
  movements: StockMovementRow[];
  promos: Promo[];
  report: ReportData;
  tables: AdminTable[];
  customers: CustomerRow[];
  users: StaffUser[];
  settings: Record<string, string>;
  refunds: RefundRequest[];
  audit: AuditLogRow[];
};

export function AdminShell(props: Props) {
  const [tab, setTab] = useState<AdminTab>("ringkasan");
  const pendingRefunds = props.refunds.filter((refund) => refund.status === "menunggu").length;

  return (
    <div>
      <nav
        aria-label="Menu admin"
        className="no-scrollbar -mx-4 mt-3 flex gap-1.5 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:overflow-visible md:px-0"
      >
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              setTab(item.id);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            aria-pressed={tab === item.id}
            className={`chip min-h-8 shrink-0 px-3 text-[11px] ${
              tab === item.id ? "bg-ink text-white" : "text-ink-soft"
            }`}
          >
            {item.label}
            {item.id === "refund" && pendingRefunds > 0 ? (
              <span className="rounded-full bg-clay px-1.5 text-[9px] font-bold text-white">{pendingRefunds}</span>
            ) : null}
          </button>
        ))}
      </nav>

      <div className="mt-3 pb-4">
        {tab === "ringkasan" ? (
          <div className="space-y-3">
            <div>
              <h2 className="text-[15px] font-bold">Ringkasan bisnis</h2>
              <p className="text-[11px] text-muted">{formatDay(new Date().toISOString())} · hari berjalan (WIB)</p>
            </div>

            <div className="rounded-3xl bg-ink p-4 text-cream md:p-6">
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-sand">Omzet lunas hari ini</p>
              <p className="mt-1 text-[26px] font-bold tracking-tight">{formatIDR(props.summary.revenueToday)}</p>
              <div className="mt-3 flex gap-5 text-[11px] text-cream/70">
                <span>
                  <strong className="text-cream">{props.summary.ordersToday}</strong> pesanan
                </span>
                <span>
                  <strong className="text-cream">{props.summary.activeOrders}</strong> sedang berjalan
                </span>
              </div>
            </div>

            {pendingRefunds > 0 ? (
              <button
                type="button"
                onClick={() => setTab("refund")}
                className="w-full rounded-2xl border border-sand bg-peach px-3 py-2.5 text-left text-[11.5px] text-ink-soft"
              >
                <strong>{pendingRefunds} refund</strong> menunggu persetujuanmu. Ketuk untuk meninjau.
              </button>
            ) : null}

            <div className="grid gap-3 md:grid-cols-2">
              <section className="card p-3.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-[13px] font-bold">Stok menipis</h3>
                  <button type="button" onClick={() => setTab("produk")} className="text-[10.5px] font-semibold text-clay">
                    Kelola stok
                  </button>
                </div>
                {props.summary.lowStock.length === 0 ? (
                  <p className="mt-2 text-[11.5px] text-muted">Semua stok kelontong di atas batas minimum.</p>
                ) : (
                  <ul className="mt-2 divide-y divide-line-soft">
                    {props.summary.lowStock.map((item) => (
                      <li key={item.name} className="flex items-center justify-between py-1.5 text-[11.5px]">
                        <span>{item.name}</span>
                        <span className="font-semibold text-clay">
                          {item.stock} / min {item.minStock}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="card p-3.5">
                <h3 className="text-[13px] font-bold">Produk terlaris hari ini</h3>
                {props.summary.topProducts.length === 0 ? (
                  <p className="mt-2 text-[11.5px] text-muted">Belum ada penjualan tercatat hari ini.</p>
                ) : (
                  <ol className="mt-2 space-y-1.5">
                    {props.summary.topProducts.map((item, index) => (
                      <li key={item.name} className="flex items-center gap-2.5 text-[11.5px]">
                        <span className="grid size-5 shrink-0 place-items-center rounded-full bg-paper text-[10px] font-bold">
                          {index + 1}
                        </span>
                        <span className="flex-1">{item.name}</span>
                        <span className="font-semibold">{item.qty}×</span>
                      </li>
                    ))}
                  </ol>
                )}
              </section>
            </div>
          </div>
        ) : null}

        {tab === "produk" ? (
          <ProductsPanel
            initialProducts={props.products}
            initialCategories={props.categories}
            initialMovements={props.movements}
            dbReady={props.dbReady}
          />
        ) : null}
        {tab === "promo" ? <PromosPanel initialPromos={props.promos} dbReady={props.dbReady} /> : null}
        {tab === "laporan" ? <ReportsPanel initialReport={props.report} /> : null}
        {tab === "meja" ? <TablesPanel initialTables={props.tables} dbReady={props.dbReady} /> : null}
        {tab === "pelanggan" ? (
          <CustomersPanel
            initialCustomers={props.customers}
            loyaltyRate={props.settings.loyalty_rate ?? "1"}
            dbReady={props.dbReady}
          />
        ) : null}
        {tab === "tim" ? (
          <TeamPanel initialUsers={props.users} currentUserId={props.currentUserId} dbReady={props.dbReady} />
        ) : null}
        {tab === "pengaturan" ? (
          <SettingsPanel initialSettings={props.settings} dbReady={props.dbReady} />
        ) : null}
        {tab === "refund" ? <RefundsPanel initialRefunds={props.refunds} dbReady={props.dbReady} /> : null}
        {tab === "audit" ? <AuditPanel initialLogs={props.audit} /> : null}
      </div>
    </div>
  );
}
