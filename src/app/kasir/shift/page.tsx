import Link from "next/link";
import { redirect } from "next/navigation";
import { KasirNav } from "@/components/kasir/kasir-nav";
import { ShiftPanel } from "@/components/kasir/shift-panel";
import { LogoutButton } from "@/components/logout-button";
import { getSessionUser, hasRole } from "@/lib/auth";
import { hasDatabase } from "@/lib/db";
import { getOpenShift, getShiftSummary, listShifts } from "@/lib/shifts";

export const dynamic = "force-dynamic";

export const metadata = { title: "Shift kasir" };

export default async function KasirShiftPage() {
  const user = await getSessionUser();
  if (!user) redirect("/masuk?next=/kasir/shift");
  if (!hasRole(user, ["kasir", "admin"])) redirect("/masuk");

  const current = await getOpenShift(user.id);
  const [summary, history] = await Promise.all([
    current ? getShiftSummary(current) : Promise.resolve(null),
    listShifts(user.role === "admin" ? undefined : user.id, 20),
  ]);

  return (
    <div className="min-h-dvh bg-cream">
      <header className="sticky top-0 z-30 border-b border-line-soft bg-cream/95 backdrop-blur">
        <div className="app-shell flex h-14 items-center justify-between px-4">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-clay">Kasir</p>
            <p className="text-[13px] font-bold leading-tight">{user.name}</p>
          </div>
          <div className="flex items-center gap-1.5">
            {user.role === "admin" ? (
              <Link
                href="/admin"
                className="rounded-lg border border-line bg-white px-2.5 py-1.5 text-[11px] font-semibold text-ink-soft"
              >
                Dasbor
              </Link>
            ) : null}
            <LogoutButton />
          </div>
        </div>
      </header>

      <div className="app-shell px-4 pb-10 pt-3">
        <KasirNav />
        <div className="mt-3">
          <h1 className="text-[19px] font-bold tracking-tight">Shift &amp; kas</h1>
          <p className="mb-2 mt-0.5 text-[11.5px] text-muted">
            Catat modal awal dan hitung kas saat tutup shift.
          </p>
          <ShiftPanel
            initialShift={current}
            initialSummary={summary}
            initialHistory={history}
            dbReady={hasDatabase()}
            isAdmin={user.role === "admin"}
          />
        </div>
      </div>
    </div>
  );
}
