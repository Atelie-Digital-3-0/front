import { api } from './index'

export type ProductImage = { id: string; url: string; display_order: number; created_at: string }
export type ProductVariation = {
  id: string; price: number; weight: number | null; length: number | null; width: number | null; height: number | null
  sku: string | null; stock: number; color: string | null; size: string | null; primary: boolean
  images: ProductImage[]; created_at: string; updated_at: string
}
export type Product = {
  id: string; store_id: string; name: string; description: string | null; is_favorite: boolean | null
  variations: ProductVariation[]; created_at: string; updated_at: string
}
export type Page<T> = { content: T[]; total_elements: number; number: number; size: number; total_pages: number }

export const products = {
  search: (query: URLSearchParams) => api.get<Page<Product>>(`/api/products/search?${query.toString()}`),
  get: (id: string) => api.get<Product>(`/api/products/${encodeURIComponent(id)}`),
  byStore: (id: string, page = 0, size = 20) => api.get<Page<Product>>(`/api/stores/${encodeURIComponent(id)}/products?page=${page}&size=${size}`),
  delete: (id: string) => api.delete(`/api/products/${encodeURIComponent(id)}`),
  create: (storeId: string, data: FormData) => api.post<Product>(`/api/stores/${encodeURIComponent(storeId)}/products`, data),
  update: (id: string, payload: { name?: string; description?: string | null }) => api.patch<Product>(`/api/products/${encodeURIComponent(id)}`, payload),
  addVariation: (productId: string, payload: object, files: File[]) => {
    const data = new FormData()
    data.append('request', new Blob([JSON.stringify(payload)], { type: 'application/json' }))
    files.forEach(file => data.append('images', file))
    return api.post<Product>(`/api/products/${encodeURIComponent(productId)}/variations`, data)
  },
  updateVariation: (productId: string, variationId: string, payload: object) => {
    const data = new FormData()
    data.append('request', new Blob([JSON.stringify(payload)], { type: 'application/json' }))
    return api.patch<Product>(`/api/products/${encodeURIComponent(productId)}/variations/${encodeURIComponent(variationId)}`, data)
  },
  addVariationImages: (productId: string, variationId: string, files: File[]) => {
    const data = new FormData()
    files.forEach(file => data.append('images', file))
    return api.post<ProductImage[]>(`/api/products/${encodeURIComponent(productId)}/variations/${encodeURIComponent(variationId)}/images`, data)
  },
  deleteVariationImage: (productId: string, variationId: string, imageId: string) =>
    api.delete(`/api/products/${encodeURIComponent(productId)}/variations/${encodeURIComponent(variationId)}/images/${encodeURIComponent(imageId)}`),
  deleteVariation: (productId: string, variationId: string) =>
    api.delete(`/api/products/${encodeURIComponent(productId)}/variations/${encodeURIComponent(variationId)}`),
}
