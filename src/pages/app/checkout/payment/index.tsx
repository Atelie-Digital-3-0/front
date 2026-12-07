import { useEffect, useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import QRCode from 'qrcode'
import { Button } from '../../../../components/ui/Button'
import { checkouts, type CheckoutView } from '../../../../services/checkouts'
import { carts } from '../../../../services/carts'
import { trackEvent } from '../../../../observability/telemetry'

type PaymentState = { checkout?: CheckoutView; total?: number }

export function PaymentPage() {
  const navigate = useNavigate()
  const { checkoutId } = useParams()
  const { state } = useLocation()
  const initialState = (state as PaymentState | null)?.checkout
  const initial = !checkoutId || initialState?.checkout_id === checkoutId ? initialState : undefined
  const activeCheckoutId = checkoutId ?? initial?.checkout_id
  const total = (state as PaymentState | null)?.total
  const [checkout, setCheckout] = useState<CheckoutView | null>(initial ?? null)
  const [qrCode, setQrCode] = useState('')
  const [copied, setCopied] = useState(false)
  const [methodSelected, setMethodSelected] = useState(false)
  const [error, setError] = useState(activeCheckoutId ? '' : 'Checkout não informado. Volte ao carrinho e tente novamente.')

  useEffect(() => {
    if (!checkout?.br_code) return
    let active = true
    QRCode.toDataURL(checkout.br_code).then(value => { if (active) setQrCode(value) })
      .catch(() => { if (active) setError('Não foi possível gerar o QR Code.') })
    return () => { active = false }
  }, [checkout?.br_code])

  useEffect(() => {
    if (!activeCheckoutId) return
    let active = true
    let timer: number | undefined
    let checking = false
    let lastStatus: string | null = null
    async function checkStatus() {
      if (!active || checking) return
      checking = true
      try {
        const current = await checkouts.get(activeCheckoutId!)
        if (!active) return
        setCheckout(current)
        setError('')
        if (current.payment_status !== lastStatus) {
          // Só transições (não cada polling): funil PENDING → PAID/EXPIRED/FAILED.
          trackEvent('payment_status_changed', { status: current.payment_status, from: lastStatus ?? 'none' })
          lastStatus = current.payment_status
        }
        if (current.payment_status === 'PAID') {
          void carts.clear().catch(() => {})
          navigate(`/checkout/success/${current.checkout_id}`, { replace: true })
          return
        }
        if (['EXPIRED', 'CANCELLED', 'FAILED'].includes(current.payment_status)) return
      } catch {
        if (active) setError('Não foi possível atualizar o estado do pagamento. Tentaremos novamente.')
      } finally {
        checking = false
        if (active) timer = window.setTimeout(() => void checkStatus(), 3000)
      }
    }
    function onVisible() {
      if (document.visibilityState === 'visible') {
        window.clearTimeout(timer)
        void checkStatus()
      }
    }
    void checkStatus()
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('focus', onVisible)
    return () => {
      active = false
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('focus', onVisible)
    }
  }, [activeCheckoutId, navigate])

  async function copyCode() {
    if (!checkout?.br_code) return
    await navigator.clipboard.writeText(checkout.br_code)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 2500)
  }

  async function cancel() {
    if (!checkout) return
    try {
      await checkouts.cancel(checkout.checkout_id)
      setCheckout(await checkouts.get(checkout.checkout_id))
    } catch {
      setError('Não foi possível solicitar o cancelamento.')
    }
  }

  if (error && !checkout) return <p role="alert" className="text-sm text-danger">{error}</p>
  if (!checkout) return <p className="text-sm text-text/60">Carregando pagamento...</p>

  if (!methodSelected) return (
    <div className="max-w-lg mx-auto bg-card rounded-2xl p-6 flex flex-col gap-5">
      <h1 className="text-2xl font-bold text-text">Escolha como pagar</h1>
      <p className="text-sm text-text/60">Seu pedido foi criado. Escolha a forma de pagamento para continuar.</p>
      {typeof total === 'number' && <p className="text-lg font-semibold">Total: R$ {total.toFixed(2).replace('.', ',')}</p>}
      <div className="rounded-xl border border-primary bg-primary/5 p-4">
        <p className="font-semibold text-text">PIX</p>
        <p className="text-sm text-text/60">Pague com QR Code ou copie o código.</p>
      </div>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <Button onClick={() => setMethodSelected(true)}>Continuar com PIX</Button>
    </div>
  )

  const waiting = ['CREATING', 'CREATION_UNKNOWN'].includes(checkout.payment_status)
  const unavailable = ['EXPIRED', 'CANCELLED', 'FAILED'].includes(checkout.payment_status)

  return (
    <div className="max-w-lg mx-auto bg-card rounded-2xl p-6 flex flex-col gap-5 items-center">
      <h1 className="text-2xl font-bold text-text">Pagamento por PIX</h1>
      {typeof total === 'number' && <p className="text-lg font-semibold">Total: R$ {total.toFixed(2).replace('.', ',')}</p>}
      <p className="text-sm text-text/60">Status: {checkout.payment_status}</p>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}

      {waiting && <p className="text-sm text-text/60">O PIX está sendo criado. Esta página será atualizada automaticamente.</p>}
      {unavailable && <p className="text-sm text-danger">Este pagamento não está mais disponível. Retorne ao carrinho para iniciar outro checkout.</p>}

      {checkout.br_code && !unavailable && (
        <>
          {qrCode && <img src={qrCode} alt="QR Code PIX" className="w-64 h-64 rounded-xl bg-white p-3" />}
          <div className="w-full bg-surface rounded-xl p-3 break-all text-xs font-mono">{checkout.br_code}</div>
          <Button onClick={() => void copyCode()}>
            {copied ? <Check size={16} /> : <Copy size={16} />}
            {copied ? 'Código copiado' : 'Copiar código PIX'}
          </Button>
          <Button variant="outline" onClick={() => void cancel()}>Cancelar checkout</Button>
        </>
      )}

      {unavailable && <Button onClick={() => navigate('/cart')}>Voltar ao carrinho</Button>}
    </div>
  )
}
