import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { ToastContext, type ToastKind, type ToastMessage } from './toastContext'

const colors: Record<ToastKind, string> = {
  success: 'border-success bg-success text-white',
  error: 'border-danger bg-danger text-white',
  warning: 'border-warning bg-warning text-white',
}

let nextId = 0

export function ToastProvider({ children }: { children: ReactNode }) {
  const [messages, setMessages] = useState<ToastMessage[]>([])
  const notify = useCallback((kind: ToastKind, message: string) => {
    setMessages(current => [...current, { id: ++nextId, kind, message }].slice(-4))
  }, [])

  useEffect(() => {
    if (!messages.length) return
    const timer = window.setTimeout(() => setMessages(current => current.slice(1)), 5000)
    return () => window.clearTimeout(timer)
  }, [messages])

  return <ToastContext.Provider value={notify}>
    {children}
    <div className="fixed bottom-4 right-4 z-[100] flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2" aria-live="polite">
      {messages.map(item => <div key={item.id} role={item.kind === 'error' ? 'alert' : 'status'}
        className={`flex items-start justify-between gap-3 rounded-xl border p-3 shadow-lg ${colors[item.kind]}`}>
        <span className="text-sm">{item.message}</span>
        <button type="button" aria-label="Fechar notificação" onClick={() => setMessages(current => current.filter(message => message.id !== item.id))}
          className="text-lg leading-none">×</button>
      </div>)}
    </div>
  </ToastContext.Provider>
}
