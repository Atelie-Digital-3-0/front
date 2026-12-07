import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { stores } from '../../../services/stores'

const STATIC_TABS = [
  { label: 'Dashboard', path: '/artisan/dashboard' },
  { label: 'Produtos',  path: '/artisan/products' },
  { label: 'Pedidos',   path: '/artisan/orders' },
  { label: 'Carteira',  path: '/artisan/wallet' },
]

export function DashboardTabs() {
  const { pathname } = useLocation()
  const [storeId, setStoreId] = useState('')

  useEffect(() => {
    let active = true
    stores.mine().then(store => { if (active) setStoreId(store.id) }).catch(() => {})
    return () => { active = false }
  }, [])

  const tabs = [
    STATIC_TABS[0],
    ...(storeId ? [{ label: 'Sua Loja', path: `/artisan/store/profile/${storeId}` }] : []),
    ...STATIC_TABS.slice(1),
  ]

  return (
    <div className="flex items-center gap-2 flex-wrap justify-center">
      {tabs.map(tab => (
        <Link
          key={tab.path}
          to={tab.path}
          className={`
            px-5 py-2 rounded-full text-sm font-medium transition-colors border
            ${pathname === tab.path || (tab.label === 'Sua Loja' && pathname.startsWith('/artisan/store/'))
              ? 'border-primary text-primary shadow-md'
              : 'border-transparent text-text/60 hover:text-primary hover:border-primary/30 '
            }
          `}
        >
          {tab.label}
        </Link>
      ))}
    </div>
  )
}
