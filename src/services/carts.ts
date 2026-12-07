import { api } from './index'
import { trackOnSuccess } from '../observability/telemetry'

export type CartItem = {
  product_variant_id: string; product_id: string; store_id: string; sku: string | null
  color: string | null; size: string | null; quantity: number; unit_price: number
  previous_unit_price: number | null; subtotal: number; available_stock: number | null
  status: 'AVAILABLE' | 'PRICE_CHANGED' | 'INSUFFICIENT_STOCK'; added_at: string; updated_at: string
}
export type Cart = {
  items: CartItem[]; total_items: number; total_quantity: number; total_price: number
  removed_items: { product_variant_id: string; reason: 'PRODUCT_UNAVAILABLE' }[]
}
export type CartItemDisplay = CartItem & { name: string; description: string | null; shopName: string; image: string | null }

export const carts = {
  get: () => api.get<Cart>('/api/carts'),
  add: (variationId: string, quantity: number) => trackOnSuccess(
    api.post<CartItem>('/api/carts/items', { product_variant_id: variationId, quantity }),
    'cart_item_added', { quantity }),
  setQuantity: (variationId: string, quantity: number) =>
    api.patch<CartItem | undefined>(`/api/carts/items/${encodeURIComponent(variationId)}`, { quantity }),
  remove: (variationId: string) => trackOnSuccess(
    api.delete(`/api/carts/items/${encodeURIComponent(variationId)}`), 'cart_item_removed'),
  clear: () => api.delete('/api/carts'),
}
