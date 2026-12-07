import { api } from './index'

export type OrderStatus = 'PENDING' | 'PAID' | 'PROCESSING' | 'SHIPPED' | 'DELIVERED' | 'EXPIRED' | 'REFUSED' | 'CANCELLED'
export type ShipmentStatus = 'PENDING' | 'LABEL_REQUESTED' | 'LABEL_PURCHASED' | 'LABEL_GENERATED' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED'
export type Order = {
  id: string; checkout_id: string; store_id: string; status: OrderStatus
  products_amount: number; shipping_amount: number; total_amount: number; commission_amount: number; customer_name: string | null
  abacate_pay_fee_amount: number; abacate_pay_fee_estimated: boolean
}
export type PurchaseItem = {
  product_id: string; sku_id: string | null; name: string; variation: string | null
  unit_price_in_cents: number; quantity: number; subtotal: number
}
export type PurchaseOrder = Omit<Order, 'checkout_id' | 'customer_name'> & { items: PurchaseItem[] }
export type Purchase = {
  id: string; created_at: string; products_amount: number; shipping_amount: number
  total_amount: number; orders: PurchaseOrder[]
}
export type Shipment = { id: string; status: ShipmentStatus; quoted_amount: number; actual_amount: number | null }
export type DeliveryAddress = { postal_code: string; street: string; number: string; neighborhood: string; city: string; state: string }
export type ShippingAddresses = { origin: DeliveryAddress; destination: DeliveryAddress }
export type Label = { status: ShipmentStatus; print_url: string | null; actual_amount: number | null }
export type Page<T> = { content: T[]; total_elements: number; total_pages: number; number: number; size: number }

export const orders = {
  customer: {
    purchases: (page = 0, size = 20) => api.get<Page<Purchase>>(`/api/orders/customer/purchases?page=${page}&size=${size}`),
    purchase: (id: string) => api.get<Purchase>(`/api/orders/customer/purchases/${encodeURIComponent(id)}`),
    list: (page = 0, size = 20) => api.get<Page<Order>>(`/api/orders/customer?page=${page}&size=${size}`),
    get: (id: string) => api.get<Order>(`/api/orders/customer/${encodeURIComponent(id)}`),
    shipment: (id: string) => api.get<Shipment>(`/api/orders/customer/${encodeURIComponent(id)}/shipment`),
    addresses: (id: string) => api.get<ShippingAddresses>(`/api/orders/customer/${encodeURIComponent(id)}/addresses`),
  },
  artisans: {
    list: (page = 0, size = 20, status?: OrderStatus) => {
      const params = new URLSearchParams({ page: String(page), size: String(size) })
      if (status) params.set('status', status)
      return api.get<Page<Order>>(`/api/orders/artisans?${params.toString()}`)
    },
    get: (id: string) => api.get<Order>(`/api/orders/artisans/${encodeURIComponent(id)}`),
    items: (id: string) => api.get<PurchaseItem[]>(`/api/orders/artisans/${encodeURIComponent(id)}/items`),
    deliveryAddress: (id: string) => api.get<DeliveryAddress>(`/api/orders/artisans/${encodeURIComponent(id)}/delivery-address`),
    addresses: (id: string) => api.get<ShippingAddresses>(`/api/orders/artisans/${encodeURIComponent(id)}/addresses`),
    shipment: (id: string) => api.get<Shipment>(`/api/orders/artisans/${encodeURIComponent(id)}/shipment`),
    confirmDropOff: (id: string) => api.post<Shipment>(`/api/orders/artisans/${encodeURIComponent(id)}/drop-off`),
    label: (id: string) => api.get<Label>(`/api/orders/artisans/${encodeURIComponent(id)}/label`),
    createLabel: (id: string, invoiceKey: string, stateRegister: string) => api.post<Label>(
      `/api/orders/artisans/${encodeURIComponent(id)}/label`, { invoice_key: invoiceKey, state_register: stateRegister }),
    printLabel: (id: string) => api.post<Label>(`/api/orders/artisans/${encodeURIComponent(id)}/label/print`),
    reconcileLabel: (id: string) => api.post<Label>(`/api/orders/artisans/${encodeURIComponent(id)}/label/reconcile`),
    createSandboxLabel: (id: string) => api.post<Shipment>(`/api/orders/artisans/${encodeURIComponent(id)}/sandbox-label`),
  },
}
