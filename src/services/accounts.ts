import { api } from './index'

export type AddressResponse = {
  id: string; zip_code: string; street: string; number: string; complement: string | null
  neighborhood: string; city: string; state: string; main: boolean
}
export type AccountResponse = {
  id: string; keycloak_id: string; first_name: string; last_name: string; cellphone: string
  date_of_birth: string; cpf: string; email: string; bio: string | null; addresses: AddressResponse[]
}
export type AddressPayload = Omit<AddressResponse, 'id'>
export type Page<T> = { content: T[]; total_elements: number; number: number; size: number }

export const accounts = {
  me: () => api.get<AccountResponse>('/api/accounts/me'),
  update: (payload: Partial<Pick<AccountResponse, 'first_name' | 'last_name' | 'cellphone' | 'date_of_birth' | 'email' | 'bio'>>) =>
    api.patch<AccountResponse>('/api/accounts/me', payload),
  addresses: (page = 0, size = 20) => api.get<Page<AddressResponse>>(`/api/accounts/me/addresses?page=${page}&size=${size}`),
  createAddress: (payload: AddressPayload) => api.post<AddressResponse>('/api/accounts/me/addresses', payload),
  updateAddress: (id: string, payload: AddressPayload) => api.put<AddressResponse>(`/api/accounts/me/addresses/${encodeURIComponent(id)}`, payload),
  deleteAddress: (id: string) => api.delete(`/api/accounts/me/addresses/${encodeURIComponent(id)}`),
}
