export type Section = "cafe" | "kelontong";

export type OrderStatus =
  | "draf"
  | "menunggu_pembayaran"
  | "menunggu_verifikasi"
  | "dibayar"
  | "diterima"
  | "disiapkan"
  | "siap"
  | "selesai"
  | "dibatalkan"
  | "refund";

export type PaymentMethod = "cash" | "transfer";
export type PaymentStatus = "unpaid" | "pending" | "paid" | "refunded" | "failed";
export type OrderType = "dine-in" | "takeaway" | "delivery";
export type Role = "publik" | "kasir" | "admin";

export type ProductOptionValue = {
  id: number;
  label: string;
  priceDelta: number;
  isDefault: boolean;
};

export type ProductOption = {
  id: number;
  name: string;
  type: "variant" | "addon";
  required: boolean;
  maxSelect: number;
  values: ProductOptionValue[];
};

export type Product = {
  id: number;
  slug: string;
  name: string;
  section: Section;
  description: string;
  price: number;
  cost: number;
  sku: string | null;
  image: string | null;
  emoji: string | null;
  trackStock: boolean;
  stock: number;
  minStock: number;
  isAvailable: boolean;
  isPopular: boolean;
  categoryId: number;
  categoryName: string;
  categorySlug: string;
  options: ProductOption[];
};

export type Category = {
  id: number;
  slug: string;
  name: string;
  section: Section;
};

export type StoreTable = {
  id: number;
  code: string;
  name: string;
};

export type Settings = Record<string, string>;

export type SelectedOption = {
  optionId: number;
  optionName: string;
  valueId: number;
  label: string;
  priceDelta: number;
};

export type CartLine = {
  key: string;
  productId: number;
  slug: string;
  name: string;
  section: Section;
  image: string | null;
  emoji: string | null;
  basePrice: number;
  unitPrice: number;
  qty: number;
  stock: number | null;
  options: SelectedOption[];
  note: string;
};

export type OrderItem = {
  id: number;
  productId: number;
  name: string;
  section: Section;
  qty: number;
  unitPrice: number;
  lineTotal: number;
  options: SelectedOption[];
  note: string | null;
};

export type Order = {
  code: string;
  source: "qr" | "online" | "pos";
  type: OrderType;
  tableCode: string | null;
  customerName: string;
  customerPhone: string | null;
  address: string | null;
  note: string | null;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  subtotal: number;
  discount: number;
  tax: number;
  serviceFee: number;
  deliveryFee: number;
  total: number;
  createdAt: string;
  paidAt: string | null;
  items: OrderItem[];
  history: { status: string; actor: string; note: string | null; createdAt: string }[];
};

export type SessionUser = {
  id: number;
  name: string;
  username: string;
  role: Role;
};

export type CheckoutInput = {
  customerName: string;
  customerPhone?: string;
  type: OrderType;
  tableCode?: string;
  address?: string;
  note?: string;
  paymentMethod: PaymentMethod;
  promoCode?: string;
  items: {
    productId: number;
    qty: number;
    optionValueIds: number[];
    note?: string;
  }[];
};

/* ───────────────────────────── modul staf ─────────────────────────────── */

export type Promo = {
  id: number;
  code: string;
  title: string;
  type: "percent" | "amount";
  value: number;
  maxDiscount: number;
  minSpend: number;
  startsAt: string | null;
  endsAt: string | null;
  usageLimit: number;
  usedCount: number;
  active: boolean;
};

export type StaffUser = SessionUser & {
  phone: string | null;
  active: boolean;
  createdAt: string;
};

export type Shift = {
  id: number;
  userId: number;
  userName: string;
  status: "open" | "closed";
  openingCash: number;
  closingCash: number | null;
  expectedCash: number | null;
  difference: number | null;
  openedAt: string;
  closedAt: string | null;
};

export type ShiftSummary = {
  orders: number;
  cashSales: number;
  transferSales: number;
  refunds: number;
  expectedCash: number;
  difference?: number;
};

export type RefundRequest = {
  id: number;
  orderCode: string;
  customerName: string;
  total: number;
  reason: string;
  requestedBy: string;
  status: "menunggu" | "disetujui" | "ditolak";
  decidedBy: string | null;
  decisionNote: string | null;
  createdAt: string;
  decidedAt: string | null;
};

export type StockMovementRow = {
  id: number;
  productName: string;
  type: "in" | "out" | "adjustment" | "return";
  qty: number;
  beforeQty: number;
  afterQty: number;
  reference: string | null;
  note: string | null;
  actor: string | null;
  createdAt: string;
};

export type CustomerRow = {
  phone: string;
  name: string;
  orders: number;
  totalSpent: number;
  points: number;
  lastOrderAt: string;
};

export type ReportBucket = { label: string; amount: number; count: number };

export type ReportData = {
  range: { from: string; to: string; label: string };
  totals: {
    revenue: number;
    orders: number;
    average: number;
    cafeRevenue: number;
    tokoRevenue: number;
    discount: number;
    tax: number;
    service: number;
    delivery: number;
    grossProfit: number;
  };
  daily: ReportBucket[];
  bySection: ReportBucket[];
  byCategory: ReportBucket[];
  byPayment: ReportBucket[];
  byCashier: ReportBucket[];
  topProducts: { name: string; qty: number; revenue: number }[];
  lowStock: { name: string; stock: number; minStock: number }[];
  pendingRefunds: number;
  statusCounts: { status: string; count: number }[];
};

export type AuditLogRow = {
  id: number;
  actor: string;
  action: string;
  entity: string | null;
  entityId: string | null;
  meta: string | null;
  createdAt: string;
};

