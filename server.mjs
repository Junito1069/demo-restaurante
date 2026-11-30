import http from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { DatabaseSync } from 'node:sqlite'

const root = path.dirname(fileURLToPath(import.meta.url))
const dbPath = process.env.RESTAURANT_DB ?? path.join(root, 'restaurant.sqlite')
const db = new DatabaseSync(dbPath)
db.exec('PRAGMA foreign_keys = ON')
db.exec(`
  CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS products (id TEXT PRIMARY KEY, name TEXT NOT NULL, description TEXT NOT NULL, price INTEGER NOT NULL, categoryId TEXT NOT NULL, image TEXT NOT NULL, available INTEGER NOT NULL, prepMinutes INTEGER NOT NULL, area TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS categories (id TEXT PRIMARY KEY, name TEXT NOT NULL, sortOrder INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS tables (id TEXT PRIMARY KEY, name TEXT NOT NULL, status TEXT NOT NULL, nfcTag TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS orders (id TEXT PRIMARY KEY, tableId TEXT NOT NULL, status TEXT NOT NULL, kitchenStatus TEXT NOT NULL, barStatus TEXT NOT NULL, createdAt TEXT NOT NULL, estimatedMinutes INTEGER, total INTEGER NOT NULL, note TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS order_items (orderId TEXT NOT NULL, productId TEXT NOT NULL, name TEXT NOT NULL, price INTEGER NOT NULL, quantity INTEGER NOT NULL, note TEXT, FOREIGN KEY(orderId) REFERENCES orders(id) ON DELETE CASCADE);
  CREATE TABLE IF NOT EXISTS bills (id TEXT PRIMARY KEY, tableId TEXT NOT NULL, orderIds TEXT NOT NULL, total INTEGER NOT NULL, method TEXT NOT NULL, status TEXT NOT NULL, createdAt TEXT NOT NULL, receipt TEXT);
`)

const seed = {
  restaurant: { name: 'JBMWeb Restaurant', logo: '', address: 'Av. Winston Churchill 45, Santo Domingo', phone: '+1 (809) 555-0148', bank: 'Banco Popular Dominicano', accountName: 'JBMWeb Restaurant SRL', accountNumber: 'Cuenta corriente · 123-456789-0', paymentMethods: ['cash', 'transfer', 'card'] },
  categories: [
    { id: 'cat-burgers', name: 'Hamburguesas', sortOrder: 1 }, { id: 'cat-pizza', name: 'Pizzas', sortOrder: 2 },
    { id: 'cat-mains', name: 'Platos fuertes', sortOrder: 3 }, { id: 'cat-sides', name: 'Acompañantes', sortOrder: 4 },
    { id: 'cat-drinks', name: 'Bebidas', sortOrder: 5 },
  ],
  products: [
    { id: 'p-burger', name: 'Hamburguesa clásica', description: 'Carne a la parrilla, queso cheddar, lechuga y nuestra salsa de la casa.', price: 495, categoryId: 'cat-burgers', image: '/images/classic-burger.jpg', available: true, prepMinutes: 15, area: 'kitchen' },
    { id: 'p-double', name: 'Hamburguesa doble', description: 'Doble carne, doble cheddar, cebolla caramelizada y pan brioche.', price: 695, categoryId: 'cat-burgers', image: '/images/double-burger.jpg', available: true, prepMinutes: 18, area: 'kitchen' },
    { id: 'p-pizza', name: 'Pizza de pepperoni', description: 'Masa artesanal, mozzarella fresca y pepperoni importado.', price: 795, categoryId: 'cat-pizza', image: '/images/pepperoni-pizza.jpg', available: true, prepMinutes: 22, area: 'kitchen' },
    { id: 'p-chicken', name: 'Pollo a la plancha', description: 'Pechuga marinada, vegetales frescos y puré de la casa.', price: 650, categoryId: 'cat-mains', image: '/images/grilled-chicken.jpg', available: true, prepMinutes: 20, area: 'kitchen' },
    { id: 'p-fries', name: 'Papas fritas', description: 'Crujientes por fuera, suaves por dentro. Con sal de mar.', price: 195, categoryId: 'cat-sides', image: '/images/fries.jpg', available: true, prepMinutes: 8, area: 'kitchen' },
    { id: 'p-soda', name: 'Refresco', description: 'Pregunta por nuestra selección de bebidas frías.', price: 95, categoryId: 'cat-drinks', image: '/images/soda.jpg', available: true, prepMinutes: 2, area: 'bar' },
    { id: 'p-juice', name: 'Jugo natural', description: 'Hecho al momento con frutas frescas de temporada.', price: 165, categoryId: 'cat-drinks', image: '/images/juice.jpg', available: true, prepMinutes: 5, area: 'bar' },
    { id: 'p-salad', name: 'Ensalada de temporada', description: 'Hojas frescas, aguacate, tomate cherry y vinagreta cítrica.', price: 385, categoryId: 'cat-sides', image: '/images/seasonal-salad.jpg', available: true, prepMinutes: 10, area: 'kitchen' },
  ],
  tables: [
    { id: 'mesa-01', name: 'Mesa 01', status: 'occupied', nfcTag: 'JW-M01-2024' }, { id: 'mesa-02', name: 'Mesa 02', status: 'occupied', nfcTag: 'JW-M02-2024' },
    { id: 'mesa-03', name: 'Mesa 03', status: 'available', nfcTag: 'JW-M03-2024' }, { id: 'mesa-04', name: 'Mesa 04', status: 'available', nfcTag: 'JW-M04-2024' },
    { id: 'mesa-05', name: 'Mesa 05', status: 'occupied', nfcTag: 'JW-M05-2024' }, { id: 'mesa-06', name: 'Mesa 06', status: 'available', nfcTag: 'JW-M06-2024' },
  ],
  nextOrderNumber: 105,
}

