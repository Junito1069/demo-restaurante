import { createContext } from 'react'
import type { AppData, AreaStatus, BillRequest, Category, Order, OrderStatus, PaymentMethod, Product, RestaurantTable } from '../types'

export interface AppContextValue {
  data: AppData
  updateProduct: (product: Product) => void
  deleteProduct: (id: string) => void
  updateCategory: (category: Category) => void
  deleteCategory: (id: string) => void
  updateTable: (table: RestaurantTable) => void
  updateRestaurant: (restaurant: AppData['restaurant']) => void
  createOrder: (tableId: string, items: Order['items'], note: string) => Promise<Order>
  setOrderStatus: (id: string, status: OrderStatus, minutes?: number) => void
  setAreaStatus: (id: string, area: 'kitchen' | 'bar', status: AreaStatus) => void
  createBill: (tableId: string, method: PaymentMethod, receipt: string | null) => Promise<BillRequest>
  setBillStatus: (id: string, status: BillRequest['status']) => void
  resetDemo: () => void
}

export const AppContext = createContext<AppContextValue | null>(null)
