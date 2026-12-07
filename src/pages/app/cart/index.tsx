import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ShoppingCart } from 'lucide-react'
import { Button } from '../../../components/ui/Button'
import { CartProductCard } from './components/CartProductCard'
import { carts, type Cart, type CartItemDisplay } from '../../../services/carts'
import { products } from '../../../services/products'
import { stores } from '../../../services/stores'
import { ApiError } from '../../../services/api'
import {OrderSummary} from './components/OrderSummary'
import { useToast } from '../../../providers/toastContext'

export function CartPage() {
  const navigate = useNavigate()
  const notify = useToast()
  const [cart, setCart] = useState<Cart | null>(null)
  const [items, setItems] = useState<CartItemDisplay[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function reload() {
    const current = await carts.get()
    const detailed = await Promise.all(current.items.map(async item => {
      const [product, store] = await Promise.all([products.get(item.product_id), stores.get(item.store_id)])
      const variation = product.variations.find(value => value.id === item.product_variant_id)
      return { ...item, name: product.name, description: product.description,
        shopName: store.name, image: variation?.images[0]?.url ?? null }
    }))
    setCart(current); setItems(detailed)
  }

  useEffect(() => {
    let active = true
    carts.get().then(async current => {
      const detailed = await Promise.all(current.items.map(async item => {
        const [product, store] = await Promise.all([products.get(item.product_id), stores.get(item.store_id)])
        const variation = product.variations.find(value => value.id === item.product_variant_id)
        return { ...item, name: product.name, description: product.description,
          shopName: store.name, image: variation?.images[0]?.url ?? null }
      }))
      if (active) { setCart(current); setItems(detailed) }
    }).catch(() => { if (active) setError('Não foi possível carregar o carrinho.') })
    return () => { active = false }
  }, [])

  async function change(variantId: string, quantity: number | null) {
    if (busy) return
    setBusy(true)
    try {
      if (quantity === null) await carts.remove(variantId)
      else await carts.setQuantity(variantId, quantity)
      await reload()
      if (quantity === null) notify('success', 'Produto removido do carrinho.')
    } catch (caught) {
      notify('error', caught instanceof ApiError ? caught.message : 'Não foi possível atualizar o carrinho.')
    } finally { setBusy(false) }
  }

  const handleRemove = (variantId: string) => { void change(variantId, null) }
  const handleQuantityChange = (variantId: string, quantity: number) => { void change(variantId, quantity) }
  const subtotal = cart?.total_price ?? 0
  const canCheckout = items.length > 0 && items.every(item => item.status === 'AVAILABLE')

  if (!cart && !error) return <p className="text-sm text-text/60">Carregando carrinho...</p>
  if (error && !cart) return <p role="alert" className="text-sm text-danger">{error}</p>

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-4 text-center px-4">
        <ShoppingCart size={48} className="text-primary/20" />
        <p className="text-lg font-semibold text-text">Seu carrinho está vazio</p>
        <p className="text-sm text-text/50">Explore os produtos e adicione ao carrinho</p>
        <Button onClick={() => navigate('/')}>Ver produtos</Button>
      </div>
    )
  }

  return (
    <div className="flex flex-col lg:flex-row gap-4 lg:gap-6 items-start w-full">

      {/* Lista */}
      <div className="flex-1 min-w-0 bg-card rounded-2xl p-4 lg:p-6 w-full lg:w-auto">
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        {cart?.removed_items.length ? <p className="text-sm text-warning">{cart.removed_items.length} item(ns) indisponível(is) foram removidos do carrinho.</p> : null}
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl lg:text-2xl font-bold">Meu Carrinho</h2>
          <span className="text-sm text-text/50">{items.length} {items.length === 1 ? 'item' : 'itens'}</span>
        </div>

        {items.map(item => (
          <CartProductCard
            key={item.product_variant_id}
            item={item}
            onRemove={handleRemove}
            onQuantityChange={handleQuantityChange}
          />
        ))}
      </div>

      
      <div className="w-full lg:w-auto lg:min-w-[350px]">
        <OrderSummary
          subtotal={subtotal}
          shipping={null}
          onContinue={() => { if (canCheckout && !busy) navigate('/checkout/shipping'); else notify('warning', 'Revise os itens com preço alterado ou estoque insuficiente antes de continuar.') }}
          onAddProducts={() => navigate('/')}
        />
      </div>

    </div>
  )
}
