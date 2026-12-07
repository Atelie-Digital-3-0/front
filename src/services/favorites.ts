import { api } from './index'
import { trackOnSuccess } from '../observability/telemetry'
import type { Product } from './products'

export type Favorite = { id: string; user_id: string; product_id: string }

export const favorites = {
  list: () => api.get<{ favorites: Favorite[] }>('/api/favorites'),
  products: (ids: string[]) => api.post<{ products: Product[] }>('/api/products/me/favorites', ids),
  add: (productId: string) => trackOnSuccess(api.post<Favorite>(`/api/favorites/${encodeURIComponent(productId)}`), 'favorite_added'),
  remove: (productId: string) => trackOnSuccess(api.delete(`/api/favorites/${encodeURIComponent(productId)}`), 'favorite_removed'),
}
