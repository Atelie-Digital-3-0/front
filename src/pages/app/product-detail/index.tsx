import { Heart, Minus, Plus, Store } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Button } from '../../../components/ui/Button'
import { ProductGallery } from './components/ProductGallery'
import { ReviewList } from './components/ReviewList'
import { RelatedProducts } from './components/RelatedProducts'
import { products, type Product, type ProductImage, type ProductVariation } from '../../../services/products'
import { stores } from '../../../services/stores'
import { carts } from '../../../services/carts'
import { favorites } from '../../../services/favorites'
import { useRequireCompleteAccount } from '../../../hooks/useRequireCompleteAccount'
import { useToast } from '../../../providers/toastContext'
import { isAccountIncompleteError } from '../../../services/api'

function firstImage(variation: ProductVariation): ProductImage | null {
  return [...variation.images].sort((left, right) => left.display_order - right.display_order)[0] ?? null
}

function initialVariation(product: Product): ProductVariation | null {
  return product.variations.find(variation => variation.primary) ?? product.variations[0] ?? null
}

export function ProductDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const requireCompleteAccount = useRequireCompleteAccount()
  const notify = useToast()
  const [product, setProduct] = useState<Product | null>(null)
  const [shopName, setShopName] = useState('')
  const [selectedVariation, setSelectedVariation] = useState<ProductVariation | null>(null)
  const [selectedImage, setSelectedImage] = useState<ProductImage | null>(null)
  const [quantity, setQuantity] = useState(1)
  const [favorite, setFavorite] = useState(false)
  const [loading, setLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!id) return

    let active = true
    products.get(id)
      .then(async loaded => {
        if (!active) return
        const variation = initialVariation(loaded)
        setProduct(loaded)
        setSelectedVariation(variation)
        setSelectedImage(variation ? firstImage(variation) : null)
        setFavorite(loaded.is_favorite === true)
        try {
          const store = await stores.get(loaded.store_id)
          if (active) setShopName(store.name)
        } catch {
          // O produto continua disponível mesmo se os dados públicos da loja falharem.
        }
      })
      .catch(() => { if (active) setError('Não foi possível carregar o produto.') })
      .finally(() => { if (active) setLoading(false) })

    return () => { active = false }
  }, [id])

  function selectVariation(variation: ProductVariation) {
    setSelectedVariation(variation)
    setSelectedImage(firstImage(variation))
    setQuantity(1)
  }

  async function addToCart(goToCart = false) {
    if (!selectedVariation || !(await requireCompleteAccount())) return
    setActionLoading(true)
    try {
      await carts.add(selectedVariation.id, quantity)
      if (goToCart) navigate('/cart')
      else notify('success', 'Produto adicionado ao carrinho.')
    } catch (caught) {
      if (!isAccountIncompleteError(caught)) notify('error', 'Não foi possível adicionar o produto ao carrinho.')
    } finally {
      setActionLoading(false)
    }
  }

  async function toggleFavorite() {
    if (!product || !(await requireCompleteAccount())) return
    setActionLoading(true)
    try {
      if (favorite) await favorites.remove(product.id)
      else await favorites.add(product.id)
      setFavorite(current => !current)
      notify('success', favorite ? 'Produto removido dos favoritos.' : 'Produto salvo nos favoritos.')
    } catch (caught) {
      if (!isAccountIncompleteError(caught)) notify('error', 'Não foi possível atualizar os favoritos.')
    } finally {
      setActionLoading(false)
    }
  }

  if (!id) return <p role="alert" className="text-sm text-danger">Produto inválido.</p>
  if (loading) return <p className="text-sm text-text/50">Carregando produto...</p>
  if (error || !product) return <p role="alert" className="text-sm text-danger">{error || 'Produto não encontrado.'}</p>
  if (!selectedVariation) return <p role="alert" className="text-sm text-danger">Produto sem variações disponíveis.</p>

  const outOfStock = selectedVariation.stock < 1

  return (
    <div className="flex flex-col gap-12">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
        <ProductGallery images={selectedVariation.images} selected={selectedImage} onSelect={setSelectedImage} />

        <div className="flex min-w-0 flex-col gap-5">
          <Link to={`/stores/${encodeURIComponent(product.store_id)}`} className="flex min-w-0 items-start gap-1.5 break-words text-primary text-sm hover:underline w-fit max-w-full">
            <Store size={14} />
            <span className="min-w-0 font-semibold uppercase tracking-wide break-words">Visitar loja: {shopName || 'Ateliê'}</span>
          </Link>

          <h1 className="font-title text-3xl text-text leading-snug break-words [overflow-wrap:anywhere]">
            {product.name}
            {selectedVariation.color && <span className="text-primary"> — {selectedVariation.color}</span>}
          </h1>

          <p className="text-sm text-text/70 leading-relaxed whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{product.description || 'Produto artesanal.'}</p>

          <div className="flex flex-col gap-2">
            <p className="text-sm text-text/70 break-words [overflow-wrap:anywhere]">Variação: <span className="font-semibold text-text">{selectedVariation.color || selectedVariation.size || selectedVariation.sku || 'Padrão'}</span></p>
            <div className="flex gap-2 flex-wrap">
              {product.variations.map(variation => {
                const image = firstImage(variation)
                return (
                  <button
                    key={variation.id}
                    onClick={() => selectVariation(variation)}
                    className={`flex flex-col items-center gap-1.5 p-2 rounded-xl border-2 transition-colors min-w-20 ${selectedVariation.id === variation.id ? 'border-primary' : 'border-surface hover:border-primary/40'}`}
                  >
                    <div className="w-12 h-12 rounded-lg overflow-hidden bg-surface">
                      {image && <img src={image.url} alt="" className="w-full h-full object-cover" />}
                    </div>
                    <span className="max-w-32 break-words text-xs text-text/70 [overflow-wrap:anywhere]">{variation.color || variation.size || 'Padrão'}</span>
                  </button>
                )
              })}
            </div>
          </div>

          <div className="bg-card rounded-2xl p-5 flex flex-col gap-4">
            <span className="text-3xl font-bold text-text">R$ {selectedVariation.price.toFixed(2).replace('.', ',')}</span>

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="text-sm text-text/70">Quantidade</span>
                <div className="flex items-center gap-2 bg-surface rounded-xl px-3 py-1.5">
                  <button onClick={() => setQuantity(current => Math.max(1, current - 1))} aria-label="Diminuir quantidade"><Minus size={14} /></button>
                  <span className="text-sm font-semibold w-5 text-center">{quantity}</span>
                  <button onClick={() => setQuantity(current => Math.min(selectedVariation.stock, current + 1))} aria-label="Aumentar quantidade"><Plus size={14} /></button>
                </div>
              </div>
              <span className="text-xs text-text/50">{selectedVariation.stock} disponíveis</span>
            </div>

            <div className="flex gap-3">
              <Button variant="warning" fullWidth disabled={actionLoading || outOfStock} onClick={() => void addToCart()}>
                {outOfStock ? 'Sem estoque' : actionLoading ? 'Adicionando...' : 'Adicionar ao carrinho'}
              </Button>
              <Button variant="success" fullWidth disabled={actionLoading || outOfStock} onClick={() => void addToCart(true)}>Comprar agora</Button>
            </div>

            <button
              className="flex items-center gap-1.5 text-sm text-text/60 hover:text-primary transition-colors w-fit"
              disabled={actionLoading}
              onClick={() => void toggleFavorite()}
            >
              <Heart size={15} fill={favorite ? 'currentColor' : 'none'} />
              {favorite ? 'Remover dos favoritos' : 'Salvar nos favoritos'}
            </button>
          </div>
        </div>
      </div>

      <ReviewList productId={product.id} variationId={selectedVariation.id}
        variant={[selectedVariation.color, selectedVariation.size].filter(Boolean).join(' / ') || selectedVariation.sku} />
      <RelatedProducts currentProductId={product.id} />
    </div>
  )
}
