import { api } from './index'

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
    api.post<ShippingOption[]>('/api/orders/checkouts/quotes', { address_id: addressId, items }),
  create: (request: CheckoutRequest, key: string) =>
    api.postResult<CheckoutView>('/api/orders/checkouts', request, { 'Idempotency-Key': key }),
  get: (id: string) => api.get<CheckoutView>(`/api/orders/checkouts/${encodeURIComponent(id)}`),
  watchStatus: async (id: string, onStatus: (status: PaymentStatus) => void, signal: AbortSignal) => {
    const response = await api.stream(`/api/orders/checkouts/${encodeURIComponent(id)}/events`, signal)
    const reader = response.body!.getReader()
    const decoder = new TextDecoder()
    let buffer = ''
    try {
      while (!signal.aborted) {
        const { value, done } = await reader.read()
        if (done) break
        buffer = (buffer + decoder.decode(value, { stream: true })).replace(/\r\n/g, '\n')
        let end: number
        while ((end = buffer.indexOf('\n\n')) >= 0) {
          const event = buffer.slice(0, end)
          buffer = buffer.slice(end + 2)
          const status = event.split('\n').find(line => line.startsWith('data:'))?.slice(5).trim()
          if (status && ['CREATING', 'PENDING', 'CREATION_UNKNOWN', 'PAID', 'EXPIRED', 'CANCELLED', 'FAILED'].includes(status)) {
            onStatus(status as PaymentStatus)
          }
        }
      }
    } finally { reader.releaseLock() }
  },
  cancel: (id: string) => api.post<'CREATING' | 'PENDING_PAYMENT' | 'CANCEL_REQUESTED' | 'PAID' | 'CANCELLED'>(
    `/api/orders/checkouts/${encodeURIComponent(id)}/cancel`),
}
