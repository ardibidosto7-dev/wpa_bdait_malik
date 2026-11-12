import { readFileSync } from "node:fs";
import path from "node:path";
import { randomBytes, scryptSync } from "node:crypto";
import { Client } from "pg";
import { databaseConfig, loadEnv } from "./env.mjs";

loadEnv();

const seed = JSON.parse(readFileSync(path.join(process.cwd(), "db", "seed.json"), "utf8"));

function hashPin(pin) {
  const salt = randomBytes(16);
  const derived = scryptSync(pin, salt, 32);
  return `scrypt$${salt.toString("hex")}$${derived.toString("hex")}`;
}

function bind(sql) {
  let index = 0;
  return sql.replace(/\?/g, () => `$${++index}`);
}

async function main() {
  const connection = new Client(databaseConfig());
  await connection.connect();

  const run = (sql, params = []) => connection.query(bind(sql), params);

  try {
    for (const [key, value] of Object.entries(seed.settings)) {
      await run(
        `INSERT INTO settings ("key", "value") VALUES (?, ?)
         ON CONFLICT ("key") DO UPDATE SET "value" = EXCLUDED."value"`,
        [key, String(value)],
      );
    }
    console.log(`✓ ${Object.keys(seed.settings).length} pengaturan toko`);

    for (const user of seed.users) {
      await run(
        `INSERT INTO users (name, username, role, phone, pin_hash, active)
         VALUES (?, ?, ?, ?, ?, 1)
         ON CONFLICT (username) DO UPDATE SET name = EXCLUDED.name, role = EXCLUDED.role,
           phone = EXCLUDED.phone, pin_hash = EXCLUDED.pin_hash, active = 1`,
        [user.name, user.username, user.role, user.phone ?? null, hashPin(user.pin)],
      );
    }
    console.log(`✓ ${seed.users.length} akun staf (PIN di-reset ke nilai seed)`);

    for (const table of seed.tables) {
      await run(
        `INSERT INTO tables (code, name, active) VALUES (?, ?, 1)
         ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, active = 1`,
        [table.code, table.name],
      );
    }
    console.log(`✓ ${seed.tables.length} meja`);

    const categoryIds = new Map();
    for (const category of seed.categories) {
      await run(
        `INSERT INTO categories (slug, name, section, sort_order, active) VALUES (?, ?, ?, ?, 1)
         ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, section = EXCLUDED.section,
           sort_order = EXCLUDED.sort_order, active = 1`,
        [category.slug, category.name, category.section, category.sort],
      );
      const { rows } = await run("SELECT id FROM categories WHERE slug = ? LIMIT 1", [
        category.slug,
      ]);
      categoryIds.set(category.slug, rows[0].id);
    }
    console.log(`✓ ${seed.categories.length} kategori`);

    for (const product of seed.products) {
      const categoryId = categoryIds.get(product.category);
      if (!categoryId) throw new Error(`Kategori ${product.category} tidak ditemukan`);

      await run(
        `INSERT INTO products
          (category_id, slug, name, section, description, price, cost, sku, image, emoji,
           track_stock, stock, min_stock, is_available, is_popular, archived)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, 0)
         ON CONFLICT (slug) DO UPDATE SET category_id = EXCLUDED.category_id,
           name = EXCLUDED.name, section = EXCLUDED.section, description = EXCLUDED.description,
           price = EXCLUDED.price, cost = EXCLUDED.cost, sku = EXCLUDED.sku,
           image = EXCLUDED.image, emoji = EXCLUDED.emoji,
           is_popular = EXCLUDED.is_popular, archived = 0, updated_at = CURRENT_TIMESTAMP`,
        [
          categoryId,
          product.slug,
          product.name,
          product.section,
          product.description ?? null,
          product.price,
          product.cost ?? 0,
          product.sku ?? null,
          product.image ?? null,
          product.emoji ?? null,
          product.track_stock ?? 0,
          product.stock ?? 0,
          product.min_stock ?? 0,
          product.popular ?? 0,
        ],
      );

      const { rows: productRows } = await run("SELECT id FROM products WHERE slug = ? LIMIT 1", [
        product.slug,
      ]);
      const productId = productRows[0].id;

      const { rows: options } = await run(
        "SELECT id FROM product_options WHERE product_id = ?",
        [productId],
      );
      for (const option of options) {
        await run("DELETE FROM product_option_values WHERE option_id = ?", [option.id]);
      }
      await run("DELETE FROM product_options WHERE product_id = ?", [productId]);

      let optionOrder = 0;
      for (const option of product.options ?? []) {
        const { rows: optionRows } = await run(
          `INSERT INTO product_options (product_id, name, type, required, max_select, sort_order)
           VALUES (?, ?, ?, ?, ?, ?) RETURNING id`,
          [
            productId,
            option.name,
            option.type,
            option.required ?? 0,
            option.max_select ?? (option.type === "addon" ? 2 : 1),
            optionOrder++,
          ],
        );

        let valueOrder = 0;
        for (const value of option.values ?? []) {
          await run(
            `INSERT INTO product_option_values (option_id, label, price_delta, is_default, sort_order)
             VALUES (?, ?, ?, ?, ?)`,
            [
              optionRows[0].id,
              value.label,
              value.delta ?? 0,
              value.default ?? 0,
              valueOrder++,
            ],
          );
        }
      }
    }
    console.log(`✓ ${seed.products.length} produk + varian`);

    for (const promo of seed.promos ?? []) {
      await run(
        `INSERT INTO promos (code, title, type, value, max_discount, min_spend, active)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (code) DO UPDATE SET title = EXCLUDED.title, type = EXCLUDED.type,
           value = EXCLUDED.value, max_discount = EXCLUDED.max_discount,
           min_spend = EXCLUDED.min_spend, active = EXCLUDED.active`,
        [
          promo.code,
          promo.title,
          promo.type,
          promo.value,
          promo.max_discount ?? 0,
          promo.min_spend ?? 0,
          promo.active ?? 1,
        ],
      );
    }
    console.log(`✓ ${(seed.promos ?? []).length} promo`);

    console.log("\nSelesai. Akun staf:");
    for (const user of seed.users) {
      console.log(`  • ${user.username} / PIN ${user.pin} (${user.role})`);
    }
  } finally {
    await connection.end();
  }
}

main().catch((error) => {
  console.error("✖ Seeding gagal:", error.message);
  process.exit(1);
});
