import { useEffect, useState } from 'react'
import { ProductCard } from '../../../../components/ui/ProductCard'
import { products, type Product } from '../../../../services/products'

export function RelatedProducts({ currentProductId }: { currentProductId: string }) {
  const [items, setItems] = useState<Product[]>([])

  useEffect(() => {
    let active = true
    products.search(new URLSearchParams({ page: '0', size: '5' }))
      .then(result => {
        if (active) setItems(result.content.filter(product => product.id !== currentProductId).slice(0, 4))
      })
      .catch(() => { if (active) setItems([]) })
    return () => { active = false }
  }, [currentProductId])

  if (items.length === 0) return null

  return (
    <section className="mt-12">
      <h2 className="text-2xl mb-6">Você também pode gostar</h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {items.map(product => <ProductCard key={product.id} product={product} />)}
      </div>
    </section>
  )
}
