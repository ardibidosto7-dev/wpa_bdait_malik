import { readFileSync } from "node:fs";
import path from "node:path";
import { randomBytes, scryptSync } from "node:crypto";
import mysql from "mysql2/promise";
import { loadEnv, poolConfig } from "./env.mjs";

loadEnv();

const seed = JSON.parse(readFileSync(path.join(process.cwd(), "db", "seed.json"), "utf8"));

function hashPin(pin) {
  const salt = randomBytes(16);
  const derived = scryptSync(pin, salt, 32);
  return `scrypt$${salt.toString("hex")}$${derived.toString("hex")}`;
}

async function main() {
  const connection = await mysql.createConnection(poolConfig());

  try {
    for (const [key, value] of Object.entries(seed.settings)) {
      await connection.query(
        "INSERT INTO settings (`key`, `value`) VALUES (?, ?) ON DUPLICATE KEY UPDATE `value` = VALUES(`value`)",
        [key, String(value)],
      );
    }
    console.log(`✓ ${Object.keys(seed.settings).length} pengaturan toko`);

    for (const user of seed.users) {
      await connection.query(
        `INSERT INTO users (name, username, role, phone, pin_hash, active)
         VALUES (?, ?, ?, ?, ?, 1)
         ON DUPLICATE KEY UPDATE name = VALUES(name), role = VALUES(role), phone = VALUES(phone),
           pin_hash = VALUES(pin_hash), active = 1`,
        [user.name, user.username, user.role, user.phone ?? null, hashPin(user.pin)],
      );
    }
    console.log(`✓ ${seed.users.length} akun staf (PIN di-reset ke nilai seed)`);

    for (const table of seed.tables) {
      await connection.query(
        `INSERT INTO tables (code, name, active) VALUES (?, ?, 1)
         ON DUPLICATE KEY UPDATE name = VALUES(name), active = 1`,
        [table.code, table.name],
      );
    }
    console.log(`✓ ${seed.tables.length} meja`);

    const categoryIds = new Map();
    for (const category of seed.categories) {
      await connection.query(
        `INSERT INTO categories (slug, name, section, sort_order, active) VALUES (?, ?, ?, ?, 1)
         ON DUPLICATE KEY UPDATE name = VALUES(name), section = VALUES(section),
           sort_order = VALUES(sort_order), active = 1`,
        [category.slug, category.name, category.section, category.sort],
      );
      const [rows] = await connection.query("SELECT id FROM categories WHERE slug = ? LIMIT 1", [
        category.slug,
      ]);
      categoryIds.set(category.slug, rows[0].id);
    }
    console.log(`✓ ${seed.categories.length} kategori`);

    for (const product of seed.products) {
      const categoryId = categoryIds.get(product.category);
      if (!categoryId) throw new Error(`Kategori ${product.category} tidak ditemukan`);

      await connection.query(
        `INSERT INTO products
          (category_id, slug, name, section, description, price, cost, sku, image, emoji,
           track_stock, stock, min_stock, is_available, is_popular, archived)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, 0)
         ON DUPLICATE KEY UPDATE category_id = VALUES(category_id), name = VALUES(name),
           section = VALUES(section), description = VALUES(description), price = VALUES(price),
           cost = VALUES(cost), sku = VALUES(sku), image = VALUES(image), emoji = VALUES(emoji),
           is_popular = VALUES(is_popular), archived = 0`,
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

      const [productRows] = await connection.query("SELECT id FROM products WHERE slug = ? LIMIT 1", [
        product.slug,
      ]);
      const productId = productRows[0].id;

      const [options] = await connection.query(
        "SELECT id FROM product_options WHERE product_id = ?",
        [productId],
      );
      for (const option of options) {
        await connection.query("DELETE FROM product_option_values WHERE option_id = ?", [option.id]);
      }
      await connection.query("DELETE FROM product_options WHERE product_id = ?", [productId]);

      let optionOrder = 0;
      for (const option of product.options ?? []) {
        const [optionResult] = await connection.query(
          `INSERT INTO product_options (product_id, name, type, required, max_select, sort_order)
           VALUES (?, ?, ?, ?, ?, ?)`,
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
          await connection.query(
            `INSERT INTO product_option_values (option_id, label, price_delta, is_default, sort_order)
             VALUES (?, ?, ?, ?, ?)`,
            [optionResult.insertId, value.label, value.delta ?? 0, value.default ?? 0, valueOrder++],
          );
        }
      }
    }
    console.log(`✓ ${seed.products.length} produk + varian`);

    for (const promo of seed.promos ?? []) {
      await connection.query(
        `INSERT INTO promos (code, title, type, value, max_discount, min_spend, active)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE title = VALUES(title), type = VALUES(type), value = VALUES(value),
           max_discount = VALUES(max_discount), min_spend = VALUES(min_spend), active = VALUES(active)`,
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
