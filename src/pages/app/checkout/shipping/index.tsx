import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Home } from 'lucide-react'
import { Button } from '../../../../components/ui/Button'
import { OrderSummary } from '../../../app/cart/components/OrderSummary'
import { accounts, type AddressResponse } from '../../../../services/accounts'
import { carts, type Cart } from '../../../../services/carts'
import { checkouts, type ShippingOption, type CheckoutItem } from '../../../../services/checkouts'
import { ApiError } from '../../../../services/api'
import { friendlyError } from '../../../../services/errorMessages'


export function ShippingPage() {
  const navigate = useNavigate()
  const [addresses, setAddresses] = useState<AddressResponse[]>([])
  const [cart, setCart] = useState<Cart | null>(null)
  const [selectedAddress, setSelectedAddress] = useState('')
  const [shippingOptions, setShippingOptions] = useState<ShippingOption[]>([])
  const [selectedShipping, setSelectedShipping] = useState<Record<string, string>>({})
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const idempotencyKey = useRef(crypto.randomUUID())

  useEffect(() => {
    let active = true
    Promise.all([accounts.addresses(0, 100), carts.get()]).then(([result, current]) => {
      if (!active) return
      setAddresses(result.content)
      setCart(current)
      setSelectedAddress(result.content.find(address => address.main)?.id ?? result.content[0]?.id ?? '')
    }).catch(() => { if (active) setError('Não foi possível carregar endereços ou carrinho.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (!selectedAddress || !cart?.items.length || cart.items.some(item => item.status !== 'AVAILABLE')) return
    let active = true
    const items: CheckoutItem[] = cart.items.map(item => ({ product_id: item.product_id, sku_id: item.product_variant_id, quantity: item.quantity }))
    checkouts.quote(selectedAddress, items).then(options => {
      if (active) { setShippingOptions(options); setError('') }
    }).catch(caught => {
      if (active) setError(caught instanceof ApiError ? caught.message : 'Não foi possível cotar o frete.')
    })
    return () => { active = false }
  }, [selectedAddress, cart])

  const stores = [...new Set(cart?.items.map(item => item.store_id) ?? [])]
  const selectedOptions = stores.map(storeId => shippingOptions.find(option => option.store_id === storeId && option.quote_id === selectedShipping[storeId]))
  const shippingPrice = selectedOptions.every(Boolean)
    ? selectedOptions.reduce((sum, option) => sum + (option?.price_in_cents ?? 0), 0) / 100 : null

  async function handleFinalizarCompra() {
    if (!cart || !selectedAddress || selectedOptions.some(option => !option) || submitting) {
      setError('Selecione uma opção de frete para cada loja.')
      return
    }
    setSubmitting(true); setError('')
    try {
      const request = {
        address_id: selectedAddress,
        items: cart.items.map(item => ({ product_id: item.product_id, sku_id: item.product_variant_id, quantity: item.quantity })),
        shipping_selections: selectedOptions.map(option => ({
          store_id: option!.store_id,
          quote_id: option!.quote_id,
          service_id: option!.service_id,
        })),
      }
      const result = await checkouts.create(request, idempotencyKey.current)
      navigate(`/checkout/payment/${encodeURIComponent(result.data.checkout_id)}`, {
        state: { checkout: result.data, total: (cart.total_price + (shippingPrice ?? 0)) },
      })
    } catch (caught) {
      setError(friendlyError(caught, 'Não foi possível criar o checkout. Confira os dados e tente novamente.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex flex-col lg:flex-row gap-4 lg:gap-6 items-start w-full px-4 lg:px-0">

      <div className="flex-1 flex flex-col gap-4 w-full">
        <h2 className="text-xl lg:text-2xl font-bold">Opções de Entrega</h2>

        <div className="bg-card rounded-2xl p-4 lg:p-6 flex flex-col gap-4">
          <h3 className="text-center font-semibold text-text/90 text-lg lg:text-xl">
            Selecione o Endereço
          </h3>

          <div className="flex flex-col gap-3">
            {addresses.map(address => (
              <label
                key={address.id}
                className={`
                  flex items-start gap-3 p-3 lg:p-4 rounded-xl border-2 cursor-pointer transition-colors
                  ${selectedAddress === address.id
                    ? 'border-primary bg-primary/5'
                    : 'border-primary/10 hover:border-primary/30'
                  }
                `}
              >
                <input
                  type="radio"
                  name="address"
                  value={address.id}
                  checked={selectedAddress === address.id}
                  onChange={() => { setSelectedAddress(address.id); setShippingOptions([]); setSelectedShipping({}) }}
                  className="accent-primary mt-0.5"
                />
                <div className="flex flex-col gap-0.5 flex-1 min-w-0">
                  {address.main && (
                    <span className="text-xs bg-warning/20 text-warning font-semibold px-2 py-0.5 rounded-full w-fit">
                      Casa
                    </span>
                  )}
                  <div className="flex items-center gap-1.5 text-sm text-text mt-1">
                    <Home size={14} className="text-primary shrink-0" />
                    <span className="break-words">{address.street}, {address.number}</span>
                  </div>
                  <p className="text-xs text-text/60 ml-5">
                    {address.neighborhood}
                  </p>
                  <p className="text-xs text-text/60 ml-5">
                    {address.city}, {address.state} - {address.zip_code}
                  </p>
                </div>
              </label>
            ))}
          </div>
          <div className='flex justify-start'>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => navigate('/profile/address')}
                className="w-full sm:w-auto"
              >
                Adicionar Novo Endereço
              </Button>

          </div>
        </div>

        <div className="bg-card rounded-2xl p-4 lg:p-6 flex flex-col gap-4">
          <h3 className="text-center font-semibold text-text/90 text-lg lg:text-xl">
            Selecione o Frete
          </h3>

          <div className="flex flex-col gap-3">
            {shippingOptions.map(option => (
              <label
                key={option.quote_id}
                className={`
                  flex items-start gap-3 p-3 lg:p-4 rounded-xl border-2 cursor-pointer transition-colors
                  ${selectedShipping[option.store_id] === option.quote_id
                    ? 'border-primary bg-primary/5'
                    : 'border-primary/10 hover:border-primary/30'
                  }
                `}
              >
                <input
                  type="radio"
                  name={`shipping-${option.store_id}`}
                  value={option.quote_id}
                  checked={selectedShipping[option.store_id] === option.quote_id}
                  onChange={() => setSelectedShipping(previous => ({ ...previous, [option.store_id]: option.quote_id }))}
                  className="accent-primary mt-0.5"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-text truncate">{option.carrier} — {option.service_id}</p>
                    <span className={`${option.price_in_cents === 0 ? 'text-success' : 'text-text'} text-sm font-semibold whitespace-nowrap`}>
                      {option.price_in_cents === 0
                        ? 'Grátis'
                        : `R$ ${(option.price_in_cents / 100).toFixed(2).replace('.', ',')}`
                      }
                    </span>
                  </div>
                  <p className="text-xs text-text/50 mt-0.5">
                    Prazo informado: {option.delivery_days} dias. Loja {option.store_id.slice(0, 8)}.
                  </p>
                </div>
              </label>
            ))}
          </div>
        </div>
      </div>

      <div className="w-full lg:w-auto lg:min-w-[350px]">
        <OrderSummary
          subtotal={cart?.total_price ?? 0}
          shipping={shippingPrice}
          onContinue={handleFinalizarCompra}
          onAddProducts={() => navigate('/')}
        />
        {loading && <p className="text-sm text-text/60">Carregando opções...</p>}
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      </div>

    </div>
  )
}
