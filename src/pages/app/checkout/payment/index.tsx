import { useEffect, useState } from 'react'
import { Check, Copy, CreditCard, QrCode } from 'lucide-react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import QRCode from 'qrcode'
import { Button } from '../../../../components/ui/Button'
import { checkouts, type CheckoutView } from '../../../../services/checkouts'
import { carts } from '../../../../services/carts'
import { useToast } from '../../../../providers/toastContext'
import { paymentStatusLabel } from '../../../../services/statusLabels'

type PaymentState = { checkout?: CheckoutView; total?: number }

export function PaymentPage() {
  const navigate = useNavigate()
  const notify = useToast()
  const { checkoutId } = useParams()
  const { state } = useLocation()
  const initialState = (state as PaymentState | null)?.checkout
  const initial = !checkoutId || initialState?.checkout_id === checkoutId ? initialState : undefined
  const activeCheckoutId = checkoutId ?? initial?.checkout_id
  const total = (state as PaymentState | null)?.total
  const [checkout, setCheckout] = useState<CheckoutView | null>(initial ?? null)
  const [qrCode, setQrCode] = useState('')
  const [copied, setCopied] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const [cancelRequested, setCancelRequested] = useState(false)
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
    let finished = false
    let retryTimer: number | undefined
    const connection = new AbortController()
    function onStatus(status: CheckoutView['payment_status']) {
      if (!active || finished) return
      setCheckout(current => current ? { ...current, payment_status: status } : current)
      setError('')
      if (status === 'PAID') {
        finished = true
        connection.abort()
        void carts.clear().catch(() => {})
        navigate(`/checkout/success/${activeCheckoutId}`, { replace: true })
      } else if (['EXPIRED', 'CANCELLED', 'FAILED'].includes(status)) {
        finished = true
        connection.abort()
      }
    }
    async function listen() {
      try {
        const initial = await checkouts.get(activeCheckoutId!)
        if (!active) return
        setCheckout(initial)
        onStatus(initial.payment_status)
        if (finished) return
      } catch {
        if (active) setError('Não foi possível carregar o pagamento.')
        return
      }
      while (active && !finished) {
        try {
          await checkouts.watchStatus(activeCheckoutId!, onStatus, connection.signal)
        } catch {
          if (active && !finished) setError('Conexão de pagamento interrompida. Reconectando...')
        }
        if (!active || finished) return
        await new Promise<void>(resolve => { retryTimer = window.setTimeout(resolve, 2000) })
      }
    }
    void listen()
    return () => {
      active = false
      connection.abort()
      window.clearTimeout(retryTimer)
    }
  }, [activeCheckoutId, navigate])

  async function copyCode() {
    if (!checkout?.br_code) return
    try {
      await navigator.clipboard.writeText(checkout.br_code)
      setCopied(true)
      notify('success', 'Código Pix copiado.')
      window.setTimeout(() => setCopied(false), 2500)
    } catch { notify('error', 'Não foi possível copiar o código Pix.') }
  }

  async function cancelCheckout() {
    if (!activeCheckoutId) return
    setCancelling(true)
    setError('')
    try {
      const status = await checkouts.cancel(activeCheckoutId)
      if (status === 'CANCELLED') {
        setCheckout(current => current ? { ...current, payment_status: 'CANCELLED' } : current)
      } else if (status === 'CANCEL_REQUESTED') {
        setCancelRequested(true)
      } else {
        const current = await checkouts.get(activeCheckoutId)
        setCheckout(current)
      }
    } catch {
      setError('Não foi possível cancelar o checkout. Tente novamente.')
    } finally {
      setCancelling(false)
    }
  }

  if (error && !checkout) return <p role="alert" className="text-sm text-danger">{error}</p>
  if (!checkout) return <p className="text-sm text-text/60">Carregando pagamento...</p>

  if (!methodSelected) return (
    <div className="max-w-2xl mx-auto bg-card rounded-2xl p-4 sm:p-8 flex flex-col gap-5">
      <div><h1 className="text-2xl font-bold text-text">Escolha como pagar</h1>
        <p className="text-sm text-text/60 mt-1">Seu pedido foi criado. Selecione uma forma de pagamento.</p></div>
      {typeof total === 'number' && <p className="rounded-xl bg-surface p-4 text-lg font-semibold">Total do pedido: R$ {total.toFixed(2).replace('.', ',')}</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border-2 border-primary bg-primary/5 p-5 flex flex-col gap-3">
          <QrCode className="text-primary" aria-hidden="true" />
          <div><p className="font-semibold text-text">Pix <span className="ml-2 text-xs text-success">Disponível</span></p>
            <p className="text-sm text-text/60">Pague com QR Code ou código copia e cola.</p></div>
        </div>
        <div className="rounded-xl border border-border bg-surface p-5 text-text/50 flex flex-col gap-3" aria-disabled="true">
          <CreditCard aria-hidden="true" />
          <div><p className="font-semibold">Cartão de crédito</p>
            <p className="text-sm">Cartão e parcelamento ainda não estão disponíveis.</p></div>
        </div>
      </div>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <Button onClick={() => setMethodSelected(true)} className="self-stretch sm:self-end">Continuar com Pix</Button>
    </div>
  )

  const waiting = ['CREATING', 'CREATION_UNKNOWN'].includes(checkout.payment_status)
  const unavailable = ['EXPIRED', 'CANCELLED', 'FAILED'].includes(checkout.payment_status)

  return (
    <div className="max-w-lg mx-auto bg-card rounded-2xl p-4 sm:p-6 flex flex-col gap-5 items-center">
      <h1 className="text-2xl font-bold text-text">Pagamento por PIX</h1>
      {typeof total === 'number' && <p className="text-lg font-semibold">Total: R$ {total.toFixed(2).replace('.', ',')}</p>}
      <p className="text-sm text-text/60">Status: {paymentStatusLabel[checkout.payment_status]}</p>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}

      {waiting && <p className="text-sm text-text/60">O PIX está sendo criado. Esta página será atualizada automaticamente.</p>}
      {unavailable && <p className="text-sm text-danger">Este pagamento não está mais disponível. Retorne ao carrinho para iniciar outro checkout.</p>}

      {checkout.br_code && !unavailable && (
        <>
          {qrCode && <img src={qrCode} alt="QR Code PIX" className="w-full max-w-64 aspect-square rounded-xl bg-white p-3" />}
          <div className="w-full bg-surface rounded-xl p-3 break-all text-xs font-mono">{checkout.br_code}</div>
          <Button onClick={() => void copyCode()} fullWidth>
            {copied ? <Check size={16} /> : <Copy size={16} />}
            {copied ? 'Código copiado' : 'Copiar código PIX'}
          </Button>
          {checkout.payment_status === 'PENDING' && !cancelRequested && (
            <Button onClick={() => void cancelCheckout()} disabled={cancelling} variant="outline" fullWidth>
              {cancelling ? 'Cancelando checkout...' : 'Cancelar checkout'}
            </Button>
          )}
        </>
      )}

      {cancelRequested && <p role="status" className="text-sm text-text/60">Solicitação de cancelamento enviada. Aguardando confirmação do pagamento.</p>}

      {unavailable && <Button onClick={() => navigate('/cart')}>Voltar ao carrinho</Button>}
    </div>
  )
}
