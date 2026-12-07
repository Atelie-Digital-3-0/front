import { useState, useEffect } from 'react'
import { OrderStatusTabs, type OrderTabKey } from '../components/OrderStatusTabs'
import { OrderCard } from '../components/OrderCard'
import { Pagination } from '../../../../components/ui/Pagination'
import { orders, type Purchase } from '../../../../services/orders'
import { purchaseStatus } from '../../../../services/purchaseStatus'

const PAGE_SIZE = 10

export function OrdersListPage() {
  const [activeTab, setActiveTab] = useState<OrderTabKey>('ALL')
  const [allOrders, setAllOrders] = useState<Purchase[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [currentPage, setCurrentPage] = useState(1)

  useEffect(() => {
    let active = true
    async function fetchOrders() {
      try {
        const first = await orders.customer.purchases(0, 100)
        const rest: Purchase[] = []
        for (let page = 1; page < first.total_pages; page++) {
          rest.push(...(await orders.customer.purchases(page, 100)).content)
        }
        if (active) setAllOrders([...first.content, ...rest])
      } catch {
        if (active) setError('Não foi possível carregar os pedidos.')
      } finally {
        if (active) setLoading(false)
      }
    }
    void fetchOrders()
    return () => { active = false }
  }, [])

  const filtered = activeTab === 'ALL' ? allOrders : allOrders.filter(order => purchaseStatus(order) === activeTab)
  const totalItems = filtered.length
  const totalPages = Math.max(1, Math.ceil(totalItems / PAGE_SIZE))
  const visible = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)

  function handleTabChange(tab: OrderTabKey) {
    setActiveTab(tab)
    setCurrentPage(1)
  }

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <p className="text-sm text-text/50">Carregando pedidos...</p>
      </div>
    )
  }

  return (
    <div className="mx-auto flex flex-col gap-4 items-center">
      <div className="w-full max-w-3xl flex flex-col items-center gap-4">
        <OrderStatusTabs active={activeTab} onChange={handleTabChange} />
        
        <div className="w-full flex justify-end">
          <p className="text-md font-semibold text-text whitespace-nowrap">
            {totalItems} {totalItems === 1 ? 'Pedido' : 'Pedidos'}
          </p>
        </div>
      </div>

      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      {visible.length === 0 ? (
        <div className="bg-card rounded-2xl p-8 text-center w-full max-w-3xl">
          <p className="text-sm text-text/50">Nenhum pedido encontrado nessa categoria.</p>
        </div>
      ) : (
        <div className="w-full max-w-3xl flex flex-col gap-2 mb-8">
          {visible.map((order) => (
            <OrderCard key={order.id} order={order} />
          ))}
        </div>
      )}

      <Pagination
        currentPage={currentPage}
        totalPages={totalPages}
        onPageChange={setCurrentPage}
      />
    </div>
  )
}
