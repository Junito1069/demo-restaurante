// Esquema PostgreSQL equivalente a las tablas originales de restaurant.sqlite.
// Las columnas usan snake_case; el backend las expone con los mismos nombres
// camelCase que la API original (categoryId, prepMinutes, etc.).
// La columna `seq` conserva el orden de inserción que SQLite daba por su rowid.
import { bigint, boolean, foreignKey, index, integer, jsonb, pgTable, primaryKey, text, timestamp } from 'drizzle-orm/pg-core'

export const meta = pgTable('meta', {
  key: text().primaryKey(),
  value: jsonb().notNull(),
})

export const categories = pgTable('categories', {
  id: text().primaryKey(),
  name: text().notNull(),
  sortOrder: integer('sort_order').notNull(),
  seq: bigint({ mode: 'number' }).generatedByDefaultAsIdentity().notNull(),
})

export const products = pgTable('products', {
  id: text().primaryKey(),
  name: text().notNull(),
  description: text().notNull(),
  price: integer().notNull(),
  categoryId: text('category_id').notNull(),
  image: text().notNull(),
  available: boolean().notNull(),
  prepMinutes: integer('prep_minutes').notNull(),
  area: text().notNull(),
  seq: bigint({ mode: 'number' }).generatedByDefaultAsIdentity().notNull(),
}, (t) => [index('products_category_id_idx').on(t.categoryId)])

export const tables = pgTable('tables', {
  id: text().primaryKey(),
  name: text().notNull(),
  status: text().notNull(),
  nfcTag: text('nfc_tag').notNull(),
  seq: bigint({ mode: 'number' }).generatedByDefaultAsIdentity().notNull(),
})

export const orders = pgTable('orders', {
  id: text().primaryKey(),
  tableId: text('table_id').notNull(),
  status: text().notNull(),
  kitchenStatus: text('kitchen_status').notNull(),
  barStatus: text('bar_status').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true, precision: 3 }).notNull(),
  estimatedMinutes: integer('estimated_minutes'),
  total: integer().notNull(),
  note: text().notNull(),
}, (t) => [index('orders_table_id_idx').on(t.tableId), index('orders_created_at_idx').on(t.createdAt)])

export const orderItems = pgTable('order_items', {
  orderId: text('order_id').notNull(),
  lineNo: integer('line_no').notNull(),
  productId: text('product_id').notNull(),
  name: text().notNull(),
  price: integer().notNull(),
  quantity: integer().notNull(),
  note: text(),
}, (t) => [
  primaryKey({ columns: [t.orderId, t.lineNo] }),
  foreignKey({ columns: [t.orderId], foreignColumns: [orders.id] }).onDelete('cascade'),
])

export const bills = pgTable('bills', {
  id: text().primaryKey(),
  tableId: text('table_id').notNull(),
  orderIds: jsonb('order_ids').$type<string[]>().notNull(),
  total: integer().notNull(),
  method: text().notNull(),
  status: text().notNull(),
  createdAt: timestamp('created_at', { withTimezone: true, precision: 3 }).notNull(),
  receipt: text(),
}, (t) => [index('bills_table_id_idx').on(t.tableId)])
