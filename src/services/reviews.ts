import { api } from './index'

export type Review = {
  id: string
  user_id: string
  product_id: string
  rating: number
  comment: string | null
  user_name: string | null
  user_profile_image_url: string | null
  variant_name: string | null
}

export type ReviewList = {
  reviews: Review[]
  total: number
  average_rating: number
}

export type ReviewSummary = {
  productId: string
  summary: string
}

export const reviews = {
  list: (productId: string) => api.get<ReviewList>(`/api/reviews/${encodeURIComponent(productId)}`),
  summary: (productId: string) => api.get<ReviewSummary>(`/api/products/${encodeURIComponent(productId)}/reviews/summary`),
  create: (productId: string, rating: number, comment: string, variationId: string) =>
    api.post<Review>(`/api/reviews/${encodeURIComponent(productId)}`, { rating, comment, variation_id: variationId }),
  update: (productId: string, payload: { rating?: number; comment?: string | null }) =>
    api.patch<Review>(`/api/reviews/${encodeURIComponent(productId)}`, payload),
  remove: (productId: string) => api.delete(`/api/reviews/${encodeURIComponent(productId)}`),
}
