import { createContext, useContext } from 'react'

export type ToastKind = 'success' | 'error' | 'warning'
export type ToastMessage = { id: number; kind: ToastKind; message: string }
export type Notify = (kind: ToastKind, message: string) => void

export const ToastContext = createContext<Notify | null>(null)

export function useToast(): Notify {
  const notify = useContext(ToastContext)
  if (!notify) throw new Error('ToastProvider ausente')
  return notify
}
