import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { FileText, Package, Store, Truck } from 'lucide-react'
import { OrderStatusBadge } from '../../../../components/ui/OrderStatusBadge'
import { orders, type ShippingAddresses, type Label, type Order, type PurchaseItem, type Shipment } from '../../../../services/orders'
import { useToast } from '../../../../providers/toastContext'
import { shipmentStatusLabel } from '../../../../services/statusLabels'

function money(cents: number): string {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100)
}

export function OrderDetailPage({ audience = 'customer' }: { audience?: 'customer' | 'artisans' }) {
  const navigate = useNavigate()
  const notify = useToast()
  const { orderId } = useParams()
  const [order, setOrder] = useState<Order | null>(null)
  const [shipment, setShipment] = useState<Shipment | null>(null)
  const [items, setItems] = useState<PurchaseItem[]>([])
  const [addresses, setAddresses] = useState<ShippingAddresses | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [dropOffBusy, setDropOffBusy] = useState(false)
  const [labelEnabled, setLabelEnabled] = useState(false)
  const [label, setLabel] = useState<Label | null>(null)
  const [invoiceKey, setInvoiceKey] = useState('')
  const [stateRegister, setStateRegister] = useState('')
  const [labelBusy, setLabelBusy] = useState(false)
  const sandboxSimulation = import.meta.env.VITE_MELHORENVIO_SANDBOX_SIMULATION === 'true'

  useEffect(() => {
    if (!orderId) return
    let active = true

    Promise.all([
      orders[audience].get(orderId),
      orders[audience].shipment(orderId).catch(() => null),
    ])
      .then(([loadedOrder, loadedShipment]) => {
        if (!active) return
        if (audience === 'customer') {
          navigate(`/orders/purchases/${loadedOrder.checkout_id}`, { replace: true })
          return
        }
        setOrder(loadedOrder)
        setShipment(loadedShipment)
        if (audience === 'artisans') void orders.artisans.items(orderId).then(value => {
          if (active) setItems(value)
        }).catch(() => {})
        if (audience === 'artisans') void orders.artisans.addresses(orderId).then(value => {
          if (active) setAddresses(value)
        }).catch(() => {})
        if (audience === 'artisans') void orders.artisans.label(orderId).then(value => {
          if (active) { setLabelEnabled(true); setLabel(value) }
        }).catch(() => {})
      })
      .catch(() => { if (active) setError('Não foi possível carregar o pedido.') })
      .finally(() => { if (active) setLoading(false) })

    return () => { active = false }
  }, [orderId, audience, navigate])

  async function confirmDropOff() {
    if (!orderId || dropOffBusy) return
    setDropOffBusy(true)
    try {
      const updated = await orders.artisans.confirmDropOff(orderId)
      setShipment(updated)
      setOrder(current => current ? { ...current, status: 'SHIPPED' } : current)
      notify('success', 'Pacote entregue no centro de distribuição. A entrega foi iniciada.')
    } catch {
      notify('error', 'Não foi possível confirmar a entrega no centro de distribuição. Verifique o estado da etiqueta.')
    } finally { setDropOffBusy(false) }
  }

  async function createLabel() {
    if (!orderId || labelBusy) return
    if (!/^[0-9]{44}$/.test(invoiceKey) || !/^[A-Za-z0-9]{1,20}$/.test(stateRegister.trim())) {
      notify('warning', 'Informe a chave da NF-e com 44 dígitos e a inscrição estadual ou ISENTO.')
      return
    }
    setLabelBusy(true)
    try {
      const created = await orders.artisans.createLabel(orderId, invoiceKey, stateRegister.trim())
      setLabel(created)
      setShipment(current => current ? { ...current, status: created.status, actual_amount: created.actual_amount } : current)
      notify(created.status === 'LABEL_GENERATED' ? 'success' : 'warning',
        created.status === 'LABEL_GENERATED' ? 'Etiqueta gerada. Imprima antes de postar o pacote.'
          : 'A etiqueta foi solicitada. Verifique o estado antes de tentar novamente.')
    } catch {
      notify('error', 'Não foi possível concluir a etiqueta. Consulte o estado do envio antes de tentar novamente.')
      void orders.artisans.label(orderId).then(setLabel).catch(() => {})
      void orders.artisans.shipment(orderId).then(setShipment).catch(() => {})
    } finally { setLabelBusy(false) }
  }

  async function printLabel() {
    if (!orderId || labelBusy) return
    setLabelBusy(true)
    try { setLabel(await orders.artisans.printLabel(orderId)) }
    catch { notify('error', 'Não foi possível obter a impressão da etiqueta. Tente novamente em instantes.') }
    finally { setLabelBusy(false) }
  }

  async function reconcileLabel() {
    if (!orderId || labelBusy) return
    setLabelBusy(true)
    try {
      const updated = await orders.artisans.reconcileLabel(orderId)
      setLabel(updated)
      setShipment(current => current ? { ...current, status: updated.status, actual_amount: updated.actual_amount } : current)
      notify(updated.status === 'LABEL_GENERATED' ? 'success' : 'warning',
        updated.status === 'LABEL_GENERATED' ? 'Etiqueta confirmada. Obtenha o link de impressão.'
          : 'A etiqueta ainda está em processamento no Melhor Envio.')
    } catch { notify('error', 'Não foi possível verificar a etiqueta no Melhor Envio. Tente novamente mais tarde.') }
    finally { setLabelBusy(false) }
  }

  async function createSandboxLabel() {
    if (!orderId || labelBusy) return
    setLabelBusy(true)
    try {
      setShipment(await orders.artisans.createSandboxLabel(orderId))
      notify('success', 'Etiqueta de teste criada. Os estados de entrega serão simulados automaticamente.')
    } catch { notify('error', 'Não foi possível criar a etiqueta de teste.') }
    finally { setLabelBusy(false) }
  }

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

      {audience === 'artisans' && <section className="border-t border-primary/10 pt-5">
        <h2 className="mb-3 font-semibold">Valores e taxas</h2>
        <dl className="grid grid-cols-1 gap-2 text-sm">
          <div className="flex justify-between gap-3"><dt className="text-text/60">Comissão do Ateliê</dt><dd>{money(order.commission_amount)}</dd></div>
          <div className="flex justify-between gap-3"><dt className="text-text/60">Taxa AbacatePay {order.abacate_pay_fee_estimated ? '(estimada)' : '(confirmada)'}</dt><dd>{money(order.abacate_pay_fee_amount)}</dd></div>
          <div className="flex justify-between gap-3 border-t border-primary/10 pt-2 font-semibold"><dt>Líquido dos produtos para a loja</dt><dd>{money(order.products_amount - order.commission_amount)}</dd></div>
        </dl>
        <p className="mt-2 text-xs text-text/50">A taxa AbacatePay é rateada entre as lojas desta compra e compõe os custos da plataforma.</p>
      </section>}

      {audience === 'artisans' && items.length > 0 && <div className="border-t border-primary/10 pt-5">
        <h2 className="mb-3 font-semibold">Produtos deste pedido</h2>
        <ul className="divide-y divide-primary/10">
          {items.map((item, index) => <li key={`${item.product_id}-${item.sku_id ?? ''}-${index}`} className="flex justify-between gap-3 py-3 text-sm">
            <div><p className="font-medium">{item.name}</p>{item.variation && <p className="text-xs text-text/60">{item.variation}</p>}<p className="text-xs text-text/60">{item.quantity} × {money(item.unit_price_in_cents)}</p></div>
            <span className="shrink-0 font-semibold">{money(item.subtotal)}</span>
          </li>)}
        </ul>
      </div>}

      {addresses && <section className="border-t border-primary/10 pt-5 grid gap-4 sm:grid-cols-2">
        <div><h2 className="mb-2 font-semibold">Endereço de envio</h2><address className="text-sm not-italic leading-relaxed text-text/70 break-words">
          <span className="block">{addresses.origin.street}, {addresses.origin.number} · {addresses.origin.neighborhood}</span>
          <span className="block">{addresses.origin.city} / {addresses.origin.state} · CEP {addresses.origin.postal_code}</span>
        </address></div>
        <div><h2 className="mb-2 font-semibold">Endereço de entrega</h2><address className="text-sm not-italic leading-relaxed text-text/70 break-words">
          {order.customer_name && <span className="block font-medium text-text">{order.customer_name}</span>}
          <span className="block">{addresses.destination.street}, {addresses.destination.number} · {addresses.destination.neighborhood}</span>
          <span className="block">{addresses.destination.city} / {addresses.destination.state} · CEP {addresses.destination.postal_code}</span>
        </address></div>
      </section>}

      <div className="border-t border-primary/10 pt-5 flex items-start gap-2">
        <Truck size={16} className="text-primary mt-0.5" />
        {shipment ? (
          <div className="flex flex-col gap-1">
            <p className="text-sm font-semibold">Envio: {shipmentStatusLabel[shipment.status]}</p>
            <p className="text-xs text-text/50">Frete cotado: {money(shipment.quoted_amount)}</p>
            {shipment.actual_amount !== null && <p className="text-xs text-text/50">Frete efetivo: {money(shipment.actual_amount)}</p>}
            {shipment.actual_amount !== null && shipment.actual_amount > shipment.quoted_amount &&
              <p className="text-xs text-text/60">Diferença de {money(shipment.actual_amount - shipment.quoted_amount)} coberta pela plataforma.</p>}
          </div>
        ) : (
          <p className="text-sm text-text/50">Informações de envio ainda indisponíveis.</p>
        )}
      </div>
      {audience === 'artisans' && labelEnabled && order.status === 'PAID' && shipment?.status === 'PENDING' &&
        <div className="border-t border-primary/10 pt-5 flex flex-col gap-3">
          <h2 className="font-semibold">Gerar etiqueta de envio</h2>
          <p className="text-sm text-text/60">A compra da etiqueta usa a carteira configurada no Melhor Envio. Confira os dados fiscais antes de continuar.</p>
          <input aria-label="Chave da NF-e" placeholder="Chave da NF-e (44 dígitos)" inputMode="numeric" maxLength={44}
            value={invoiceKey} onChange={event => setInvoiceKey(event.target.value.replace(/\D/g, ''))}
            className="rounded-lg border border-primary/20 bg-surface px-3 py-2" />
          <input aria-label="Inscrição estadual" placeholder="Inscrição estadual ou ISENTO" maxLength={20}
            value={stateRegister} onChange={event => setStateRegister(event.target.value.toUpperCase())}
            className="rounded-lg border border-primary/20 bg-surface px-3 py-2" />
          <button type="button" onClick={() => void createLabel()} disabled={labelBusy}
            className="rounded-xl bg-primary px-4 py-3 text-white disabled:opacity-50">
            {labelBusy ? 'Gerando...' : 'Comprar e gerar etiqueta'}
          </button>
        </div>}
      {audience === 'artisans' && ['LABEL_GENERATED', 'SHIPPED', 'DELIVERED'].includes(shipment?.status ?? '') &&
        <section aria-label="Etiqueta de envio" className="border-t border-primary/10 pt-5 flex flex-col gap-3">
          <div className="flex items-center gap-2 text-primary">
            <FileText size={20} />
            <h2 className="font-semibold">{sandboxSimulation && !labelEnabled ? 'Etiqueta de teste' : 'Etiqueta de envio'}</h2>
          </div>
          {labelEnabled ? <>
            <p className="text-sm text-text/60">A etiqueta deste pedido está gerada e disponível para visualização e impressão.</p>
            {label?.print_url
              ? <>
                  <iframe src={label.print_url} title={`Etiqueta do pedido ${order.id}`}
                    className="h-[480px] w-full rounded-xl border border-primary/20 bg-surface" loading="lazy" />
                  <a href={label.print_url} target="_blank" rel="noopener noreferrer"
                    className="self-start rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-white hover:opacity-90">
                    Abrir e imprimir etiqueta
                  </a>
                </>
              : <button type="button" onClick={() => void printLabel()} disabled={labelBusy}
                  className="self-start rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-white disabled:opacity-50">
                  {labelBusy ? 'Obtendo etiqueta...' : 'Obter etiqueta para visualização'}
                </button>}
          </> : sandboxSimulation ?
            <div className="rounded-xl border-2 border-dashed border-primary/30 bg-surface p-4 flex flex-col gap-2">
              <span className="self-start rounded-full bg-warning/15 px-3 py-1 text-xs font-semibold text-warning">SIMULAÇÃO</span>
              <p className="text-sm font-semibold">Pedido {order.id}</p>
              {order.customer_name && <p className="text-sm">Destinatário: {order.customer_name}</p>}
              <p className="text-xs text-text/60">Esta etiqueta é apenas uma simulação e não possui arquivo para impressão ou validade para postagem.</p>
            </div>
            : <p className="text-sm text-text/60">Não foi possível carregar o arquivo da etiqueta. Atualize a página para tentar novamente.</p>}
        </section>}
      {audience === 'artisans' && labelEnabled && ['LABEL_REQUESTED', 'LABEL_PURCHASED'].includes(shipment?.status ?? '') &&
        <div className="border-t border-primary/10 pt-5 flex flex-col gap-2">
          <p className="text-sm text-warning">A etiqueta está em processamento. Verifique o estado antes de tentar outra compra.</p>
          <button type="button" onClick={() => void reconcileLabel()} disabled={labelBusy}
            className="self-start text-primary underline disabled:opacity-50">Verificar no Melhor Envio</button>
        </div>}
      {audience === 'artisans' && sandboxSimulation &&
        order.status === 'PAID' && shipment?.status === 'PENDING' && !labelEnabled &&
        <button type="button" onClick={() => void createSandboxLabel()} disabled={labelBusy}
          className="rounded-xl border border-primary px-4 py-3 text-primary disabled:opacity-50">Gerar etiqueta de teste</button>}
      {audience === 'artisans' && ['PAID', 'PROCESSING'].includes(order.status) &&
        <section className="border-t border-primary/10 pt-5 flex flex-col gap-3">
          <h2 className="font-semibold">Entrega no centro de distribuição</h2>
          {shipment?.status === 'LABEL_GENERATED' ? <>
            <p className="text-sm text-text/60">Após entregar o pacote, confirme a postagem para iniciar a etapa de transporte.</p>
            <button type="button" onClick={() => void confirmDropOff()} disabled={dropOffBusy}
              className="rounded-xl bg-primary px-4 py-3 text-white disabled:opacity-50">
              {dropOffBusy ? 'Confirmando...' : 'Confirmar entrega no centro de distribuição'}
            </button>
          </> : <p className="text-sm text-text/60">A confirmação fica disponível depois que a etiqueta de envio é gerada.</p>}
        </section>}
    </div>
  )
}
