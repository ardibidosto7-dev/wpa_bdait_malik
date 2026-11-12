-- cafe bdait malik — skema PostgreSQL untuk Neon.
-- Aman dijalankan berulang: semua tabel dan indeks memakai IF NOT EXISTS.

CREATE TABLE IF NOT EXISTS settings (
  "key"       VARCHAR(64) PRIMARY KEY,
  "value"     TEXT NOT NULL,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS users (
  id          BIGSERIAL PRIMARY KEY,
  name        VARCHAR(80) NOT NULL,
  username    VARCHAR(40) NOT NULL UNIQUE,
  role        VARCHAR(16) NOT NULL DEFAULT 'publik' CHECK (role IN ('publik','kasir','admin')),
  phone       VARCHAR(24),
  pin_hash    VARCHAR(255) NOT NULL,
  active      SMALLINT NOT NULL DEFAULT 1,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS categories (
  id          BIGSERIAL PRIMARY KEY,
  slug        VARCHAR(64) NOT NULL UNIQUE,
  name        VARCHAR(80) NOT NULL,
  section     VARCHAR(16) NOT NULL CHECK (section IN ('cafe','kelontong')),
  sort_order  INT NOT NULL DEFAULT 0,
  active      SMALLINT NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS idx_categories_section ON categories (section, sort_order);

CREATE TABLE IF NOT EXISTS products (
  id            BIGSERIAL PRIMARY KEY,
  category_id   BIGINT NOT NULL,
  slug          VARCHAR(96) NOT NULL UNIQUE,
  name          VARCHAR(120) NOT NULL,
  section       VARCHAR(16) NOT NULL CHECK (section IN ('cafe','kelontong')),
  description   TEXT,
  price         INT NOT NULL CHECK (price >= 0),
  cost          INT NOT NULL DEFAULT 0 CHECK (cost >= 0),
  sku           VARCHAR(40) UNIQUE,
  barcode       VARCHAR(64),
  image         VARCHAR(255),
  emoji         VARCHAR(8),
  track_stock   SMALLINT NOT NULL DEFAULT 0,
  stock         INT NOT NULL DEFAULT 0,
  min_stock     INT NOT NULL DEFAULT 0,
  is_available  SMALLINT NOT NULL DEFAULT 1,
  is_popular    SMALLINT NOT NULL DEFAULT 0,
  archived      SMALLINT NOT NULL DEFAULT 0,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_products_section ON products (section, archived, is_available);
CREATE INDEX IF NOT EXISTS idx_products_category ON products (category_id);

CREATE TABLE IF NOT EXISTS product_options (
  id          BIGSERIAL PRIMARY KEY,
  product_id  BIGINT NOT NULL,
  name        VARCHAR(60) NOT NULL,
  type        VARCHAR(16) NOT NULL DEFAULT 'variant' CHECK (type IN ('variant','addon')),
  required    SMALLINT NOT NULL DEFAULT 0,
  max_select  INT NOT NULL DEFAULT 1,
  sort_order  INT NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_options_product ON product_options (product_id);

CREATE TABLE IF NOT EXISTS product_option_values (
  id          BIGSERIAL PRIMARY KEY,
  option_id   BIGINT NOT NULL,
  label       VARCHAR(60) NOT NULL,
  price_delta INT NOT NULL DEFAULT 0,
  is_default  SMALLINT NOT NULL DEFAULT 0,
  sort_order  INT NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_values_option ON product_option_values (option_id);

CREATE TABLE IF NOT EXISTS tables (
  id      BIGSERIAL PRIMARY KEY,
  code    VARCHAR(8) NOT NULL UNIQUE,
  name    VARCHAR(40) NOT NULL,
  seats   INT NOT NULL DEFAULT 4,
  active  SMALLINT NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS orders (
  id              BIGSERIAL PRIMARY KEY,
  code            VARCHAR(24) NOT NULL UNIQUE,
  source          VARCHAR(16) NOT NULL DEFAULT 'online' CHECK (source IN ('qr','online','pos')),
  type            VARCHAR(16) NOT NULL DEFAULT 'dine-in' CHECK (type IN ('dine-in','takeaway','delivery')),
  table_code      VARCHAR(8),
  customer_name   VARCHAR(80) NOT NULL,
  customer_phone  VARCHAR(24),
  address         VARCHAR(255),
  note            VARCHAR(255),
  status          VARCHAR(32) NOT NULL DEFAULT 'menunggu_pembayaran'
                  CHECK (status IN ('draf','menunggu_pembayaran','menunggu_verifikasi','dibayar','diterima','disiapkan','siap','selesai','dibatalkan','refund')),
  payment_method  VARCHAR(16) NOT NULL DEFAULT 'cash' CHECK (payment_method IN ('cash','transfer')),
  payment_status  VARCHAR(16) NOT NULL DEFAULT 'unpaid' CHECK (payment_status IN ('unpaid','pending','paid','refunded','failed')),
  confirmed_by    VARCHAR(40),
  subtotal        INT NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
  discount        INT NOT NULL DEFAULT 0 CHECK (discount >= 0),
  tax             INT NOT NULL DEFAULT 0 CHECK (tax >= 0),
  service_fee     INT NOT NULL DEFAULT 0 CHECK (service_fee >= 0),
  delivery_fee    INT NOT NULL DEFAULT 0 CHECK (delivery_fee >= 0),
  total           INT NOT NULL DEFAULT 0 CHECK (total >= 0),
  promo_code      VARCHAR(32),
  shift_id        BIGINT,
  idempotency_key VARCHAR(64) UNIQUE,
  device_id       VARCHAR(64),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  paid_at         TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders (status, created_at);
CREATE INDEX IF NOT EXISTS idx_orders_created ON orders (created_at);

CREATE TABLE IF NOT EXISTS order_items (
  id          BIGSERIAL PRIMARY KEY,
  order_id    BIGINT NOT NULL,
  product_id  BIGINT NOT NULL,
  name        VARCHAR(120) NOT NULL,
  section     VARCHAR(16) NOT NULL CHECK (section IN ('cafe','kelontong')),
  qty         INT NOT NULL,
  unit_price  INT NOT NULL CHECK (unit_price >= 0),
  line_total  INT NOT NULL CHECK (line_total >= 0),
  options_json JSONB,
  note        VARCHAR(160)
);
CREATE INDEX IF NOT EXISTS idx_items_order ON order_items (order_id);

CREATE TABLE IF NOT EXISTS order_status_history (
  id         BIGSERIAL PRIMARY KEY,
  order_id   BIGINT NOT NULL,
  status     VARCHAR(32) NOT NULL,
  actor      VARCHAR(40) NOT NULL DEFAULT 'sistem',
  note       VARCHAR(160),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_history_order ON order_status_history (order_id, created_at);

CREATE TABLE IF NOT EXISTS payments (
  id            BIGSERIAL PRIMARY KEY,
  order_id      BIGINT NOT NULL,
  method        VARCHAR(16) NOT NULL CHECK (method IN ('cash','transfer')),
  amount        INT NOT NULL CHECK (amount >= 0),
  cash_received INT CHECK (cash_received IS NULL OR cash_received >= 0),
  change_due    INT CHECK (change_due IS NULL OR change_due >= 0),
  status        VARCHAR(16) NOT NULL DEFAULT 'pending'
                CHECK (status IN ('unpaid','pending','paid','refunded','failed')),
  reference     VARCHAR(120),
  note          VARCHAR(160),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_payments_order ON payments (order_id);

CREATE TABLE IF NOT EXISTS refund_requests (
  id            BIGSERIAL PRIMARY KEY,
  order_id      BIGINT NOT NULL,
  order_code    VARCHAR(24) NOT NULL,
  reason        VARCHAR(255) NOT NULL,
  requested_by  VARCHAR(40) NOT NULL,
  status        VARCHAR(16) NOT NULL DEFAULT 'menunggu'
                CHECK (status IN ('menunggu','disetujui','ditolak')),
  decided_by    VARCHAR(40),
  decision_note VARCHAR(255),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  decided_at    TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_refunds_status ON refund_requests (status, created_at);
CREATE INDEX IF NOT EXISTS idx_refunds_order ON refund_requests (order_id);

CREATE TABLE IF NOT EXISTS stock_movements (
  id          BIGSERIAL PRIMARY KEY,
  product_id  BIGINT NOT NULL,
  type        VARCHAR(16) NOT NULL CHECK (type IN ('in','out','adjustment','return')),
  qty         INT NOT NULL,
  before_qty  INT NOT NULL,
  after_qty   INT NOT NULL,
  reference   VARCHAR(64),
  note        VARCHAR(160),
  actor       VARCHAR(40),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_movements_product ON stock_movements (product_id, created_at);

CREATE TABLE IF NOT EXISTS shifts (
  id            BIGSERIAL PRIMARY KEY,
  user_id       BIGINT NOT NULL,
  status        VARCHAR(16) NOT NULL DEFAULT 'open' CHECK (status IN ('open','closed')),
  opening_cash  INT NOT NULL DEFAULT 0 CHECK (opening_cash >= 0),
  closing_cash  INT CHECK (closing_cash IS NULL OR closing_cash >= 0),
  expected_cash INT CHECK (expected_cash IS NULL OR expected_cash >= 0),
  difference    INT,
  opened_at     TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  closed_at     TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_shifts_user ON shifts (user_id, status);

CREATE TABLE IF NOT EXISTS promos (
  id           BIGSERIAL PRIMARY KEY,
  code         VARCHAR(32) NOT NULL UNIQUE,
  title        VARCHAR(120) NOT NULL,
  type         VARCHAR(16) NOT NULL DEFAULT 'percent' CHECK (type IN ('percent','amount')),
  value        INT NOT NULL CHECK (value >= 0),
  max_discount INT NOT NULL DEFAULT 0 CHECK (max_discount >= 0),
  min_spend    INT NOT NULL DEFAULT 0 CHECK (min_spend >= 0),
  starts_at    TIMESTAMPTZ,
  ends_at      TIMESTAMPTZ,
  usage_limit  INT NOT NULL DEFAULT 0,
  used_count   INT NOT NULL DEFAULT 0,
  active       SMALLINT NOT NULL DEFAULT 1,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS loyalty_points (
  id             BIGSERIAL PRIMARY KEY,
  customer_phone VARCHAR(24) NOT NULL,
  order_id       BIGINT,
  points         INT NOT NULL DEFAULT 0,
  note           VARCHAR(160),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_loyalty_phone ON loyalty_points (customer_phone);
CREATE INDEX IF NOT EXISTS idx_loyalty_order ON loyalty_points (order_id);

CREATE TABLE IF NOT EXISTS audit_logs (
  id         BIGSERIAL PRIMARY KEY,
  actor      VARCHAR(60) NOT NULL,
  action     VARCHAR(60) NOT NULL,
  entity     VARCHAR(60),
  entity_id  VARCHAR(60),
  meta_json  JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs (created_at);
