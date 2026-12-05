import { useEffect, useState } from 'react'
import { Check } from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import { Button } from '../../../../components/ui/Button'
import { checkouts, type CheckoutView } from '../../../../services/checkouts'

export function PaymentApprovedPage() {
  const { checkoutGroupId } = useParams()
  const navigate = useNavigate()
  const [checkout, setCheckout] = useState<CheckoutView | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!checkoutGroupId) return
    let active = true
    checkouts.get(checkoutGroupId)
      .then(value => { if (active) setCheckout(value) })
      .catch(() => { if (active) setError('Não foi possível carregar a confirmação do checkout.') })
    return () => { active = false }
  }, [checkoutGroupId])

  if (!checkoutGroupId) return <p role="alert" className="text-sm text-danger">Checkout inválido.</p>
  if (error) return <p role="alert" className="text-sm text-danger">{error}</p>
  if (!checkout) return <p className="text-sm text-text/60">Carregando confirmação...</p>
  if (checkout.payment_status !== 'PAID') {
    return <div className="max-w-md mx-auto bg-card rounded-2xl p-6 flex flex-col gap-4 text-center">
      <p className="text-sm text-text/70">O pagamento ainda não foi confirmado.</p>
      <Button onClick={() => navigate(`/checkout/payment/${checkout.checkout_id}`, { replace: true })}>Acompanhar pagamento</Button>
    </div>
  }

  return (
    <div className="max-w-md mx-auto bg-card rounded-2xl p-6 flex flex-col gap-6 items-center text-center">
      <div className="w-28 h-28 rounded-full bg-success flex items-center justify-center shadow-lg shadow-success/30">
        <Check className="text-white" size={56} />
      </div>
      <h1 className="text-xl font-bold text-text">Pagamento aprovado!</h1>
      <p className="text-sm text-text/60">Seu checkout foi confirmado e os pedidos já estão disponíveis no histórico.</p>
      <div className="w-full bg-surface rounded-xl px-4 py-3">
        <p className="text-xs text-text/50">Checkout</p>
        <p className="font-mono text-xs break-all">{checkout.checkout_id}</p>
      </div>
      <Button fullWidth onClick={() => navigate('/orders/list')}>Ver meus pedidos</Button>
      <Button fullWidth variant="outline" onClick={() => navigate('/')}>Continuar comprando</Button>
    </div>
  )
}
