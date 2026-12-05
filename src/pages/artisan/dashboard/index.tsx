import { useEffect, useState } from 'react'
import { DollarSign, Package, Truck } from 'lucide-react'
import { MetricCard } from './components/MetricCard'
import { SalesChart } from './components/SalesChart'
import { RecentProducts } from './components/RecentProducts'
import { DashboardTabs } from '../components/DashboardTabs'
import { StoreLink } from './components/StoreLink'
import { stores } from '../../../services/stores'
import { products, type Product } from '../../../services/products'
import { orders, type Order } from '../../../services/orders'

function money(cents: number): string {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100)
}

export function Dashboard() {
  const [recentProducts, setRecentProducts] = useState<Product[]>([])
  const [allOrders, setAllOrders] = useState<Order[]>([])
  const [productCount, setProductCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    async function load() {
      try {
        const store = await stores.mine()
        const [productPage, firstOrders] = await Promise.all([
          products.byStore(store.id, 0, 5),
          orders.artisans.list(0, 100),
        ])
        const orderItems = [...firstOrders.content]
        for (let page = 1; page < firstOrders.total_pages; page++) {
          orderItems.push(...(await orders.artisans.list(page, 100)).content)
        }
        if (active) {
          setRecentProducts(productPage.content)
          setProductCount(productPage.total_elements)
          setAllOrders(orderItems)
        }
      } catch {
        if (active) setError('Não foi possível carregar os dados do dashboard.')
      } finally {
        if (active) setLoading(false)
      }
    }
    void load()
    return () => { active = false }
  }, [])

  const ongoing = allOrders.filter(order => ['PAID', 'PROCESSING', 'SHIPPED'].includes(order.status)).length
  const confirmedRevenue = allOrders
    .filter(order => ['PAID', 'PROCESSING', 'SHIPPED', 'DELIVERED'].includes(order.status))
    .reduce((sum, order) => sum + order.total_amount, 0)

  const metrics = [
    { label: 'Produtos ativos', value: productCount, icon: Package, iconBg: 'bg-secondary/10', iconColor: 'text-secondary' },
    { label: 'Pedidos em andamento', value: ongoing, icon: Truck, iconBg: 'bg-highlight/10', iconColor: 'text-highlight' },
    { label: 'Vendas confirmadas', value: money(confirmedRevenue), icon: DollarSign, iconBg: 'bg-success/10', iconColor: 'text-success' },
  ]

  return (
    <div className="flex flex-col gap-6">
      <DashboardTabs />
      <StoreLink />
      {loading && <p className="text-sm text-text/60">Carregando dashboard...</p>}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {metrics.map(metric => <MetricCard key={metric.label} {...metric} />)}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-6">
        <SalesChart orders={allOrders} />
        <RecentProducts products={recentProducts} />
      </div>
    </div>
  )
}
