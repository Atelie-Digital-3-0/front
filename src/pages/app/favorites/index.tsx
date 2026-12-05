import { useEffect, useState } from 'react'
import { Heart } from 'lucide-react'
import { ProductCard } from '../../../components/ui/ProductCard'
import { favorites } from '../../../services/favorites'
import type { Product } from '../../../services/products'

export function Favorites() {
  const [items, setItems] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    favorites.list().then(async result => {
      const ids = result.favorites.map(item => item.product_id)
      const response = ids.length ? await favorites.products(ids) : { products: [] }
      if (active) setItems(response.products)
    }).catch(() => { if (active) setError('Não foi possível carregar os favoritos.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center gap-2 justify-between">
        <div className='flex items-center gap-2'> 
          <Heart size={22} className="text-primary" fill="currentColor" />
          <h2 className="text-2xl">Meus Favoritos</h2>
        </div>
        <span className="text-sm text-text/50">({items.length} produtos)</span>
      </div>

      {loading && <p className="text-sm text-text/60">Carregando favoritos...</p>}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      {!loading && !error && items.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 gap-3 text-center">
          <Heart size={48} className="text-primary/20" />
          <p className="text-lg font-semibold text-text">Nenhum favorito ainda</p>
          <p className="text-sm text-text/50">
            Explore os produtos e salve os que você mais gostou
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {items.map(product => (
            <ProductCard
              key={product.id}
              product={product}
              onRemoveFavorite={() => setItems(previous => previous.filter(item => item.id !== product.id))}
            />
          ))}
        </div>
      )}
    </div>
  )
}
