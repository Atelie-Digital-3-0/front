import { api } from './index'
import type { Product } from './products'

export type Favorite = { id: string; user_id: string; product_id: string }

export const favorites = {
  list: () => api.get<{ favorites: Favorite[] }>('/api/favorites'),
  products: (ids: string[]) => api.post<{ products: Product[] }>('/api/products/me/favorites', ids),
  add: (productId: string) => api.post<Favorite>(`/api/favorites/${encodeURIComponent(productId)}`),
  remove: (productId: string) => api.delete(`/api/favorites/${encodeURIComponent(productId)}`),
}
