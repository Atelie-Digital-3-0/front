import { api } from './index'

export type Review = {
  id: string
  user_id: string
  product_id: string
  rating: number
  comment: string | null
}

export type ReviewList = {
  reviews: Review[]
  total: number
  average_rating: number
}

export const reviews = {
  list: (productId: string) => api.get<ReviewList>(`/api/reviews/${encodeURIComponent(productId)}`),
  create: (productId: string, rating: number, comment: string) =>
    api.post<Review>(`/api/reviews/${encodeURIComponent(productId)}`, { rating, comment }),
  update: (productId: string, payload: { rating?: number; comment?: string | null }) =>
    api.patch<Review>(`/api/reviews/${encodeURIComponent(productId)}`, payload),
  remove: (productId: string) => api.delete(`/api/reviews/${encodeURIComponent(productId)}`),
}
