import { Link } from 'react-router-dom'
import type { Product } from '../../../../services/products'

function StockLabel({ stock }: { stock: number }) {
  if (stock === 0) return <span className="text-xs text-danger">Sem estoque</span>
  if (stock <= 5) return <span className="text-xs text-warning">{stock} em estoque</span>
  return <span className="text-xs text-success">{stock} em estoque</span>
}

export function RecentProducts({ products }: { products: Product[] }) {
  return (
    <div className="bg-card rounded-2xl p-6 flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h3 className="font-title text-lg text-primary">Produtos recentes</h3>
        <Link to="/artisan/products" className="text-xs text-primary font-semibold hover:underline">Ver todos</Link>
      </div>

      {products.length === 0 ? (
        <p className="text-sm text-text/50">Nenhum produto cadastrado.</p>
      ) : (
        <div className="flex flex-col gap-3">
          {products.map(product => {
            const primary = product.variations.find(variation => variation.primary) ?? product.variations[0]
            const image = primary?.images.slice().sort((a, b) => a.display_order - b.display_order)[0]?.url
            const price = primary?.price ?? 0
            const stock = product.variations.reduce((sum, variation) => sum + variation.stock, 0)
            return (
              <div key={product.id} className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-surface shrink-0 overflow-hidden">
                  {image ? <img src={image} alt={product.name} className="w-full h-full object-cover" /> : <div className="w-full h-full bg-primary/10" />}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-text truncate">{product.name}</p>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs text-text/60">R$ {price.toFixed(2).replace('.', ',')}</span>
                    <span className="text-text/30">•</span>
                    <StockLabel stock={stock} />
                  </div>
                </div>
                <span className="text-xs text-success border border-success/30 rounded-full px-2.5 py-0.5 shrink-0">Ativo</span>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
