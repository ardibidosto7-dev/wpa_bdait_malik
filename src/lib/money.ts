export function formatIDR(value: number): string {
  const rounded = Math.round(Number.isFinite(value) ? value : 0);
  return `Rp${rounded.toLocaleString("id-ID")}`;
}

export function formatNumber(value: number): string {
  return Math.round(value).toLocaleString("id-ID");
}

/** Potongan persen dengan pembulatan ke rupiah terdekat. */
export function percentOf(base: number, percent: number): number {
  return Math.round((base * percent) / 100);
}
