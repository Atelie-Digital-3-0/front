import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search } from 'lucide-react'
import { Table } from '../../../components/ui/Table'
import { Pagination } from '../../../components/ui/Pagination'
import { DashboardTabs } from '../components/DashboardTabs'
import { orders, type Order as OrderResponse, type ShipmentStatus } from '../../../services/orders'

type Order = {
  id: string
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

const COLUMNS = (navigate: ReturnType<typeof useNavigate>) => [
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
    render: () => (
      <div>
        <p className="font-medium">Indisponível</p>
      </div>
    ),
  },
  {
    key: 'status',
    label: 'Status',
    render: (row: Order) => (
      <span className={`text-xs font-semibold px-3 py-1 rounded-full ${STATUS_STYLES[row.status]}`}>
        {row.status}
      </span>
    ),
  },
  {
    key: 'shipping',
    label: 'Envio',
    render: (row: Order) => (
      <span className={`text-xs font-semibold px-3 py-1 rounded-full ${SHIPPING_STYLES[row.shipping]}`}>
        {row.shipping}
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
      <button
        onClick={() => navigate(`/artisan/orders/${row.id}`)}
        aria-label="Ver detalhes"
        className="text-text/40 hover:text-primary transition-colors cursor-pointer"
      >
        <Search size={16} />
      </button>
    ),
  },
]

const ITEMS_PER_PAGE = 10

export function ArtisanOrders() {
  const navigate = useNavigate()
  const [page, setPage] = useState(1)
  const [items, setItems] = useState<Order[]>([])
  const [error, setError] = useState('')
  const totalPages = Math.max(1, Math.ceil(items.length / ITEMS_PER_PAGE))
  const paginated = items.slice((page - 1) * ITEMS_PER_PAGE, page * ITEMS_PER_PAGE)

  useEffect(() => {
    let active = true
    async function load() {
      try {
        const first = await orders.artisans.list(0, 100)
        const all = [...first.content]
        for (let index = 1; index < first.total_pages; index++) all.push(...(await orders.artisans.list(index, 100)).content)
        const rows = await Promise.all(all.map(async order => {
          let shipping: Order['shipping'] = 'INDEFINIDO'
          try { shipping = (await orders.artisans.shipment(order.id)).status } catch { /* Estado indisponível. */ }
          return { id: order.id, status: order.status, shipping, total: order.total_amount }
        }))
        if (active) setItems(rows)
      } catch { if (active) setError('Não foi possível carregar os pedidos da loja.') }
    }
    void load()
    return () => { active = false }
  }, [])

  return (
    <div className="flex flex-col gap-6">
      <DashboardTabs />
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}

      <Table
        columns={COLUMNS(navigate)}
        data={paginated}
        emptyMessage="Nenhum pedido encontrado"
      />

      <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />
    </div>
  )
}
