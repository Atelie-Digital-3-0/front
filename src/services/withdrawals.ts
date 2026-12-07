import { api } from './index'
import type { Page } from './orders'

export type WalletBalance = { available: number; blocked: number; reserved: number; development: boolean }
export type Withdrawal = {
  id: string; amount: number; fee: number | null; net_amount: number | null
  status: 'REQUESTED' | 'PROCESSING' | 'COMPLETED' | 'FAILED' | 'UNKNOWN'
  created_at: string
}

export const withdrawals = {
  balance: (storeId: string) => api.get<WalletBalance>(`/api/accounts/stores/${encodeURIComponent(storeId)}/withdrawals/balance`),
  list: (storeId: string, page = 0) => api.get<Page<Withdrawal>>(
    `/api/accounts/stores/${encodeURIComponent(storeId)}/withdrawals?page=${page}&size=10`),
  request: (storeId: string, amount: number, key: string) => api.post<Withdrawal>(
    `/api/accounts/stores/${encodeURIComponent(storeId)}/withdrawals`, { amount }, { 'Idempotency-Key': key }),
}
