-- ============================================================================
-- cafe bdait malik — skema database (MySQL 8 / TiDB Serverless)
-- Aman dijalankan berulang: semua tabel memakai IF NOT EXISTS.
-- Catatan: TiDB Serverless tidak mengaktifkan foreign key, jadi integritas
-- relasi dijaga di lapisan aplikasi (src/lib/*).
-- ============================================================================

CREATE TABLE IF NOT EXISTS settings (
  `key`        VARCHAR(64)  NOT NULL,
  `value`      TEXT         NOT NULL,
  updated_at   TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS users (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name        VARCHAR(80)     NOT NULL,
  username    VARCHAR(40)     NOT NULL,
  role        ENUM('publik','kasir','admin') NOT NULL DEFAULT 'publik',
  phone       VARCHAR(24)     NULL,
  pin_hash    VARCHAR(255)    NOT NULL,
  active      TINYINT(1)      NOT NULL DEFAULT 1,
  created_at  TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_username (username)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS categories (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  slug        VARCHAR(64)  NOT NULL,
  name        VARCHAR(80)  NOT NULL,
  section     ENUM('cafe','kelontong') NOT NULL,
  sort_order  INT          NOT NULL DEFAULT 0,
  active      TINYINT(1)   NOT NULL DEFAULT 1,
  PRIMARY KEY (id),
  UNIQUE KEY uq_categories_slug (slug),
  KEY idx_categories_section (section, sort_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS products (
  id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  category_id   INT UNSIGNED    NOT NULL,
  slug          VARCHAR(96)     NOT NULL,
  name          VARCHAR(120)    NOT NULL,
  section       ENUM('cafe','kelontong') NOT NULL,
  description   TEXT            NULL,
  price         INT UNSIGNED    NOT NULL,
  cost          INT UNSIGNED    NOT NULL DEFAULT 0,
  sku           VARCHAR(40)     NULL,
  barcode       VARCHAR(64)     NULL,
  image         VARCHAR(255)    NULL,
  emoji         VARCHAR(8)      NULL,
  track_stock   TINYINT(1)      NOT NULL DEFAULT 0,
  stock         INT             NOT NULL DEFAULT 0,
  min_stock     INT             NOT NULL DEFAULT 0,
  is_available  TINYINT(1)      NOT NULL DEFAULT 1,
  is_popular    TINYINT(1)      NOT NULL DEFAULT 0,
  archived      TINYINT(1)      NOT NULL DEFAULT 0,
  created_at    TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_products_slug (slug),
  UNIQUE KEY uq_products_sku (sku),
  KEY idx_products_section (section, archived, is_available),
  KEY idx_products_category (category_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS product_options (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  product_id  BIGINT UNSIGNED NOT NULL,
  name        VARCHAR(60)     NOT NULL,
  type        ENUM('variant','addon') NOT NULL DEFAULT 'variant',
  required    TINYINT(1)      NOT NULL DEFAULT 0,
  max_select  INT             NOT NULL DEFAULT 1,
  sort_order  INT             NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  KEY idx_options_product (product_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS product_option_values (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  option_id   BIGINT UNSIGNED NOT NULL,
  label       VARCHAR(60)     NOT NULL,
  price_delta INT             NOT NULL DEFAULT 0,
  is_default  TINYINT(1)      NOT NULL DEFAULT 0,
  sort_order  INT             NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  KEY idx_values_option (option_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS tables (
  id      INT UNSIGNED NOT NULL AUTO_INCREMENT,
  code    VARCHAR(8)   NOT NULL,
  name    VARCHAR(40)  NOT NULL,
  seats   INT          NOT NULL DEFAULT 4,
  active  TINYINT(1)   NOT NULL DEFAULT 1,
  PRIMARY KEY (id),
  UNIQUE KEY uq_tables_code (code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS orders (
  id              BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  code            VARCHAR(24)     NOT NULL,
  source          ENUM('qr','online','pos') NOT NULL DEFAULT 'online',
  type            ENUM('dine-in','takeaway','delivery') NOT NULL DEFAULT 'dine-in',
  table_code      VARCHAR(8)      NULL,
  customer_name   VARCHAR(80)     NOT NULL,
  customer_phone  VARCHAR(24)     NULL,
  address         VARCHAR(255)    NULL,
  note            VARCHAR(255)    NULL,
  status          ENUM('draf','menunggu_pembayaran','menunggu_verifikasi','dibayar','diterima','disiapkan','siap','selesai','dibatalkan','refund')
                  NOT NULL DEFAULT 'menunggu_pembayaran',
  payment_method  ENUM('cash','transfer') NOT NULL DEFAULT 'cash',
  payment_status  ENUM('unpaid','pending','paid','refunded','failed') NOT NULL DEFAULT 'unpaid',
  confirmed_by    VARCHAR(40)     NULL,
  subtotal        INT UNSIGNED    NOT NULL DEFAULT 0,
  discount        INT UNSIGNED    NOT NULL DEFAULT 0,
  tax             INT UNSIGNED    NOT NULL DEFAULT 0,
  service_fee     INT UNSIGNED    NOT NULL DEFAULT 0,
  delivery_fee    INT UNSIGNED    NOT NULL DEFAULT 0,
  total           INT UNSIGNED    NOT NULL DEFAULT 0,
  promo_code      VARCHAR(32)     NULL,
  shift_id        BIGINT UNSIGNED NULL,
  idempotency_key VARCHAR(64)     NULL,
  device_id       VARCHAR(64)     NULL,
  created_at      TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  paid_at         TIMESTAMP       NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_orders_code (code),
  UNIQUE KEY uq_orders_idempotency (idempotency_key),
  KEY idx_orders_status (status, created_at),
  KEY idx_orders_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS order_items (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  order_id    BIGINT UNSIGNED NOT NULL,
  product_id  BIGINT UNSIGNED NOT NULL,
  name        VARCHAR(120)    NOT NULL,
  section     ENUM('cafe','kelontong') NOT NULL,
  qty         INT             NOT NULL,
  unit_price  INT UNSIGNED    NOT NULL,
  line_total  INT UNSIGNED    NOT NULL,
  options_json JSON           NULL,
  note        VARCHAR(160)    NULL,
  PRIMARY KEY (id),
  KEY idx_items_order (order_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS order_status_history (
  id         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  order_id   BIGINT UNSIGNED NOT NULL,
  status     VARCHAR(32)     NOT NULL,
  actor      VARCHAR(40)     NOT NULL DEFAULT 'sistem',
  note       VARCHAR(160)    NULL,
  created_at TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_history_order (order_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS payments (
  id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  order_id      BIGINT UNSIGNED NOT NULL,
  method        ENUM('cash','transfer') NOT NULL,
  amount        INT UNSIGNED    NOT NULL,
  cash_received INT UNSIGNED    NULL,
  change_due    INT UNSIGNED    NULL,
  status        ENUM('unpaid','pending','paid','refunded','failed') NOT NULL DEFAULT 'pending',
  reference     VARCHAR(120)    NULL,
  note          VARCHAR(160)    NULL,
  created_at    TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_payments_order (order_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Permintaan void/refund dari kasir; wajib disetujui admin (PRD aturan 4).
CREATE TABLE IF NOT EXISTS refund_requests (
  id           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  order_id     BIGINT UNSIGNED NOT NULL,
  order_code   VARCHAR(24)     NOT NULL,
  reason       VARCHAR(255)    NOT NULL,
  requested_by VARCHAR(40)     NOT NULL,
  status       ENUM('menunggu','disetujui','ditolak') NOT NULL DEFAULT 'menunggu',
  decided_by   VARCHAR(40)     NULL,
  decision_note VARCHAR(255)   NULL,
  created_at   TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  decided_at   TIMESTAMP       NULL,
  PRIMARY KEY (id),
  KEY idx_refunds_status (status, created_at),
  KEY idx_refunds_order (order_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS stock_movements (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  product_id  BIGINT UNSIGNED NOT NULL,
  type        ENUM('in','out','adjustment','return') NOT NULL,
  qty         INT             NOT NULL,
  before_qty  INT             NOT NULL,
  after_qty   INT             NOT NULL,
  reference   VARCHAR(64)     NULL,
  note        VARCHAR(160)    NULL,
  actor       VARCHAR(40)     NULL,
  created_at  TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_movements_product (product_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS shifts (
  id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id       BIGINT UNSIGNED NOT NULL,
  status        ENUM('open','closed') NOT NULL DEFAULT 'open',
  opening_cash  INT UNSIGNED    NOT NULL DEFAULT 0,
  closing_cash  INT UNSIGNED    NULL,
  expected_cash INT UNSIGNED    NULL,
  difference    INT             NULL,
  opened_at     TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  closed_at     TIMESTAMP       NULL,
  PRIMARY KEY (id),
  KEY idx_shifts_user (user_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS promos (
  id           INT UNSIGNED NOT NULL AUTO_INCREMENT,
  code         VARCHAR(32)  NOT NULL,
  title        VARCHAR(120) NOT NULL,
  type         ENUM('percent','amount') NOT NULL DEFAULT 'percent',
  value        INT UNSIGNED NOT NULL,
  max_discount INT UNSIGNED NOT NULL DEFAULT 0,
  min_spend    INT UNSIGNED NOT NULL DEFAULT 0,
  starts_at    TIMESTAMP    NULL,
  ends_at      TIMESTAMP    NULL,
  usage_limit  INT          NOT NULL DEFAULT 0,
  used_count   INT          NOT NULL DEFAULT 0,
  active       TINYINT(1)   NOT NULL DEFAULT 1,
  PRIMARY KEY (id),
  UNIQUE KEY uq_promos_code (code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS loyalty_points (
  id             BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  customer_phone VARCHAR(24)     NOT NULL,
  order_id       BIGINT UNSIGNED NULL,
  points         INT             NOT NULL DEFAULT 0,
  note           VARCHAR(160)    NULL,
  created_at     TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_loyalty_phone (customer_phone),
  KEY idx_loyalty_order (order_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS audit_logs (
  id         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  actor      VARCHAR(60)     NOT NULL,
  action     VARCHAR(60)     NOT NULL,
  entity     VARCHAR(60)     NULL,
  entity_id  VARCHAR(60)     NULL,
  meta_json  JSON            NULL,
  created_at TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_audit_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
