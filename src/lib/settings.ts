import seed from "../../db/seed.json";
import { hasDatabase, query } from "./db";
import type { Settings } from "./types";

const defaults = seed.settings as Settings;

export async function getSettings(): Promise<Settings> {
  if (!hasDatabase()) return { ...defaults };

  try {
    const rows = await query<{ key: string; value: string }>('SELECT "key", "value" FROM settings');
    const stored = Object.fromEntries(rows.map((row) => [row.key, row.value]));
    return { ...defaults, ...stored };
  } catch (error) {
    console.warn("[settings] gagal membaca tabel settings, memakai nilai default:", error);
    return { ...defaults };
  }
}

export const PUBLIC_SETTING_KEYS = [
  "store_name",
  "tagline",
  "address",
  "phone",
  "whatsapp",
  "open_hours",
  "maps_url",
  "delivery_fee",
  "delivery_max_km",
  "min_order",
  "cash_note",
  "transfer_note",
  "payment_cash_enabled",
  "payment_transfer_enabled",
  "bank_account",
  "bank_holder",
  "loyalty_rate",
  "loyalty_min_spend",
  "delivery_note",
  "receipt_footer",
  "tax_percent",
  "service_percent",
  "order_expiry_minutes",
] as const;

export function pickPublicSettings(settings: Settings): Settings {
  const result: Settings = {};
  for (const key of PUBLIC_SETTING_KEYS) {
    if (settings[key] !== undefined) result[key] = settings[key];
  }
  return result;
}

export function numberSetting(settings: Settings, key: string, fallback = 0): number {
  const parsed = Number(settings[key]);
  return Number.isFinite(parsed) ? parsed : fallback;
}
