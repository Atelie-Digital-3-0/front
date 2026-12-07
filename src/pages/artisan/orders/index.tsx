import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search } from 'lucide-react'
import { Table } from '../../../components/ui/Table'
import { Pagination } from '../../../components/ui/Pagination'
import { DashboardTabs } from '../components/DashboardTabs'
import { orders, type Order as OrderResponse, type OrderStatus, type ShipmentStatus } from '../../../services/orders'
import { ApiError } from '../../../services/api'
import { orderStatusLabel, shipmentStatusLabel } from '../../../services/statusLabels'

type Order = {
  id: string
  customer: string | null
  status: OrderResponse['status']
  shipping: ShipmentStatus | 'INDEFINIDO'
  total: number
}

const STATUS_STYLES = {
  PENDING: 'bg-warning/10 text-warning',
  PAID: 'bg-success/10 text-success',
  PROCESSING: 'bg-primary/10 text-primary',
  SHIPPED: 'bg-secondary/10 text-secondary',
  DELIVERED: 'bg-success/10 text-success',
  EXPIRED: 'bg-warning/10 text-warning',
  REFUSED: 'bg-danger/10 text-danger',
  CANCELLED: 'bg-danger/10 text-danger',
}

const SHIPPING_STYLES = {
  PENDING: 'bg-warning/10 text-warning',
  LABEL_REQUESTED: 'bg-warning/10 text-warning',
  LABEL_PURCHASED: 'bg-secondary/10 text-secondary',
  LABEL_GENERATED: 'bg-secondary/10 text-secondary',
  SHIPPED: 'bg-secondary/10 text-secondary',
  DELIVERED: 'bg-success/10 text-success',
  CANCELLED: 'bg-danger/10 text-danger',
  INDEFINIDO: 'bg-surface text-text/50',
}

const COLUMNS = (navigate: ReturnType<typeof useNavigate>, onConfirmDropOff: (id: string) => void, busyId: string | null) => [
  {
    key: 'order',
    label: 'Pedido',
    render: (row: Order) => (
      <div>
        <p className="font-semibold text-primary">{row.id}</p>
      </div>
    ),
  },
  {
    key: 'customer',
    label: 'Cliente',
    render: (row: Order) => (
      <div>
        <p className="font-medium">{row.customer || 'Cliente indisponível'}</p>
      </div>
    ),
  },
  {
    key: 'status',
    label: 'Status',
    render: (row: Order) => (
      <span className={`text-xs font-semibold px-3 py-1 rounded-full ${STATUS_STYLES[row.status]}`}>
        {orderStatusLabel[row.status]}
      </span>
    ),
  },
  {
    key: 'shipping',
    label: 'Envio',
    render: (row: Order) => (
      <span className={`text-xs font-semibold px-3 py-1 rounded-full ${SHIPPING_STYLES[row.shipping]}`}>
        {row.shipping === 'INDEFINIDO' ? 'Indisponível' : shipmentStatusLabel[row.shipping]}
      </span>
    ),
  },
  {
    key: 'total',
    label: 'Total',
    render: (row: Order) => (
      <span className="font-semibold">
        R$ {(row.total / 100).toFixed(2).replace('.', ',')}
      </span>
    ),
  },
  {
    key: 'actions',
    label: 'Ações',
    render: (row: Order) => (
      <div className="flex flex-wrap items-center gap-3">
        <button
          onClick={() => navigate(`/artisan/orders/${row.id}`)}
          aria-label="Ver detalhes"
          className="flex items-center gap-1 text-primary hover:underline cursor-pointer"
        >
          <Search size={16} /> Detalhes
        </button>
        {['PAID', 'PROCESSING'].includes(row.status) && row.shipping === 'LABEL_GENERATED' &&
          <button type="button" onClick={() => onConfirmDropOff(row.id)} disabled={busyId !== null}
            className="rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-white disabled:opacity-50 cursor-pointer">
            {busyId === row.id ? 'Confirmando...' : 'Confirmar entrega no centro de distribuição'}
          </button>}
      </div>
    ),
  },
]

const ITEMS_PER_PAGE = 10

export function ArtisanOrders() {
  const navigate = useNavigate()
  const [page, setPage] = useState(1)
  const [items, setItems] = useState<Order[]>([])
  const [status, setStatus] = useState<OrderStatus | ''>('')
  const [totalPages, setTotalPages] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [dropOffBusyId, setDropOffBusyId] = useState<string | null>(null)
  const [refreshKey, setRefreshKey] = useState(0)

  async function confirmDropOff(id: string) {
    if (dropOffBusyId) return
    setDropOffBusyId(id)
    setError('')
    try {
      const shipment = await orders.artisans.confirmDropOff(id)
      setItems(current => current.map(row => row.id === id
        ? { ...row, status: 'SHIPPED', shipping: shipment.status } : row))
      setRefreshKey(current => current + 1)
    } catch {
      setError('Não foi possível confirmar a entrega no centro de distribuição. Verifique a etiqueta do pedido.')
    } finally { setDropOffBusyId(null) }
  }

  useEffect(() => {
    let active = true
    async function load() {
      setLoading(true)
      setError('')
      try {
        const result = await orders.artisans.list(page - 1, ITEMS_PER_PAGE, status || undefined)
        const rows = await Promise.all(result.content.map(async order => {
          let shipping: Order['shipping'] = 'INDEFINIDO'
          try { shipping = (await orders.artisans.shipment(order.id)).status } catch { /* Estado indisponível. */ }
          return { id: order.id, customer: order.customer_name, status: order.status, shipping, total: order.total_amount }
        }))
        if (active) { setItems(rows); setTotalPages(Math.max(1, result.total_pages)) }
      } catch (cause) {
        if (active) {
          setItems([])
          setError(cause instanceof ApiError
            ? cause.status === 404
              ? 'Sua loja não foi encontrada. Confira o cadastro da loja.'
              : `Não foi possível carregar os pedidos da loja. ${cause.message}`
            : 'Não foi possível conectar ao serviço de pedidos. Tente novamente.')
        }
      }
      finally { if (active) setLoading(false) }
    }
    void load()
    return () => { active = false }
  }, [page, status, refreshKey])

  return (
    <div className="flex flex-col gap-6">
      <DashboardTabs />
      <label className="flex items-center gap-2 text-sm text-text">Status
        <select value={status} onChange={event => { setStatus(event.target.value as OrderStatus | ''); setPage(1) }} className="rounded-lg border border-primary/20 bg-card px-3 py-2">
          <option value="">Todos</option>
          {(Object.keys(STATUS_STYLES) as OrderStatus[]).map(value => <option key={value} value={value}>{orderStatusLabel[value]}</option>)}
        </select>
      </label>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      {loading && <p className="text-sm text-text/60">Carregando pedidos...</p>}

      <Table
        columns={COLUMNS(navigate, id => void confirmDropOff(id), dropOffBusyId)}
        data={items}
        emptyMessage="Nenhum pedido encontrado"
      />

      <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />
    </div>
  )
}
