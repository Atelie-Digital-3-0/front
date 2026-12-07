import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Package, Store, Truck } from 'lucide-react'
import { OrderStatusBadge } from '../../../../components/ui/OrderStatusBadge'
import { orders, type Purchase, type Shipment, type ShippingAddresses } from '../../../../services/orders'
import { purchaseStatus } from '../../../../services/purchaseStatus'
import { stores } from '../../../../services/stores'
import { shipmentStatusLabel } from '../../../../services/statusLabels'

const money = (cents: number) => new Intl.NumberFormat('pt-BR', {
  style: 'currency', currency: 'BRL',
}).format(cents / 100)

export function PurchaseDetailPage() {
  const { purchaseId } = useParams()
  const [purchase, setPurchase] = useState<Purchase | null>(null)
  const [shipments, setShipments] = useState<Record<string, Shipment | null>>({})
  const [addresses, setAddresses] = useState<Record<string, ShippingAddresses | null>>({})
  const [storeNames, setStoreNames] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!purchaseId) return
    let active = true
    orders.customer.purchase(purchaseId).then(async loaded => {
      if (!active) return
      setPurchase(loaded)
      const details = await Promise.all(loaded.orders.map(async order => ({
        orderId: order.id,
        storeId: order.store_id,
        shipment: await orders.customer.shipment(order.id).catch(() => null),
        addresses: await orders.customer.addresses(order.id).catch(() => null),
        storeName: await stores.get(order.store_id).then(store => store.name).catch(() => ''),
      })))
      if (!active) return
      setShipments(Object.fromEntries(details.map(detail => [detail.orderId, detail.shipment])))
      setAddresses(Object.fromEntries(details.map(detail => [detail.orderId, detail.addresses])))
      setStoreNames(Object.fromEntries(details.map(detail => [detail.storeId, detail.storeName])))
    }).catch(() => { if (active) setError('Não foi possível carregar a compra.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [purchaseId])

  if (!purchaseId) return <p role="alert" className="text-sm text-danger">Compra inválida.</p>
  if (loading) return <p className="text-sm text-text/50">Carregando compra...</p>
  if (error || !purchase) return <p role="alert" className="text-sm text-danger">{error || 'Compra não encontrada.'}</p>

  return <main className="mx-auto flex w-full max-w-3xl flex-col gap-5 pb-8">
    <header className="rounded-2xl bg-card p-5 sm:p-6">
      <div className="flex items-center gap-3 text-primary"><Package size={24} /><h1 className="text-xl font-bold text-text">Sua compra</h1></div>
      <p className="mt-2 break-all font-mono text-xs text-text/60">{purchase.id}</p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <OrderStatusBadge status={purchaseStatus(purchase)} />
        <span className="text-sm text-text/60">{purchase.orders.length} {purchase.orders.length === 1 ? 'loja' : 'lojas'}</span>
      </div>
      {purchase.orders.length > 1 && <p className="mt-3 text-sm text-text/60">Cada loja prepara e envia seus produtos separadamente. Acompanhe o estado de cada envio abaixo.</p>}
      <dl className="mt-5 grid grid-cols-1 gap-3 border-t border-primary/10 pt-5 sm:grid-cols-3">
        <div><dt className="text-xs text-text/50">Produtos</dt><dd className="font-semibold">{money(purchase.products_amount)}</dd></div>
        <div><dt className="text-xs text-text/50">Frete</dt><dd className="font-semibold">{money(purchase.shipping_amount)}</dd></div>
        <div><dt className="text-xs text-text/50">Total da compra</dt><dd className="font-bold text-primary">{money(purchase.total_amount)}</dd></div>
      </dl>
    </header>

    {purchase.orders.map(order => <section key={order.id} className="rounded-2xl bg-card p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3"><Store size={20} className="mt-0.5 shrink-0 text-primary" /><div>
          <h2 className="font-semibold text-text"><Link to={`/stores/${order.store_id}`} className="hover:text-primary hover:underline">{storeNames[order.store_id] || `Loja ${order.store_id.slice(0, 8)}`}</Link></h2>
          <p className="break-all font-mono text-xs text-text/50">Pedido {order.id}</p>
        </div></div>
        <OrderStatusBadge status={order.status} />
      </div>
      <ul className="mt-5 divide-y divide-primary/10 border-t border-primary/10">
        {order.items.map((item, index) => <li key={`${item.product_id}-${item.sku_id ?? ''}-${index}`} className="flex justify-between gap-3 py-3 text-sm">
          <div><p className="font-medium text-text">{item.name}</p>{item.variation && <p className="text-xs text-text/60">{item.variation}</p>}<p className="text-xs text-text/60">{item.quantity} × {money(item.unit_price_in_cents)}</p></div>
          <span className="shrink-0 font-semibold">{money(item.subtotal)}</span>
        </li>)}
      </ul>
      <dl className="grid grid-cols-2 gap-3 border-t border-primary/10 pt-4 text-sm">
        <div><dt className="text-text/60">Produtos</dt><dd>{money(order.products_amount)}</dd></div>
        <div><dt className="text-text/60">Frete desta loja</dt><dd>{money(order.shipping_amount)}</dd></div>
      </dl>
      {addresses[order.id] && <div className="grid gap-4 border-t border-primary/10 pt-4 text-sm sm:grid-cols-2">
        <div><h3 className="mb-1 font-semibold">Endereço de envio</h3><address className="not-italic text-text/70">
          {addresses[order.id]!.origin.street}, {addresses[order.id]!.origin.number} · {addresses[order.id]!.origin.neighborhood}<br />
          {addresses[order.id]!.origin.city} / {addresses[order.id]!.origin.state} · CEP {addresses[order.id]!.origin.postal_code}
        </address></div>
        <div><h3 className="mb-1 font-semibold">Endereço de entrega</h3><address className="not-italic text-text/70">
          {addresses[order.id]!.destination.street}, {addresses[order.id]!.destination.number} · {addresses[order.id]!.destination.neighborhood}<br />
          {addresses[order.id]!.destination.city} / {addresses[order.id]!.destination.state} · CEP {addresses[order.id]!.destination.postal_code}
        </address></div>
      </div>}
      <div className="mt-4 flex items-start gap-2 border-t border-primary/10 pt-4 text-sm"><Truck size={17} className="mt-0.5 shrink-0 text-primary" />
        <span>{shipments[order.id] ? `Envio: ${shipmentStatusLabel[shipments[order.id]!.status]}` : 'Informações de envio ainda indisponíveis.'}</span>
      </div>
    </section>)}
  </main>
}
