import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { DashboardTabs } from '../components/DashboardTabs'
import { stores } from '../../../services/stores'
import { subaccounts, type Subaccount } from '../../../services/subaccounts'
import { withdrawals, type WalletBalance, type Withdrawal } from '../../../services/withdrawals'
import { Pagination } from '../../../components/ui/Pagination'
import { useAuth } from '../../../hooks/useAuth'
import { useToast } from '../../../providers/toastContext'
import { ApiError } from '../../../services/api'
import { orders } from '../../../services/orders'
import { withdrawalStatusLabel } from '../../../services/statusLabels'

type PendingWithdrawal = { storeId: string; amount: number; key: string }
const PENDING_KEY = 'atelie.wallet.pending-withdrawal'
const money = (cents: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100)

function readPending(): PendingWithdrawal | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(PENDING_KEY) ?? 'null') as PendingWithdrawal | null
    return value && typeof value.storeId === 'string' && Number.isSafeInteger(value.amount)
      && typeof value.key === 'string' ? value : null
  } catch { return null }
}

export function WalletPage() {
  const { reauthenticate } = useAuth()
  const notify = useToast()
  const [storeId, setStoreId] = useState('')
  const [subaccount, setSubaccount] = useState<Subaccount | null>(null)
  const [balance, setBalance] = useState<WalletBalance | null>(null)
  const [items, setItems] = useState<Withdrawal[]>([])
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [amount, setAmount] = useState('')
  const [pending, setPending] = useState<PendingWithdrawal | null>(readPending)
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [lastWithdrawal, setLastWithdrawal] = useState<Withdrawal | null>(null)
  const [salesBreakdown, setSalesBreakdown] = useState<{ gross: number; commission: number; withdrawalFees: number } | null>(null)
  const withdrawalSnapshot = items.map(item => `${item.id}:${item.status}:${item.fee ?? ''}`).join('|')

  useEffect(() => {
    let active = true
    stores.mine().then(async store => {
      if (!active) return
      setStoreId(store.id)
      try {
        const account = await subaccounts.get(store.id)
        if (!active) return
        setSubaccount(account)
        if (account.status === 'ACTIVE') {
          const [wallet, history] = await Promise.all([
            withdrawals.balance(store.id), withdrawals.list(store.id, page - 1),
          ])
          if (active) {
            setBalance(wallet); setItems(history.content)
            setTotalPages(Math.max(1, history.total_pages))
          }
        }
      } catch (caught) {
        if (active && !(caught instanceof ApiError && caught.status === 404)) {
          setError('Não foi possível carregar a carteira. Tente novamente.')
        }
      }
    }).catch(() => { if (active) setError('Não foi possível identificar sua loja.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [page])

  useEffect(() => {
    if (!storeId || subaccount?.status !== 'ACTIVE') return
    let active = true
    async function loadBreakdown() {
      try {
        const firstOrders = await orders.artisans.list(0, 100)
        const firstWithdrawals = await withdrawals.list(storeId, 0)
        const orderRows = [...firstOrders.content]
        const withdrawalRows = [...firstWithdrawals.content]
        for (let pageNumber = 1; pageNumber < firstOrders.total_pages; pageNumber++) {
          orderRows.push(...(await orders.artisans.list(pageNumber, 100)).content)
        }
        for (let pageNumber = 1; pageNumber < firstWithdrawals.total_pages; pageNumber++) {
          withdrawalRows.push(...(await withdrawals.list(storeId, pageNumber)).content)
        }
        if (!active) return
        const confirmed = orderRows.filter(order => ['PAID', 'PROCESSING', 'SHIPPED', 'DELIVERED'].includes(order.status))
        setSalesBreakdown({
          gross: confirmed.reduce((sum, order) => sum + order.products_amount, 0),
          commission: confirmed.reduce((sum, order) => sum + order.commission_amount, 0),
          withdrawalFees: withdrawalRows.filter(item => item.status === 'COMPLETED')
            .reduce((sum, item) => sum + (item.fee ?? 0), 0),
        })
      } catch { if (active) setSalesBreakdown(null) }
    }
    void loadBreakdown()
    return () => { active = false }
  }, [storeId, subaccount?.status, lastWithdrawal, withdrawalSnapshot])

  useEffect(() => {
    if (!storeId || subaccount?.status !== 'ACTIVE'
      || !items.some(item => ['REQUESTED', 'PROCESSING', 'UNKNOWN'].includes(item.status))) return
    const timer = window.setInterval(() => {
      void Promise.all([withdrawals.balance(storeId), withdrawals.list(storeId, page - 1)])
        .then(([wallet, history]) => {
          setBalance(wallet)
          setItems(history.content)
          setTotalPages(Math.max(1, history.total_pages))
        })
        .catch(() => {})
    }, 15_000)
    return () => window.clearInterval(timer)
  }, [storeId, subaccount?.status, items, page])

  function cancelPending() {
    sessionStorage.removeItem(PENDING_KEY)
    setPending(null)
  }

  async function beginWithdrawal(event: FormEvent) {
    event.preventDefault()
    if (!storeId || !balance || busy) return
    const parsed = Number(amount)
    const cents = Math.round(parsed * 100)
    if (!Number.isFinite(parsed) || !Number.isSafeInteger(cents) || cents < 100 || cents > balance.available) {
      notify('error', 'Informe um valor entre R$ 1,00 e o saldo disponível.')
      return
    }
    const intent = { storeId, amount: cents, key: crypto.randomUUID() }
    sessionStorage.setItem(PENDING_KEY, JSON.stringify(intent))
    setPending(intent)
    try { await reauthenticate('/artisan/wallet') }
    catch { cancelPending(); notify('error', 'Não foi possível abrir a confirmação de identidade.') }
  }

  async function confirmWithdrawal() {
    if (!pending || pending.storeId !== storeId || busy) return
    setBusy(true)
    try {
      const result = await withdrawals.request(storeId, pending.amount, pending.key)
      setLastWithdrawal(result)
      cancelPending()
      setAmount('')
      notify(result.status === 'UNKNOWN' ? 'warning' : result.status === 'FAILED' ? 'error' : 'success',
        result.status === 'UNKNOWN' ? 'O resultado do saque ainda será confirmado. Confira o histórico antes de tentar novamente.'
          : result.status === 'FAILED' ? 'O provedor não concluiu o saque. Confira o histórico.'
            : 'Solicitação de saque registrada.')
      const refreshed = await Promise.allSettled([
        withdrawals.balance(storeId), withdrawals.list(storeId, 0),
      ])
      if (refreshed[0].status === 'fulfilled') setBalance(refreshed[0].value)
      if (refreshed[1].status === 'fulfilled') {
        setItems(refreshed[1].value.content); setPage(1)
        setTotalPages(Math.max(1, refreshed[1].value.total_pages))
      }
    } catch (caught) {
      notify('error', caught instanceof ApiError && caught.status === 403
        ? 'Confirme sua identidade novamente para solicitar o saque.'
        : 'Não foi possível confirmar o saque. Confira o histórico antes de tentar novamente.')
    } finally { setBusy(false) }
  }

  const active = subaccount?.status === 'ACTIVE'
  const currentPending = pending?.storeId === storeId ? pending : null

  return <div className="flex flex-col gap-6">
    <DashboardTabs />
    <h1 className="font-title text-2xl font-bold text-primary">Carteira</h1>
    {loading && <p className="text-sm text-text/60">Carregando carteira...</p>}
    {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    {!loading && !error && !active && <div className="rounded-xl border border-warning bg-warning/10 p-5">
      <p className="font-semibold">Conta financeira pendente</p>
      <p className="text-sm mt-1">Vincule e ative a conta para consultar o saldo e solicitar saques.</p>
      <Link to="/artisan/dashboard" className="inline-block mt-3 text-primary underline">Ir ao dashboard</Link>
    </div>}
    {active && balance && <>
      {balance.development && <div role="status" className="rounded-xl border border-warning bg-warning/10 p-4 text-sm">
        Ambiente de testes da AbacatePay. Os saldos e saques desta subconta não movimentam dinheiro real.
      </div>}
      {lastWithdrawal && <div role="status" className="rounded-xl border border-primary/20 bg-card p-4 text-sm">
        <p className="font-semibold">Última solicitação de saque</p>
        <p>Solicitado: {money(lastWithdrawal.amount)} · Taxa informada pela AbacatePay: {lastWithdrawal.fee === null ? 'aguardando confirmação' : money(lastWithdrawal.fee)} · Valor líquido: {lastWithdrawal.net_amount === null ? 'aguardando confirmação' : money(lastWithdrawal.net_amount)}</p>
      </div>}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl bg-card p-5"><p className="text-sm text-text/60">Saldo total no provedor</p><p className="text-2xl font-bold text-primary">{money(balance.available + balance.blocked + balance.reserved)}</p></div>
        <div className="rounded-xl bg-card p-5"><p className="text-sm text-text/60">Disponível para saque</p><p className="text-2xl font-bold text-primary">{money(balance.available)}</p></div>
        <div className="rounded-xl bg-card p-5"><p className="text-sm text-text/60">Bloqueado no provedor</p><p className="text-xl font-semibold">{money(balance.blocked)}</p></div>
        <div className="rounded-xl bg-card p-5"><p className="text-sm text-text/60">Reservado em saques</p><p className="text-xl font-semibold">{money(balance.reserved)}</p></div>
      </div>
      {salesBreakdown && <section className="rounded-xl bg-card p-5">
        <h2 className="font-semibold text-lg">Vendas e descontos registrados</h2>
        <p className="mt-1 text-xs text-text/60">Histórico de produtos em pedidos pagos; não representa o saldo disponível no provedor.</p>
        <dl className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-sm">
          <div><dt className="text-text/60">Valor bruto dos produtos</dt><dd className="font-semibold">{money(salesBreakdown.gross)}</dd></div>
          <div><dt className="text-text/60">Comissão da plataforma</dt><dd className="font-semibold">− {money(salesBreakdown.commission)}</dd></div>
          <div><dt className="text-text/60">Taxas de saques concluídos</dt><dd className="font-semibold">− {money(salesBreakdown.withdrawalFees)}</dd></div>
          <div><dt className="text-text/60">Após esses descontos</dt><dd className="font-bold text-primary">{money(salesBreakdown.gross - salesBreakdown.commission - salesBreakdown.withdrawalFees)}</dd></div>
        </dl>
      </section>}
      <div className="rounded-xl bg-card p-5 max-w-xl">
        <h2 className="font-semibold text-lg">Sacar dinheiro</h2>
        {currentPending ? <div className="flex flex-col gap-3 mt-3">
          <p>Valor a solicitar: <strong>{money(currentPending.amount)}</strong></p>
          <p className="text-sm text-text/60">A AbacatePay informa a taxa e o valor líquido na resposta da solicitação.</p>
          <div className="flex gap-3 flex-wrap">
            <button type="button" onClick={() => void confirmWithdrawal()} disabled={busy} className="rounded-full bg-primary px-5 py-2 text-white disabled:opacity-50">
              {busy ? 'Solicitando...' : 'Confirmar saque'}</button>
            <button type="button" onClick={() => void reauthenticate('/artisan/wallet')} disabled={busy}
              className="rounded-full border border-primary px-5 py-2 text-primary">Confirmar identidade novamente</button>
            <button type="button" onClick={cancelPending} disabled={busy} className="rounded-full border border-primary px-5 py-2 text-primary">Cancelar</button>
          </div>
        </div> : <form onSubmit={event => void beginWithdrawal(event)} className="mt-3 flex flex-col gap-3">
          <label className="text-sm" htmlFor="withdrawal-amount">Valor (R$)</label>
          <input id="withdrawal-amount" type="number" min="1" step="0.01" max={(balance.available / 100).toFixed(2)} value={amount}
            onChange={event => setAmount(event.target.value)} required className="rounded-lg border border-primary/30 bg-surface px-4 py-2" />
          <p className="text-sm text-text/60">Você confirmará sua identidade antes de solicitar o saque. A taxa e o valor líquido serão informados pela AbacatePay após a solicitação.</p>
          <button type="submit" disabled={balance.available < 100} className="self-start rounded-full bg-primary px-5 py-2 text-white disabled:opacity-50">Continuar para confirmação</button>
        </form>}
      </div>
      <section className="rounded-xl bg-card p-5">
        <h2 className="font-semibold text-lg mb-4">Histórico de saques</h2>
        {items.length ? <div className="overflow-x-auto"><table className="w-full text-sm text-left">
          <thead><tr><th className="p-2">Data</th><th className="p-2">Solicitado</th><th className="p-2">Taxa</th><th className="p-2">Líquido</th><th className="p-2">Status</th></tr></thead>
          <tbody>{items.map(item => <tr key={item.id} className="border-t border-primary/10">
            <td className="p-2">{new Date(item.created_at).toLocaleDateString('pt-BR')}</td>
            <td className="p-2">{money(item.amount)}</td><td className="p-2">{item.fee === null ? 'A confirmar' : money(item.fee)}</td>
            <td className="p-2">{item.net_amount === null ? 'A confirmar' : money(item.net_amount)}</td><td className="p-2">{withdrawalStatusLabel[item.status]}</td>
          </tr>)}</tbody>
        </table></div> : <p className="text-sm text-text/60">Nenhum saque solicitado.</p>}
        <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />
      </section>
    </>}
  </div>
}