function getMeta(key, fallback) {
  const row = db.prepare('SELECT value FROM meta WHERE key = ?').get(key)
  return row ? JSON.parse(row.value) : fallback
}
function setMeta(key, value) { db.prepare('INSERT INTO meta(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(key, JSON.stringify(value)) }

if (db.prepare('SELECT COUNT(*) AS count FROM categories').get().count === 0) {
  db.exec('BEGIN')
  try {
    setMeta('restaurant', seed.restaurant)
    setMeta('nextOrderNumber', seed.nextOrderNumber)
    seed.categories.forEach((x) => db.prepare('INSERT INTO categories(id,name,sortOrder) VALUES(?,?,?)').run(x.id, x.name, x.sortOrder))
    seed.products.forEach((x) => db.prepare('INSERT INTO products(id,name,description,price,categoryId,image,available,prepMinutes,area) VALUES(?,?,?,?,?,?,?,?,?)').run(x.id, x.name, x.description, x.price, x.categoryId, x.image, x.available ? 1 : 0, x.prepMinutes, x.area))
    seed.tables.forEach((x) => db.prepare('INSERT INTO tables(id,name,status,nfcTag) VALUES(?,?,?,?)').run(x.id, x.name, x.status, x.nfcTag))
    db.exec('COMMIT')
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}

function getState() {
  const products = db.prepare('SELECT * FROM products').all().map((p) => ({ ...p, available: Boolean(p.available) }))
  const orders = db.prepare('SELECT * FROM orders ORDER BY createdAt DESC').all().map((o) => ({
    ...o, estimatedMinutes: o.estimatedMinutes ?? null,
    items: db.prepare('SELECT productId,name,price,quantity,note FROM order_items WHERE orderId=?').all(o.id),
  }))
  const bills = db.prepare('SELECT * FROM bills ORDER BY createdAt DESC').all().map((b) => ({ ...b, orderIds: JSON.parse(b.orderIds), receipt: b.receipt ?? null }))
  return { restaurant: getMeta('restaurant', seed.restaurant), products, categories: db.prepare('SELECT * FROM categories ORDER BY sortOrder').all(), tables: db.prepare('SELECT * FROM tables').all().map((t) => ({ ...t })), orders, bills, nextOrderNumber: getMeta('nextOrderNumber', seed.nextOrderNumber) }
}

const clients = new Set()
function broadcast() { const payload = `data: ${JSON.stringify(getState())}\n\n`; clients.forEach((res) => res.write(payload)) }

async function body(req) {
  let text = ''
  for await (const chunk of req) text += chunk
  if (!text) return {}
  return JSON.parse(text)
}
function send(res, status, data) { res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(data)) }
function bad(res, message) { send(res, 400, { error: message }) }

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`)
  if (req.method === 'GET' && url.pathname === '/api/state') return send(res, 200, getState())
  if (req.method === 'GET' && url.pathname === '/events') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' })
    res.write(`data: ${JSON.stringify(getState())}\n\n`)
    clients.add(res)
    req.on('close', () => clients.delete(res))
    return
  }
  try {
    if (req.method === 'POST' && url.pathname === '/api/orders') {
      const input = await body(req)
      const table = db.prepare('SELECT * FROM tables WHERE id=?').get(input.tableId)
      if (!table) return bad(res, 'Mesa no válida.')
      if (!Array.isArray(input.items) || input.items.length === 0) return bad(res, 'El pedido no contiene productos.')
      const number = getMeta('nextOrderNumber', seed.nextOrderNumber)
      const id = `ORD-${number}`
      const productIds = [...new Set(input.items.map((item) => item.productId))]
      if (productIds.some((productId) => !db.prepare('SELECT id FROM products WHERE id=? AND available=1').get(productId))) return bad(res, 'Hay un producto no disponible.')
      const items = input.items.map((item) => {
        if (!Number.isInteger(item.quantity) || item.quantity < 1) throw new Error('Cantidad no válida.')
        const product = db.prepare('SELECT * FROM products WHERE id=?').get(item.productId)
        return { productId: product.id, name: product.name, price: product.price, quantity: item.quantity, note: item.note ?? null }
      })
      const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0)
      const hasKitchen = items.some((item) => db.prepare('SELECT area FROM products WHERE id=?').get(item.productId).area === 'kitchen')
      const hasBar = items.some((item) => db.prepare('SELECT area FROM products WHERE id=?').get(item.productId).area === 'bar')
      const now = new Date().toISOString()
      db.exec('BEGIN')
      try {
        db.prepare('INSERT INTO orders(id,tableId,status,kitchenStatus,barStatus,createdAt,estimatedMinutes,total,note) VALUES(?,?,?,?,?,?,?,?,?)')
          .run(id, input.tableId, 'new', hasKitchen ? 'pending' : 'ready', hasBar ? 'pending' : 'ready', now, null, total, String(input.note ?? '').slice(0, 500))
        const itemInsert = db.prepare('INSERT INTO order_items(orderId,productId,name,price,quantity,note) VALUES(?,?,?,?,?,?)')
        items.forEach((item) => itemInsert.run(id, item.productId, item.name, item.price, item.quantity, item.note))
        db.prepare("UPDATE tables SET status='occupied' WHERE id=?").run(input.tableId)
        setMeta('nextOrderNumber', number + 1)
        db.exec('COMMIT')
      } catch (error) {
        db.exec('ROLLBACK')
        throw error
      }
      broadcast()
      return send(res, 201, getState().orders.find((order) => order.id === id))
    }
    if (req.method === 'PATCH' && /^\/api\/orders\/[^/]+\/status$/.test(url.pathname)) {
      const id = decodeURIComponent(url.pathname.split('/')[3])
      const input = await body(req)
      const order = db.prepare('SELECT * FROM orders WHERE id=?').get(id)
      if (!order) return send(res, 404, { error: 'Pedido no encontrado.' })
      if (input.area === 'kitchen' || input.area === 'bar') {
        if (!['pending', 'preparing', 'ready'].includes(input.status)) return bad(res, 'Estado de área no válido.')
        db.prepare(`UPDATE orders SET ${input.area}Status=? WHERE id=?`).run(input.status, id)
        const updated = db.prepare('SELECT * FROM orders WHERE id=?').get(id)
        if (updated.kitchenStatus === 'ready' && updated.barStatus === 'ready') db.prepare("UPDATE orders SET status='ready' WHERE id=?").run(id)
      } else {
        if (!['new', 'accepted', 'preparing', 'ready', 'delivered', 'rejected'].includes(input.status)) return bad(res, 'Estado no válido.')
        if (input.status === 'accepted' && (!Number.isInteger(input.estimatedMinutes) || input.estimatedMinutes < 1 || input.estimatedMinutes > 180)) return bad(res, 'Tiempo estimado no válido.')
        db.prepare('UPDATE orders SET status=?, estimatedMinutes=? WHERE id=?').run(input.status, input.estimatedMinutes ?? order.estimatedMinutes, id)
        if (input.status === 'preparing') db.prepare("UPDATE orders SET kitchenStatus=CASE WHEN kitchenStatus!='ready' THEN 'preparing' ELSE kitchenStatus END, barStatus=CASE WHEN barStatus!='ready' THEN 'preparing' ELSE barStatus END WHERE id=?").run(id)
        if (input.status === 'ready') db.prepare("UPDATE orders SET kitchenStatus='ready', barStatus='ready' WHERE id=?").run(id)
      }
      broadcast()
      return send(res, 200, getState().orders.find((item) => item.id === id))
    }
    if (req.method === 'POST' && url.pathname === '/api/bills') {
      const input = await body(req)
      if (!['cash', 'transfer', 'card'].includes(input.method)) return bad(res, 'Método de pago no válido.')
      const table = db.prepare('SELECT * FROM tables WHERE id=?').get(input.tableId)
      if (!table) return bad(res, 'Mesa no válida.')
      const existing = db.prepare("SELECT id FROM bills WHERE tableId=? AND status NOT IN ('closed','rejected')").get(input.tableId)
      if (existing) return send(res, 409, { error: 'Ya existe una solicitud activa.' })
      const closed = db.prepare("SELECT orderIds FROM bills WHERE tableId=? AND status='closed'").all(input.tableId).flatMap((b) => JSON.parse(b.orderIds))
      const tableOrders = db.prepare("SELECT id,total FROM orders WHERE tableId=? AND status!='rejected'").all(input.tableId).filter((o) => !closed.includes(o.id))
      if (!tableOrders.length) return bad(res, 'La mesa no tiene consumos.')
      const id = `BILL-${Date.now()}`
      const total = tableOrders.reduce((sum, o) => sum + o.total, 0)
      const status = input.method === 'transfer' ? 'pending_verification' : 'requested'
      db.prepare('INSERT INTO bills(id,tableId,orderIds,total,method,status,createdAt,receipt) VALUES(?,?,?,?,?,?,?,?)').run(id, input.tableId, JSON.stringify(tableOrders.map((o) => o.id)), total, input.method, status, new Date().toISOString(), typeof input.receipt === 'string' ? input.receipt : null)
      broadcast()
      return send(res, 201, getState().bills.find((bill) => bill.id === id))
    }
    if (req.method === 'PATCH' && /^\/api\/bills\/[^/]+\/status$/.test(url.pathname)) {
      const id = decodeURIComponent(url.pathname.split('/')[3])
      const input = await body(req)
      if (!['requested', 'pending_verification', 'approved', 'rejected', 'closed'].includes(input.status)) return bad(res, 'Estado de cuenta no válido.')
      const bill = db.prepare('SELECT * FROM bills WHERE id=?').get(id)
      if (!bill) return send(res, 404, { error: 'Solicitud no encontrada.' })
      db.prepare('UPDATE bills SET status=? WHERE id=?').run(input.status, id)
      if (input.status === 'closed') db.prepare("UPDATE tables SET status='available' WHERE id=?").run(bill.tableId)
      broadcast()
      return send(res, 200, getState().bills.find((item) => item.id === id))
    }
    if (req.method === 'PUT' && url.pathname.startsWith('/api/products/')) {
      const id = decodeURIComponent(url.pathname.split('/').pop())
      const p = await body(req)
      if (!Number.isFinite(p.price) || p.price < 0 || !Number.isInteger(p.prepMinutes) || p.prepMinutes < 1) return bad(res, 'Datos de producto no válidos.')
      db.prepare('INSERT INTO products(id,name,description,price,categoryId,image,available,prepMinutes,area) VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,description=excluded.description,price=excluded.price,categoryId=excluded.categoryId,image=excluded.image,available=excluded.available,prepMinutes=excluded.prepMinutes,area=excluded.area')
        .run(id, String(p.name).trim(), String(p.description ?? ''), p.price, String(p.categoryId), String(p.image ?? ''), p.available ? 1 : 0, p.prepMinutes, p.area === 'bar' ? 'bar' : 'kitchen')
      broadcast(); return send(res, 200, getState())
    }
    if (req.method === 'DELETE' && url.pathname.startsWith('/api/products/')) {
      const id = decodeURIComponent(url.pathname.split('/').pop())
      db.prepare('DELETE FROM products WHERE id=?').run(id); broadcast(); return send(res, 200, getState())
    }
    if (req.method === 'PUT' && url.pathname.startsWith('/api/categories/')) {
      const id = decodeURIComponent(url.pathname.split('/').pop()); const c = await body(req)
      db.prepare('INSERT INTO categories(id,name,sortOrder) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,sortOrder=excluded.sortOrder').run(id, String(c.name).trim(), Number(c.sortOrder) || 1)
      broadcast(); return send(res, 200, getState())
    }
    if (req.method === 'DELETE' && url.pathname.startsWith('/api/categories/')) {
      const id = decodeURIComponent(url.pathname.split('/').pop())
      if (db.prepare('SELECT id FROM products WHERE categoryId=? LIMIT 1').get(id)) return bad(res, 'La categoría contiene productos.')
      db.prepare('DELETE FROM categories WHERE id=?').run(id); broadcast(); return send(res, 200, getState())
    }
    if (req.method === 'PUT' && url.pathname.startsWith('/api/tables/')) {
      const id = decodeURIComponent(url.pathname.split('/').pop()); const t = await body(req)
      db.prepare('INSERT INTO tables(id,name,status,nfcTag) VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,status=excluded.status,nfcTag=excluded.nfcTag').run(id, String(t.name).trim(), t.status === 'occupied' ? 'occupied' : 'available', String(t.nfcTag ?? ''))
      broadcast(); return send(res, 200, getState())
    }
    if (req.method === 'PUT' && url.pathname === '/api/restaurant') {
      const r = await body(req); setMeta('restaurant', r); broadcast(); return send(res, 200, getState())
    }
    if (req.method === 'POST' && url.pathname === '/api/reset') {
      db.exec('DELETE FROM bills; DELETE FROM order_items; DELETE FROM orders')
      db.exec('DELETE FROM products; DELETE FROM categories; DELETE FROM tables')
      db.exec('BEGIN')
      try {
        setMeta('restaurant', seed.restaurant); setMeta('nextOrderNumber', seed.nextOrderNumber)
        seed.categories.forEach((x) => db.prepare('INSERT INTO categories(id,name,sortOrder) VALUES(?,?,?)').run(x.id, x.name, x.sortOrder))
        seed.products.forEach((x) => db.prepare('INSERT INTO products(id,name,description,price,categoryId,image,available,prepMinutes,area) VALUES(?,?,?,?,?,?,?,?,?)').run(x.id, x.name, x.description, x.price, x.categoryId, x.image, x.available ? 1 : 0, x.prepMinutes, x.area))
        seed.tables.forEach((x) => db.prepare('INSERT INTO tables(id,name,status,nfcTag) VALUES(?,?,?,?)').run(x.id, x.name, x.status, x.nfcTag))
        db.exec('COMMIT')
      } catch (error) {
        db.exec('ROLLBACK')
        throw error
      }
      broadcast(); return send(res, 200, getState())
    }
  } catch (error) {
    console.error(error)
    return bad(res, error instanceof SyntaxError ? 'JSON no válido.' : 'No se pudo procesar la operación.')
  }

  if (req.method === 'GET') {
    const file = url.pathname === '/' ? '/index.html' : url.pathname
    const target = path.join(root, 'dist', file)
    try {
      if ((await stat(target)).isFile()) { res.writeHead(200, { 'Content-Type': contentType(target) }); res.end(await readFile(target)); return }
    } catch {}
    if (!url.pathname.startsWith('/api/') && !url.pathname.startsWith('/events')) {
      try {
        const index = path.join(root, 'dist', 'index.html')
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
        res.end(await readFile(index))
        return
      } catch {}
    }
  }
  send(res, 404, { error: 'Ruta no encontrada.' })
})

function contentType(file) { const ext = path.extname(file); return ({ '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg' }[ext] ?? 'application/octet-stream') }

server.listen(3001, '0.0.0.0', async () => {
  console.log(`API RESTAURANTE: http://localhost:3001`)
  if (process.argv.includes('--dev')) {
    const { createServer } = await import('vite')
    await createServer({ root, server: { host: '0.0.0.0', port: 5173 } }).then((vite) => vite.listen())
  }
})
