import { api } from './index'

export type OrderStatus = 'PENDING' | 'PAID' | 'PROCESSING' | 'SHIPPED' | 'DELIVERED' | 'EXPIRED' | 'REFUSED' | 'CANCELLED'
export type ShipmentStatus = 'PENDING' | 'LABEL_REQUESTED' | 'LABEL_PURCHASED' | 'LABEL_GENERATED' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED'
export type Order = {
  id: string; store_id: string; status: OrderStatus
  products_amount: number; shipping_amount: number; total_amount: number
}
export type Shipment = { id: string; status: ShipmentStatus; quoted_amount: number; actual_amount: number | null }
export type Page<T> = { content: T[]; total_elements: number; total_pages: number; number: number; size: number }

export const orders = {
  customer: {
    list: (page = 0, size = 20) => api.get<Page<Order>>(`/api/orders/customer?page=${page}&size=${size}`),
    get: (id: string) => api.get<Order>(`/api/orders/customer/${encodeURIComponent(id)}`),
    shipment: (id: string) => api.get<Shipment>(`/api/orders/customer/${encodeURIComponent(id)}/shipment`),
  },
  artisans: {
    list: (page = 0, size = 20) => api.get<Page<Order>>(`/api/orders/artisans?page=${page}&size=${size}`),
    get: (id: string) => api.get<Order>(`/api/orders/artisans/${encodeURIComponent(id)}`),
    shipment: (id: string) => api.get<Shipment>(`/api/orders/artisans/${encodeURIComponent(id)}/shipment`),
  },
}
