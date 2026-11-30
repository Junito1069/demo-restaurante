# Casa Verde · Restaurant OS

Demo interactiva de operación para restaurantes, construida con React, TypeScript, Vite, Tailwind CSS, React Router y una API local persistente con SQLite.

## Ejecutar localmente

```bash
npm install
npm run dev
```

`npm run dev` inicia la API en `http://localhost:3001` y Vite en `http://localhost:5173`. Los datos se guardan en `restaurant.sqlite` y las pestañas reciben cambios en tiempo real mediante Server-Sent Events. Para producción local, ejecuta `npm run build` y luego `npm start`.

## Espacios

- `/` — acceso a la demo.
- `/admin` — resumen y administración de productos, categorías, mesas, pedidos, pagos y configuración.
- `/menu/mesa-01` — menú de cliente para la mesa 01; cada mesa tiene una ruta propia.
- `/orders` — tablero operativo de cocina y solicitudes de cuenta.

## Probar el flujo

1. Abre `/menu/mesa-01`, agrega productos y envía el pedido.
2. En `/orders`, acepta el pedido indicando el tiempo estimado y avanza su estado.
3. Vuelve al menú para consultar el progreso y solicita la cuenta.
4. Verifica una transferencia (puedes adjuntar una imagen de prueba) y cierra la cuenta desde el tablero.
5. Para volver a los datos iniciales, usa **Restablecer demo** en `/admin/settings`.

## Comandos

- `npm run dev` — servidor local.
- `npm run build` — comprobación de TypeScript y compilación de producción.
- `npm run lint` — análisis estático.
# demo-restaurante
