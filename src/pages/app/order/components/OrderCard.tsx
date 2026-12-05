import { useNavigate } from 'react-router-dom'
import { OrderStatusBadge } from '../../../../components/ui/OrderStatusBadge'
import type { Order } from '../../../../services/orders'

interface OrderCardProps {
  order: Order
}

export function OrderCard({ order }: OrderCardProps) {
  const navigate = useNavigate()

  return (
    <button
      onClick={() => navigate(`/orders/${order.id}`)}
      className="bg-card rounded-2xl p-4 flex flex-col gap-1 text-left cursor-pointer hover:border-primary/30 border border-transparent transition-colors w-full"
    >
      <div className="flex items-start justify-between gap-2">
        <span className="font-mono text-sm font-semibold text-primary">
          {order.id}
        </span>
        <OrderStatusBadge status={order.status} />
      </div>
      <p className="text-xs text-text/50">Total: {(order.total_amount / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</p>
    </button>
  )
}
