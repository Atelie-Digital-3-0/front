import { api } from './index'
import { trackOnSuccess } from '../observability/telemetry'

export type CheckoutItem = { product_id: string; sku_id: string; quantity: number }
export type ShippingOption = {
  store_id: string; quote_id: string; service_id: string; carrier: string
  price_in_cents: number; delivery_days: number; expires_at: string
}
export type ShippingSelection = { store_id: string; quote_id: string; service_id: string }
export type CheckoutRequest = {
  address_id: string; items: CheckoutItem[]; shipping_selections: ShippingSelection[]
}
export type PaymentStatus = 'CREATING' | 'PENDING' | 'CREATION_UNKNOWN' | 'PAID' | 'EXPIRED' | 'CANCELLED' | 'FAILED'
export type CheckoutView = {
  checkout_id: string; payment_id: string; payment_status: PaymentStatus
  br_code: string | null; created: boolean
}

export const checkouts = {
  quote: (addressId: string, items: CheckoutItem[]) =>
    trackOnSuccess(api.post<ShippingOption[]>('/api/orders/checkouts/quotes', { address_id: addressId, items }),
      'checkout_started', options => ({ items: items.length, shipping_options: options.length })),
  create: (request: CheckoutRequest, key: string) =>
    trackOnSuccess(api.postResult<CheckoutView>('/api/orders/checkouts', request, { 'Idempotency-Key': key }),
      'checkout_created', ({ data }) => ({ payment_status: data.payment_status, items: request.items.length, stores: request.shipping_selections.length })),
  get: (id: string) => api.get<CheckoutView>(`/api/orders/checkouts/${encodeURIComponent(id)}`),
  cancel: (id: string) => api.post<'CREATING' | 'PENDING_PAYMENT' | 'CANCEL_REQUESTED' | 'PAID' | 'CANCELLED'>(
    `/api/orders/checkouts/${encodeURIComponent(id)}/cancel`),
}
