-- Importación de los datos existentes de restaurant.sqlite (generada por
-- scripts/migrate-sqlite-to-postgres.mjs el 2026-11-30T04:09:40.654Z).
-- Recuentos de origen: {"meta":2,"categories":5,"products":8,"tables":6,"orders":3,"orderItems":4,"bills":3}
-- Es idempotente (ON CONFLICT DO NOTHING) y se ejecuta como un único bloque atómico:
-- si cualquier inserción o verificación falla, no se guarda nada.
DO $import_sqlite$
DECLARE found integer;
BEGIN
  INSERT INTO meta (key, value) VALUES ('restaurant', '{"name":"JBMWeb Restaurant","logo":"","address":"Av. Winston Churchill 45, Santo Domingo","phone":"+1 (809) 555-0148","bank":"Banco Popular Dominicano","accountName":"JBMWeb Restaurant SRL","accountNumber":"Cuenta corriente · 123-456789-0","paymentMethods":["cash","transfer","card"]}'::jsonb) ON CONFLICT (key) DO NOTHING;
  INSERT INTO meta (key, value) VALUES ('nextOrderNumber', '108'::jsonb) ON CONFLICT (key) DO UPDATE SET value = to_jsonb(GREATEST((meta.value)::text::bigint, (EXCLUDED.value)::text::bigint));
  INSERT INTO categories (id, name, sort_order) VALUES ('cat-burgers', 'Hamburguesas', 1) ON CONFLICT (id) DO NOTHING;
  INSERT INTO categories (id, name, sort_order) VALUES ('cat-pizza', 'Pizzas', 2) ON CONFLICT (id) DO NOTHING;
  INSERT INTO categories (id, name, sort_order) VALUES ('cat-mains', 'Platos fuertes', 3) ON CONFLICT (id) DO NOTHING;
  INSERT INTO categories (id, name, sort_order) VALUES ('cat-sides', 'Acompañantes', 4) ON CONFLICT (id) DO NOTHING;
  INSERT INTO categories (id, name, sort_order) VALUES ('cat-drinks', 'Bebidas', 5) ON CONFLICT (id) DO NOTHING;
  INSERT INTO products (id, name, description, price, category_id, image, available, prep_minutes, area) VALUES ('p-burger', 'Hamburguesa clásica', 'Carne a la parrilla, queso cheddar, lechuga y nuestra salsa de la casa.', 495, 'cat-burgers', '/images/classic-burger.jpg', TRUE, 15, 'kitchen') ON CONFLICT (id) DO NOTHING;
  INSERT INTO products (id, name, description, price, category_id, image, available, prep_minutes, area) VALUES ('p-double', 'Hamburguesa doble', 'Doble carne, doble cheddar, cebolla caramelizada y pan brioche.', 695, 'cat-burgers', '/images/double-burger.jpg', TRUE, 18, 'kitchen') ON CONFLICT (id) DO NOTHING;
  INSERT INTO products (id, name, description, price, category_id, image, available, prep_minutes, area) VALUES ('p-pizza', 'Pizza de pepperoni', 'Masa artesanal, mozzarella fresca y pepperoni importado.', 795, 'cat-pizza', '/images/pepperoni-pizza.jpg', TRUE, 22, 'kitchen') ON CONFLICT (id) DO NOTHING;
  INSERT INTO products (id, name, description, price, category_id, image, available, prep_minutes, area) VALUES ('p-chicken', 'Pollo a la plancha', 'Pechuga marinada, vegetales frescos y puré de la casa.', 650, 'cat-mains', '/images/grilled-chicken.jpg', TRUE, 20, 'kitchen') ON CONFLICT (id) DO NOTHING;
  INSERT INTO products (id, name, description, price, category_id, image, available, prep_minutes, area) VALUES ('p-fries', 'Papas fritas', 'Crujientes por fuera, suaves por dentro. Con sal de mar.', 195, 'cat-sides', '/images/fries.jpg', TRUE, 8, 'kitchen') ON CONFLICT (id) DO NOTHING;
  INSERT INTO products (id, name, description, price, category_id, image, available, prep_minutes, area) VALUES ('p-soda', 'Refresco', 'Pregunta por nuestra selección de bebidas frías.', 95, 'cat-drinks', '/images/soda.jpg', TRUE, 2, 'bar') ON CONFLICT (id) DO NOTHING;
  INSERT INTO products (id, name, description, price, category_id, image, available, prep_minutes, area) VALUES ('p-juice', 'Jugo natural', 'Hecho al momento con frutas frescas de temporada.', 165, 'cat-drinks', '/images/juice.jpg', TRUE, 5, 'bar') ON CONFLICT (id) DO NOTHING;
  INSERT INTO products (id, name, description, price, category_id, image, available, prep_minutes, area) VALUES ('p-salad', 'Ensalada de temporada', 'Hojas frescas, aguacate, tomate cherry y vinagreta cítrica.', 385, 'cat-sides', '/images/seasonal-salad.jpg', TRUE, 10, 'kitchen') ON CONFLICT (id) DO NOTHING;
  INSERT INTO tables (id, name, status, nfc_tag) VALUES ('mesa-01', 'Mesa 01', 'occupied', 'JW-M01-2024') ON CONFLICT (id) DO NOTHING;
  INSERT INTO tables (id, name, status, nfc_tag) VALUES ('mesa-02', 'Mesa 02', 'occupied', 'JW-M02-2024') ON CONFLICT (id) DO NOTHING;
  INSERT INTO tables (id, name, status, nfc_tag) VALUES ('mesa-03', 'Mesa 03', 'available', 'JW-M03-2024') ON CONFLICT (id) DO NOTHING;
  INSERT INTO tables (id, name, status, nfc_tag) VALUES ('mesa-04', 'Mesa 04', 'occupied', 'JW-M04-2024') ON CONFLICT (id) DO NOTHING;
  INSERT INTO tables (id, name, status, nfc_tag) VALUES ('mesa-05', 'Mesa 05', 'occupied', 'JW-M05-2024') ON CONFLICT (id) DO NOTHING;
  INSERT INTO tables (id, name, status, nfc_tag) VALUES ('mesa-06', 'Mesa 06', 'available', 'JW-M06-2024') ON CONFLICT (id) DO NOTHING;
  INSERT INTO orders (id, table_id, status, kitchen_status, bar_status, created_at, estimated_minutes, total, note) VALUES ('ORD-105', 'mesa-04', 'delivered', 'ready', 'ready', '2026-11-29T22:45:57.533Z'::timestamptz, NULL, 685, 'Sin cebolla') ON CONFLICT (id) DO NOTHING;
  INSERT INTO orders (id, table_id, status, kitchen_status, bar_status, created_at, estimated_minutes, total, note) VALUES ('ORD-106', 'mesa-04', 'new', 'ready', 'pending', '2026-11-29T22:59:25.349Z'::timestamptz, NULL, 165, '') ON CONFLICT (id) DO NOTHING;
  INSERT INTO orders (id, table_id, status, kitchen_status, bar_status, created_at, estimated_minutes, total, note) VALUES ('ORD-107', 'mesa-01', 'new', 'pending', 'ready', '2026-11-30T03:16:01.826Z'::timestamptz, NULL, 495, '') ON CONFLICT (id) DO NOTHING;
  INSERT INTO order_items (order_id, line_no, product_id, name, price, quantity, note) VALUES ('ORD-105', 0, 'p-burger', 'Hamburguesa clásica', 495, 1, NULL) ON CONFLICT (order_id, line_no) DO NOTHING;
  INSERT INTO order_items (order_id, line_no, product_id, name, price, quantity, note) VALUES ('ORD-105', 1, 'p-soda', 'Refresco', 95, 2, NULL) ON CONFLICT (order_id, line_no) DO NOTHING;
  INSERT INTO order_items (order_id, line_no, product_id, name, price, quantity, note) VALUES ('ORD-106', 0, 'p-juice', 'Jugo natural', 165, 1, NULL) ON CONFLICT (order_id, line_no) DO NOTHING;
  INSERT INTO order_items (order_id, line_no, product_id, name, price, quantity, note) VALUES ('ORD-107', 0, 'p-burger', 'Hamburguesa clásica', 495, 1, NULL) ON CONFLICT (order_id, line_no) DO NOTHING;
  INSERT INTO bills (id, table_id, order_ids, total, method, status, created_at, receipt) VALUES ('BILL-1795992357803', 'mesa-04', '["ORD-105"]'::jsonb, 685, 'cash', 'closed', '2026-11-29T22:45:57.803Z'::timestamptz, NULL) ON CONFLICT (id) DO NOTHING;
  INSERT INTO bills (id, table_id, order_ids, total, method, status, created_at, receipt) VALUES ('BILL-1795993165376', 'mesa-04', '["ORD-106"]'::jsonb, 165, 'card', 'requested', '2026-11-29T22:59:25.376Z'::timestamptz, NULL) ON CONFLICT (id) DO NOTHING;
  INSERT INTO bills (id, table_id, order_ids, total, method, status, created_at, receipt) VALUES ('BILL-1796008574453', 'mesa-01', '["ORD-107"]'::jsonb, 495, 'card', 'requested', '2026-11-30T03:16:14.453Z'::timestamptz, NULL) ON CONFLICT (id) DO NOTHING;
  SELECT (SELECT count(*)::int FROM meta WHERE key = ANY(ARRAY['restaurant', 'nextOrderNumber']::text[]::text[])) INTO found;
  IF found <> 2 THEN RAISE EXCEPTION 'Verificación fallida en meta: esperados 2, encontrados %', found; END IF;
  SELECT (SELECT count(*)::int FROM categories WHERE id = ANY(ARRAY['cat-burgers', 'cat-pizza', 'cat-mains', 'cat-sides', 'cat-drinks']::text[]::text[])) INTO found;
  IF found <> 5 THEN RAISE EXCEPTION 'Verificación fallida en categories: esperados 5, encontrados %', found; END IF;
  SELECT (SELECT count(*)::int FROM products WHERE id = ANY(ARRAY['p-burger', 'p-double', 'p-pizza', 'p-chicken', 'p-fries', 'p-soda', 'p-juice', 'p-salad']::text[]::text[])) INTO found;
  IF found <> 8 THEN RAISE EXCEPTION 'Verificación fallida en products: esperados 8, encontrados %', found; END IF;
  SELECT (SELECT count(*)::int FROM tables WHERE id = ANY(ARRAY['mesa-01', 'mesa-02', 'mesa-03', 'mesa-04', 'mesa-05', 'mesa-06']::text[]::text[])) INTO found;
  IF found <> 6 THEN RAISE EXCEPTION 'Verificación fallida en tables: esperados 6, encontrados %', found; END IF;
  SELECT (SELECT count(*)::int FROM orders WHERE id = ANY(ARRAY['ORD-105', 'ORD-106', 'ORD-107']::text[]::text[])) INTO found;
  IF found <> 3 THEN RAISE EXCEPTION 'Verificación fallida en orders: esperados 3, encontrados %', found; END IF;
  SELECT (SELECT count(*)::int FROM order_items WHERE (order_id || chr(31) || line_no::text) = ANY(ARRAY['ORD-1050', 'ORD-1051', 'ORD-1060', 'ORD-1070']::text[]::text[])) INTO found;
  IF found <> 4 THEN RAISE EXCEPTION 'Verificación fallida en orderItems: esperados 4, encontrados %', found; END IF;
  SELECT (SELECT count(*)::int FROM bills WHERE id = ANY(ARRAY['BILL-1795992357803', 'BILL-1795993165376', 'BILL-1796008574453']::text[]::text[])) INTO found;
  IF found <> 3 THEN RAISE EXCEPTION 'Verificación fallida en bills: esperados 3, encontrados %', found; END IF;
END
$import_sqlite$;
