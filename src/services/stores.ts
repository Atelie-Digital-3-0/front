import { api } from './index'
import { storeFormData } from './storeFormData'

export type StoreCategory = { id: string; name: string }
export type StoreAddress = { id: string; street: string; number: string; neighborhood: string; city: string; state: string; zip_code: string; complement: string | null }
export type Store = { id: string; artisan_id: string; name: string; phone: string; email: string; description: string | null; category: StoreCategory; image: string | null; banner: string | null; address: StoreAddress; created_at: string; updated_at: string }
export type StoreAddressInput = Omit<StoreAddress, 'id'>
export type StoreInput = { name: string; phone: string; email: string; description: string | null; category_id: string; address: StoreAddressInput }
export type StoreUpdate = { description?: string | null; phone?: string; email?: string; address?: Partial<StoreAddressInput> }
export type ZipCodeLookup = { zipCode: string; street: string | null; neighborhood: string | null; city: string | null; state: string | null }

export const stores = {
  categories: () => api.get<StoreCategory[]>('/api/stores/categories'),
  lookupZipCode: (zipCode: string) => api.get<ZipCodeLookup>(`/api/stores/addresses/zip-code/${encodeURIComponent(zipCode)}`),
  mine: () => api.get<Store>('/api/stores/me'),
  get: (id: string) => api.get<Store>(`/api/stores/${encodeURIComponent(id)}`),
  create: (request: StoreInput, image: File, banner: File) => api.post<Store>('/api/stores', storeFormData(request, image, banner)),
  update: (id: string, request: StoreUpdate, image?: File | null, banner?: File | null) =>
    api.patch<Store>(`/api/stores/${encodeURIComponent(id)}`, storeFormData(request, image, banner)),
}
