import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { Order, OrderStatus } from '../../../../services/orders'

const LABELS: Record<OrderStatus, string> = {
  PENDING: 'Pendente', PAID: 'Pago', PROCESSING: 'Preparando', SHIPPED: 'Enviado',
  DELIVERED: 'Entregue', EXPIRED: 'Expirado', REFUSED: 'Recusado', CANCELLED: 'Cancelado',
}

export function SalesChart({ orders }: { orders: Order[] }) {
  const data = Object.entries(LABELS).map(([status, label]) => ({
    status: label,
    pedidos: orders.filter(order => order.status === status).length,
  })).filter(item => item.pedidos > 0)

  return (
    <div className="bg-card rounded-2xl p-6 flex flex-col gap-6">
      <div>
        <h3 className="font-title font-bold text-xl text-primary">Pedidos por status</h3>
        <p className="text-xs text-text/50 mt-0.5">Distribuição atual dos pedidos da loja</p>
      </div>
      {data.length === 0 ? (
        <p className="text-sm text-text/50">A loja ainda não possui pedidos.</p>
      ) : (
        <ResponsiveContainer width="100%" height={240}>
          <BarChart data={data}>
            <XAxis dataKey="status" tick={{ fontSize: 11, fill: '#36363680' }} axisLine={false} tickLine={false} />
            <YAxis allowDecimals={false} />
            <Tooltip contentStyle={{ background: '#F7F1EB', border: 'none', borderRadius: 12, fontSize: 12 }} />
            <Bar dataKey="pedidos" name="Pedidos" fill="#4A7A9F" radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      )}
    </div>
  )
}
