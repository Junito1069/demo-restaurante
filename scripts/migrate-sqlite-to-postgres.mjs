#!/usr/bin/env node
// Migración segura de restaurant.sqlite a PostgreSQL.
//
// Uso:
//   node scripts/migrate-sqlite-to-postgres.mjs --emit-migration <archivo.sql>
//       Genera un archivo SQL idempotente con los datos actuales de SQLite. Se usa
//       como migración de Netlify Database, que la aplica automáticamente al desplegar.
//   DATABASE_URL=postgres://... node scripts/migrate-sqlite-to-postgres.mjs --apply
//       Importa directamente en cualquier PostgreSQL (Neon, local...) dentro de una
//       transacción y verifica los recuentos antes y después.
//   node scripts/migrate-sqlite-to-postgres.mjs --verify
//       Solo compara (con DATABASE_URL) sin escribir nada.
//
// Opciones:  --sqlite <ruta>  (por defecto ./restaurant.sqlite)
//
// Garantías:
//  - La base SQLite se abre en modo SOLO LECTURA y nunca se modifica.
//  - Antes de leerla se crea una copia en backups/restaurant-<fecha>.sqlite.
//  - Se conservan todos los identificadores originales (texto: p-burger, ORD-105, ...).
//  - Cada fila se inserta con ON CONFLICT DO NOTHING: repetir la migración no duplica
//    registros ni sobrescribe cambios hechos después en PostgreSQL.
//  - nextOrderNumber se fusiona con GREATEST() para no reutilizar números de pedido.
//  - Todo ocurre en una única transacción; si la verificación falla, no se escribe nada.
import { copyFile, mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { DatabaseSync } from 'node:sqlite'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)
const arg = (name) => { const i = args.indexOf(name); return i === -1 ? undefined : args[i + 1] }
const sqlitePath = path.resolve(arg('--sqlite') ?? path.join(root, 'restaurant.sqlite'))
const mode = args.includes('--emit-migration') ? 'emit' : args.includes('--apply') ? 'apply' : args.includes('--verify') ? 'verify' : null

if (!mode) {
  console.error('Indica --emit-migration <archivo>, --apply o --verify.')
  process.exit(1)
}

// ---------------------------------------------------------------------------
// 1. Copia de seguridad + lectura en solo lectura
// ---------------------------------------------------------------------------
async function backupSqlite() {
  const dir = path.join(root, 'backups')
  await mkdir(dir, { recursive: true })
  const target = path.join(dir, `restaurant-${new Date().toISOString().replace(/[:.]/g, '-')}.sqlite`)
  await copyFile(sqlitePath, target)
  return target
}

function readSqlite() {
  const db = new DatabaseSync(sqlitePath, { readOnly: true })
  try {
    const all = (sql) => db.prepare(sql).all().map((row) => ({ ...row }))
    const existing = new Set(all("SELECT name FROM sqlite_master WHERE type='table'").map((t) => t.name))
    const known = ['meta', 'categories', 'products', 'tables', 'orders', 'order_items', 'bills']
    const unknown = [...existing].filter((t) => !known.includes(t) && !t.startsWith('sqlite_'))
    if (unknown.length) throw new Error(`Tablas no contempladas en la migración: ${unknown.join(', ')}. Revísalas antes de continuar.`)

    const meta = all('SELECT key, value FROM meta ORDER BY rowid').map((r) => ({ key: r.key, value: JSON.parse(r.value) }))
    const categories = all('SELECT id, name, sortOrder FROM categories ORDER BY rowid')
    const products = all('SELECT id, name, description, price, categoryId, image, available, prepMinutes, area FROM products ORDER BY rowid')
      .map((p) => ({ ...p, available: Boolean(p.available) }))
    const tables = all('SELECT id, name, status, nfcTag FROM tables ORDER BY rowid')
    const orders = all('SELECT id, tableId, status, kitchenStatus, barStatus, createdAt, estimatedMinutes, total, note FROM orders ORDER BY rowid')
      .map((o) => ({ ...o, createdAt: toIso(o.createdAt, `pedido ${o.id}`) }))
    const lineCounters = new Map()
    const orderItems = all('SELECT orderId, productId, name, price, quantity, note FROM order_items ORDER BY rowid').map((item) => {
      const lineNo = lineCounters.get(item.orderId) ?? 0
      lineCounters.set(item.orderId, lineNo + 1)
      return { ...item, lineNo }
    })
    const bills = all('SELECT id, tableId, orderIds, total, method, status, createdAt, receipt FROM bills ORDER BY rowid')
      .map((b) => ({ ...b, orderIds: JSON.parse(b.orderIds), createdAt: toIso(b.createdAt, `cuenta ${b.id}`) }))

    for (const [label, rows, fields] of [['products', products, ['price', 'prepMinutes']], ['orders', orders, ['total']], ['order_items', orderItems, ['price', 'quantity']], ['bills', bills, ['total']], ['categories', categories, ['sortOrder']]]) {
      for (const row of rows) for (const f of fields) if (!Number.isInteger(row[f])) throw new Error(`${label}: el campo ${f} no es entero (${row[f]}) en ${row.id ?? row.orderId}.`)
    }
    const orderIds = new Set(orders.map((o) => o.id))
    const orphan = orderItems.filter((i) => !orderIds.has(i.orderId))
    if (orphan.length) throw new Error(`Hay ${orphan.length} líneas de pedido sin pedido asociado.`)

    return { meta, categories, products, tables, orders, orderItems, bills }
  } finally {
    db.close()
  }
}

