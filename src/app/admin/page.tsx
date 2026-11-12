import Link from "next/link";
import { redirect } from "next/navigation";
import { LogoutButton } from "@/components/logout-button";
import { AdminShell } from "@/components/admin/admin-shell";
import { getSessionUser, hasRole } from "@/lib/auth";
import { getDashboardSummary } from "@/lib/orders";
import { hasDatabase } from "@/lib/db";
import {
  listAdminCategories,
  listAdminProducts,
  listAdminTables,
  listAuditLogs,
  listCustomers,
  listPromos,
  listRefunds,
  listSettings,
  listStockMovements,
  listUsers,
} from "@/lib/admin";
import { buildReport } from "@/lib/reports";

export const dynamic = "force-dynamic";

export const metadata = { title: "Ringkasan bisnis" };

export default async function AdminPage() {
  const user = await getSessionUser();
  if (!user) redirect("/masuk?next=/admin");
  if (!hasRole(user, ["admin"])) redirect(user.role === "kasir" ? "/kasir" : "/masuk");

  const [
    summary,
    products,
    categories,
    movements,
    promos,
    report,
    tables,
    customers,
    users,
    settings,
    refunds,
    audit,
  ] = await Promise.all([
    getDashboardSummary(),
    listAdminProducts(),
    listAdminCategories(),
    listStockMovements(40),
    listPromos(),
    buildReport(),
    listAdminTables(),
    listCustomers(100),
    listUsers(),
    listSettings(),
    listRefunds(100),
    listAuditLogs(60),
  ]);

  return (
    <div className="min-h-dvh bg-cream">
      <header className="sticky top-0 z-30 border-b border-line-soft bg-cream/95 backdrop-blur">
        <div className="app-shell flex h-14 items-center justify-between px-4">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-clay">Admin</p>
            <p className="text-[13px] font-bold leading-tight">{user.name}</p>
          </div>
          <div className="flex items-center gap-1.5">
            <Link
              href="/kasir"
              className="rounded-lg border border-line bg-white px-2.5 py-1.5 text-[11px] font-semibold text-ink-soft"
            >
              Kasir
            </Link>
            <LogoutButton />
          </div>
        </div>
      </header>

      <div className="app-shell px-4 pb-10 pt-3">
        {!hasDatabase() ? (
          <p className="mb-3 rounded-xl border border-sand bg-peach px-3 py-2 text-[11.5px] leading-relaxed text-ink-soft">
            <strong>Mode demo:</strong> data di bawah berasal dari seed/placeholder. Isi{" "}
            <code>DB_HOST</code> atau <code>DATABASE_URL</code> lalu jalankan <code>db:migrate</code> dan <code>db:seed</code> untuk
            mengaktifkan pengelolaan.
          </p>
        ) : null}

        <AdminShell
          currentUserId={user.id}
          dbReady={hasDatabase()}
          summary={summary}
          products={products}
          categories={categories}
          movements={movements}
          promos={promos}
          report={report}
          tables={tables}
          customers={customers}
          users={users}
          settings={settings}
          refunds={refunds}
          audit={audit}
        />
      </div>
    </div>
  );
}
