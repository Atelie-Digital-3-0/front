import { api } from './index'

export type Subaccount = {
  store_id: string; status: 'REQUESTED' | 'ACTIVE' | 'UNKNOWN' | 'FAILED'
  provider_id: string | null
}

export const subaccounts = {
  get: (storeId: string) => api.get<Subaccount>(`/api/accounts/stores/${encodeURIComponent(storeId)}/subaccount`),
  provision: (storeId: string) => api.post<Subaccount>(`/api/accounts/stores/${encodeURIComponent(storeId)}/subaccount`),
}