function toIso(value, label) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) throw new Error(`Fecha no válida en ${label}: ${value}`)
  return date.toISOString()
}

function counts(data) {
  return Object.fromEntries(Object.entries(data).map(([k, rows]) => [k, rows.length]))
}

// ---------------------------------------------------------------------------
// 2. Sentencias SQL (las mismas para --apply y --emit-migration)
// ---------------------------------------------------------------------------
// Cada sentencia: [sql con $1..$n, valores]
function statements(data) {
  const out = []
  for (const m of data.meta) {
    if (m.key === 'nextOrderNumber') {
      out.push([`INSERT INTO meta (key, value) VALUES ($1, $2::jsonb) ON CONFLICT (key) DO UPDATE SET value = to_jsonb(GREATEST((meta.value)::text::bigint, (EXCLUDED.value)::text::bigint))`, [m.key, JSON.stringify(m.value)]])
    } else {
      out.push(['INSERT INTO meta (key, value) VALUES ($1, $2::jsonb) ON CONFLICT (key) DO NOTHING', [m.key, JSON.stringify(m.value)]])
    }
  }
  for (const c of data.categories) out.push(['INSERT INTO categories (id, name, sort_order) VALUES ($1, $2, $3) ON CONFLICT (id) DO NOTHING', [c.id, c.name, c.sortOrder]])
  for (const p of data.products) out.push(['INSERT INTO products (id, name, description, price, category_id, image, available, prep_minutes, area) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) ON CONFLICT (id) DO NOTHING', [p.id, p.name, p.description, p.price, p.categoryId, p.image, p.available, p.prepMinutes, p.area]])
  for (const t of data.tables) out.push(['INSERT INTO tables (id, name, status, nfc_tag) VALUES ($1, $2, $3, $4) ON CONFLICT (id) DO NOTHING', [t.id, t.name, t.status, t.nfcTag]])
  for (const o of data.orders) out.push(['INSERT INTO orders (id, table_id, status, kitchen_status, bar_status, created_at, estimated_minutes, total, note) VALUES ($1, $2, $3, $4, $5, $6::timestamptz, $7, $8, $9) ON CONFLICT (id) DO NOTHING', [o.id, o.tableId, o.status, o.kitchenStatus, o.barStatus, o.createdAt, o.estimatedMinutes, o.total, o.note]])
  for (const i of data.orderItems) out.push(['INSERT INTO order_items (order_id, line_no, product_id, name, price, quantity, note) VALUES ($1, $2, $3, $4, $5, $6, $7) ON CONFLICT (order_id, line_no) DO NOTHING', [i.orderId, i.lineNo, i.productId, i.name, i.price, i.quantity, i.note]])
  for (const b of data.bills) out.push(['INSERT INTO bills (id, table_id, order_ids, total, method, status, created_at, receipt) VALUES ($1, $2, $3::jsonb, $4, $5, $6, $7::timestamptz, $8) ON CONFLICT (id) DO NOTHING', [b.id, b.tableId, JSON.stringify(b.orderIds), b.total, b.method, b.status, b.createdAt, b.receipt]])
  return out
}

// Comprueba que cada identificador de SQLite exista en PostgreSQL.
function verificationQueries(data) {
  return [
    ['meta', 'SELECT count(*)::int AS n FROM meta WHERE key = ANY($1::text[])', [data.meta.map((r) => r.key)]],
    ['categories', 'SELECT count(*)::int AS n FROM categories WHERE id = ANY($1::text[])', [data.categories.map((r) => r.id)]],
    ['products', 'SELECT count(*)::int AS n FROM products WHERE id = ANY($1::text[])', [data.products.map((r) => r.id)]],
    ['tables', 'SELECT count(*)::int AS n FROM tables WHERE id = ANY($1::text[])', [data.tables.map((r) => r.id)]],
    ['orders', 'SELECT count(*)::int AS n FROM orders WHERE id = ANY($1::text[])', [data.orders.map((r) => r.id)]],
    ['orderItems', 'SELECT count(*)::int AS n FROM order_items WHERE (order_id || chr(31) || line_no::text) = ANY($1::text[])', [data.orderItems.map((r) => `${r.orderId}\u001f${r.lineNo}`)]],
    ['bills', 'SELECT count(*)::int AS n FROM bills WHERE id = ANY($1::text[])', [data.bills.map((r) => r.id)]],
  ]
}

