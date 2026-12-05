import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Package, Store, Truck } from 'lucide-react'
import { OrderStatusBadge } from '../../../../components/ui/OrderStatusBadge'
import { orders, type Order, type Shipment } from '../../../../services/orders'

function money(cents: number): string {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100)
}

export function OrderDetailPage({ audience = 'customer' }: { audience?: 'customer' | 'artisans' }) {
  const { orderId } = useParams()
  const [order, setOrder] = useState<Order | null>(null)
  const [shipment, setShipment] = useState<Shipment | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!orderId) return
    let active = true

    Promise.all([
      orders[audience].get(orderId),
      orders[audience].shipment(orderId).catch(() => null),
    ])
      .then(([loadedOrder, loadedShipment]) => {
        if (!active) return
        setOrder(loadedOrder)
        setShipment(loadedShipment)
      })
      .catch(() => { if (active) setError('Não foi possível carregar o pedido.') })
      .finally(() => { if (active) setLoading(false) })

    return () => { active = false }
  }, [orderId, audience])

  if (!orderId) return <p role="alert" className="text-sm text-danger">Pedido inválido.</p>
  if (loading) return <p className="text-sm text-text/50">Carregando pedido...</p>
  if (error || !order) return <p role="alert" className="text-sm text-danger">{error || 'Pedido não encontrado.'}</p>

  return (
    <div className="max-w-2xl mx-auto bg-card rounded-2xl p-6 flex flex-col gap-6">
      <div className="flex flex-col items-center gap-3 text-center">
        <div className="w-20 h-20 rounded-full bg-primary/10 text-primary flex items-center justify-center">
          <Package size={36} />
        </div>
        <h1 className="text-xl font-bold text-text">Pedido</h1>
        <span className="font-mono text-xs text-text/60 break-all">{order.id}</span>
        <OrderStatusBadge status={order.status} />
      </div>

      <div className="border-t border-primary/10 pt-5 flex items-center gap-2">
        <Store size={16} className="text-primary" />
        <div>
          <p className="text-xs text-text/50">Loja</p>
          <p className="text-sm font-medium break-all">{order.store_id}</p>
        </div>
      </div>

      <dl className="border-t border-primary/10 pt-5 grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div><dt className="text-xs text-text/50">Produtos</dt><dd className="font-semibold">{money(order.products_amount)}</dd></div>
        <div><dt className="text-xs text-text/50">Frete</dt><dd className="font-semibold">{money(order.shipping_amount)}</dd></div>
        <div><dt className="text-xs text-text/50">Total</dt><dd className="font-bold text-primary">{money(order.total_amount)}</dd></div>
      </dl>

      <div className="border-t border-primary/10 pt-5 flex items-start gap-2">
        <Truck size={16} className="text-primary mt-0.5" />
        {shipment ? (
          <div className="flex flex-col gap-1">
            <p className="text-sm font-semibold">Envio: {shipment.status}</p>
            <p className="text-xs text-text/50">Frete cotado: {money(shipment.quoted_amount)}</p>
            {shipment.actual_amount !== null && <p className="text-xs text-text/50">Frete efetivo: {money(shipment.actual_amount)}</p>}
          </div>
        ) : (
          <p className="text-sm text-text/50">Informações de envio ainda indisponíveis.</p>
        )}
      </div>
    </div>
  )
}
