import { SlidersHorizontal } from 'lucide-react'
import type { OrderStatus } from '../../../../services/orders'

const TAB_LABELS: Record<OrderStatus, string> = {
  PENDING: 'Pendente',
  PAID: 'Pago',
  PROCESSING: 'Em andamento',
  SHIPPED: 'Enviado',
  DELIVERED: 'Entregue',
  EXPIRED: 'Expirado',
  REFUSED: 'Recusado',
  CANCELLED: 'Cancelado',
}

export type OrderTabKey = 'ALL' | OrderStatus

interface OrderStatusTabsProps {
  active: OrderTabKey
  onChange: (tab: OrderTabKey) => void
}

export function OrderStatusTabs({ active, onChange }: OrderStatusTabsProps) {
  const statuses: OrderStatus[] = ['PENDING', 'PAID', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'EXPIRED', 'REFUSED', 'CANCELLED']

  return (
    <div className="flex items-center gap-2 flex-wrap">
      <button
        onClick={() => onChange('ALL')}
        className={`
          w-9 h-9 rounded-full border flex items-center justify-center shrink-0 transition-colors cursor-pointer
          ${active === 'ALL'
            ? 'border-primary bg-primary/5'
            : 'border-primary/10 hover:border-primary/30'
          }
        `}
      >
        <SlidersHorizontal size={16} className={active === 'ALL' ? 'text-primary' : 'text-text/70'} />
      </button>

      {statuses.map((status) => {
        const isActive = active === status

        return (
          <button
            key={status}
            onClick={() => onChange(status)}
            className={`
              px-4 py-2 rounded-full text-sm font-medium transition-colors cursor-pointer whitespace-nowrap border
              ${isActive
                ? 'border-primary text-primary bg-primary/5'
                : 'border-primary/10 text-text/70 hover:border-primary/30'
              }
            `}
          >
            {TAB_LABELS[status]}
          </button>
        )
      })}
    </div>
  )
}