// ---------------------------------------------------------------------------
// 3a. Generar migración SQL para Netlify Database
// ---------------------------------------------------------------------------
function literal(value) {
  if (value === null || value === undefined) return 'NULL'
  if (typeof value === 'boolean') return value ? 'TRUE' : 'FALSE'
  if (typeof value === 'number') { if (!Number.isFinite(value)) throw new Error(`Número no válido: ${value}`); return String(value) }
  if (Array.isArray(value)) return `ARRAY[${value.map(literal).join(', ')}]::text[]`
  const text = String(value)
  if (text.includes('\u0000')) throw new Error('Texto con carácter nulo; PostgreSQL no lo admite.')
  return `'${text.replaceAll("'", "''")}'`
}
function inline(sql, values) {
  return sql.replace(/\$(\d+)/g, (_, n) => literal(values[Number(n) - 1]))
}

function buildMigrationSql(data) {
  const body = statements(data).map(([sql, values]) => `  ${inline(sql, values)};`).join('\n')
  const checks = verificationQueries(data).map(([label, sql, values]) => {
    const expected = values[0].length
    const query = inline(sql.replace('count(*)::int AS n', 'count(*)::int'), values)
    return `  SELECT (${query}) INTO found;\n  IF found <> ${expected} THEN RAISE EXCEPTION 'Verificación fallida en ${label}: esperados ${expected}, encontrados %', found; END IF;`
  }).join('\n')
  let tag = 'import_sqlite'
  while (body.includes(`$${tag}$`)) tag += '_x'
  return `-- Importación de los datos existentes de restaurant.sqlite (generada por
-- scripts/migrate-sqlite-to-postgres.mjs el ${new Date().toISOString()}).
-- Recuentos de origen: ${JSON.stringify(counts(data))}
-- Es idempotente (ON CONFLICT DO NOTHING) y se ejecuta como un único bloque atómico:
-- si cualquier inserción o verificación falla, no se guarda nada.
DO $${tag}$
DECLARE found integer;
BEGIN
${body}
${checks}
END
$${tag}$;
`
}

// ---------------------------------------------------------------------------
// 3b. Importar directamente con DATABASE_URL
// ---------------------------------------------------------------------------
async function connect() {
  if (!process.env.DATABASE_URL) throw new Error('Define DATABASE_URL con la cadena de conexión de PostgreSQL.')
  const { default: pg } = await import('pg')
  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 1 })
  return pool
}

async function tableCounts(client) {
  const result = {}
  for (const t of ['meta', 'categories', 'products', 'tables', 'orders', 'order_items', 'bills']) {
    result[t] = (await client.query(`SELECT count(*)::int AS n FROM ${t}`)).rows[0].n
  }
  return result
}

async function verify(client, data) {
  const problems = []
  for (const [label, sql, values] of verificationQueries(data)) {
    const found = (await client.query(sql, values)).rows[0].n
    const expected = values[0].length
    if (found !== expected) problems.push(`${label}: esperados ${expected}, encontrados ${found}`)
  }
  return problems
}

async function main() {
  const backup = await backupSqlite()
  console.log(`Copia de seguridad creada: ${path.relative(root, backup)}`)
  const data = readSqlite()
  console.log('Registros en SQLite:', counts(data))

  if (mode === 'emit') {
    const out = arg('--emit-migration')
    if (!out) throw new Error('Indica la ruta del archivo SQL de salida.')
    await writeFile(path.resolve(out), buildMigrationSql(data))
    console.log(`Migración de datos escrita en ${out}`)
    return
  }

  const pool = await connect()
  const client = await pool.connect()
  try {
    console.log('Registros en PostgreSQL (antes):', await tableCounts(client))
    if (mode === 'apply') {
      await client.query('BEGIN')
      try {
        for (const [sql, values] of statements(data)) await client.query(sql, values)
        const problems = await verify(client, data)
        if (problems.length) throw new Error(`Verificación fallida, se revierte la transacción:\n  ${problems.join('\n  ')}`)
        await client.query('COMMIT')
      } catch (error) {
        await client.query('ROLLBACK')
        throw error
      }
      console.log('Importación confirmada.')
    }
    console.log('Registros en PostgreSQL (después):', await tableCounts(client))
    const problems = await verify(client, data)
    if (problems.length) { console.error('Faltan registros de SQLite en PostgreSQL:\n  ' + problems.join('\n  ')); process.exitCode = 1 }
    else console.log('Verificación correcta: todos los registros de SQLite están en PostgreSQL.')
  } finally {
    client.release()
    await pool.end()
  }
}

main().catch((error) => { console.error(`Error: ${error.message}`); process.exit(1) })
