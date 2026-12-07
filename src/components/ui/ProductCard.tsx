import { Stars } from './Stars'
import { FavoriteButton } from './FavoriteButton'
import {Button} from './Button'
import { Link } from 'react-router-dom'
import { useState } from 'react'
import { favorites } from '../../services/favorites'
import { carts } from '../../services/carts'
import { useRequireCompleteAccount } from '../../hooks/useRequireCompleteAccount'
import { isAccountIncompleteError } from '../../services/api'

type CardVariation = { id?: string | number; price: number; primary?: boolean; images: { url: string; is_primary?: boolean; display_order?: number }[] }
type CardProduct = {
  id: string | number; name: string; description: string | null; variations: CardVariation[]
  shopName?: string; rating?: number; reviewCount?: number; monthlySales?: string
  discount?: number; deliveryDate?: string; freeShipping?: boolean; fastDelivery?: boolean
  is_favorite?: boolean | null
}

function getPrimaryImage(variations: CardVariation[]): string | null {
  const ordered = [...variations].sort((a, b) => Number(Boolean(b.primary)) - Number(Boolean(a.primary)))
  for (const variation of ordered) {
    const primary = variation.images.find(img => img.is_primary || img.display_order === 0) ?? variation.images[0]
    if (primary) return primary.url
  }
  return null
}

function getLowestPrice(variations: CardVariation[]): number {
  return Math.min(...variations.map(v => v.price))
}

function getOriginalPrice(price: number, discount: number): string {
  return (price / (1 - discount / 100)).toFixed(2).replace('.', ',')
}

function formatPrice(price: number): string {
  return price.toFixed(2).replace('.', ',')
}

type ProductCardProps = {
  product: CardProduct
  onRemoveFavorite?: () => void 
}

export function ProductCard({ product, onRemoveFavorite }: ProductCardProps) {
  const requireCompleteAccount = useRequireCompleteAccount()
  const [adding, setAdding] = useState(false)
  const [actionError, setActionError] = useState('')
  const imageUrl = getPrimaryImage(product.variations)
  const price = getLowestPrice(product.variations)
  const badge = product.freeShipping
    ? 'Frete grátis'
    : product.fastDelivery
      ? 'Envio rápido'
      : null

  return (
    <div className="bg-card rounded-2xl overflow-hidden flex flex-col h-full">
    <Link to={`/product/${product.id}`} className="flex flex-col flex-1">
  
      {/* Imagem */}
      <div className="relative bg-surface aspect-square flex items-center justify-center">
        {badge && (
          <span className="absolute top-3 left-3 bg-secondary text-white text-xs font-medium px-3 py-1 rounded-full">
            {badge}
          </span>
        )}

        <div className="absolute top-3 right-3">
          <FavoriteButton 
            initialFavorite={product.is_favorite === true}
            onChange={async fav => {
              if (!(await requireCompleteAccount())) return false
              if (fav) await favorites.add(String(product.id))
              else { await favorites.remove(String(product.id)); onRemoveFavorite?.() }
              return true
            }}
          />
        </div>

        {imageUrl ? (
          <img
            src={imageUrl}
            alt={product.name}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-24 h-24 bg-primary/10 rounded-full" />
        )}
      </div>

      {/* Conteúdo */}
      <div className="flex flex-col gap-2 p-4 flex-1">

        {/* Nome */}
        <div>
          <p className="text-sm text-text/80">
            {product.shopName && (
              <span className="font-semibold text-text">{product.shopName} </span>
            )}
            {product.name}
          </p>
          <p className="text-xs text-text/50 mt-0.5 line-clamp-2">
            {product.description}
          </p>
        </div>

        {/* Avaliação */}
        {product.rating !== undefined && (
          <Stars rating={product.rating} reviewCount={product.reviewCount} />
        )}

        {/* Vendas no mês */}
        {product.monthlySales && (
          <p className="text-xs text-text/50">{product.monthlySales}</p>
        )}

        {/* Preço */}
        <div className="flex items-baseline gap-2 mt-auto">
          {product.discount && (
            <span className="text-xs font-semibold text-success">
              -{product.discount}%
            </span>
          )}
          <span className="text-base font-bold text-text">
            R$ {formatPrice(price)}
          </span>
          {product.discount && (
            <span className="text-xs text-text/40 line-through">
              R$ {getOriginalPrice(price, product.discount)}
            </span>
          )}
        </div>

        {/* Entrega */}
        {product.deliveryDate && (
          <p className="text-xs text-text/60">
            <span className="font-semibold">Entrega GRÁTIS:</span>{' '}
            {product.deliveryDate}
          </p>
        )}

      </div>
    </Link>
          {actionError && <p role="alert" className="px-4 text-xs text-danger">{actionError}</p>}
          <Button variant='secondary' className='Adicionar' disabled={adding || !product.variations.length} onClick={async () => {
            if (!(await requireCompleteAccount())) return
            const variation = product.variations.find(value => value.primary) ?? product.variations[0]
            if (!variation.id) { setActionError('Variação indisponível.'); return }
            setAdding(true); setActionError('')
            try { await carts.add(String(variation.id), 1) }
            catch (caught) { if (!isAccountIncompleteError(caught)) setActionError('Não foi possível adicionar ao carrinho.') }
            finally { setAdding(false) }
          }}>{adding ? 'Adicionando...' : 'Adicionar'}</Button>
    </div>
  )
}
