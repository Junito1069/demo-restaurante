import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { AppData, BillRequest, AreaStatus, Order } from '../types'
import { AppContext, type AppContextValue } from './app-context'

export function AppProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>({
    restaurant: { name: '', logo: '', address: '', phone: '', bank: '', accountName: '', accountNumber: '', paymentMethods: [] },
    products: [], categories: [], tables: [], orders: [], bills: [], nextOrderNumber: 1,
  })

  useEffect(() => {
    let active = true
    const load = async () => {
      try {
        const response = await fetch('/api/state')
        if (!response.ok) throw new Error('No se pudo conectar con el servidor.')
        const incoming = await response.json() as AppData
        if (active) setData(incoming)
      } catch (error) {
        console.error(error)
      }
    }
    void load()
    const events = new EventSource('/events')
    const sync = (event: MessageEvent) => setData(JSON.parse(event.data) as AppData)
    events.addEventListener('message', sync)
    return () => { active = false; events.removeEventListener('message', sync); events.close() }
  }, [])

  const api = useCallback(async (path: string, method = 'GET', body?: unknown) => {
    const response = await fetch(path, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    })
    const result = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(result.error ?? 'La operación no pudo completarse.')
    return result as unknown
  }, [])

  const value = useMemo<AppContextValue>(() => ({
    data,
    updateProduct: (product) => { void api(`/api/products/${encodeURIComponent(product.id)}`, 'PUT', product).catch((error) => alert(error.message)) },
    deleteProduct: (id) => { void api(`/api/products/${encodeURIComponent(id)}`, 'DELETE').catch((error) => alert(error.message)) },
    updateCategory: (category) => { void api(`/api/categories/${encodeURIComponent(category.id)}`, 'PUT', category).catch((error) => alert(error.message)) },
    deleteCategory: (id) => { void api(`/api/categories/${encodeURIComponent(id)}`, 'DELETE').catch((error) => alert(error.message)) },
    updateTable: (table) => { void api(`/api/tables/${encodeURIComponent(table.id)}`, 'PUT', table).catch((error) => alert(error.message)) },
    updateRestaurant: (restaurant) => { void api('/api/restaurant', 'PUT', restaurant).catch((error) => alert(error.message)) },
    createOrder: async (tableId, items, note) => await api('/api/orders', 'POST', { tableId, items, note }) as Order,
    setOrderStatus: (id, status, minutes) => { void api(`/api/orders/${encodeURIComponent(id)}/status`, 'PATCH', { status, estimatedMinutes: minutes }).catch((error) => alert(error.message)) },
    setAreaStatus: (id, area, status: AreaStatus) => { void api(`/api/orders/${encodeURIComponent(id)}/status`, 'PATCH', { area, status }).catch((error) => alert(error.message)) },
    createBill: async (tableId, method, receipt) => await api('/api/bills', 'POST', { tableId, method, receipt }) as BillRequest,
    setBillStatus: (id, status) => { void api(`/api/bills/${encodeURIComponent(id)}/status`, 'PATCH', { status }).catch((error) => alert(error.message)) },
    resetDemo: () => { void api('/api/reset', 'POST', {}).catch((error) => alert(error.message)) },
  }), [data, api])

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}
