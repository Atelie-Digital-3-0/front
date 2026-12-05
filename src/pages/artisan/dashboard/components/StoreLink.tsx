import { useEffect, useState } from 'react'
import { Button } from '../../../../components/ui/Button'
import { stores } from '../../../../services/stores'
import { subaccounts, type Subaccount } from '../../../../services/subaccounts'
import { ApiError } from '../../../../services/api'

const LABELS: Record<Subaccount['status'], string> = {
  REQUESTED: 'Vinculação solicitada; aguardando processamento.',
  ACTIVE: 'Loja vinculada para pagamentos.',
  UNKNOWN: 'Resultado ainda incerto; aguardando reconciliação.',
  FAILED: 'A vinculação falhou. Consulte o suporte antes de repetir.',
}

export function StoreLink() {
  const [storeId, setStoreId] = useState('')
  const [account, setAccount] = useState<Subaccount | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    stores.mine().then(async store => {
      if (!active) return
      setStoreId(store.id)
      try {
        const current = await subaccounts.get(store.id)
        if (active) setAccount(current)
      } catch (caught) {
        if (active && (!(caught instanceof ApiError) || caught.status !== 404)) {
          setError('Não foi possível consultar a vinculação financeira.')
        }
      }
    }).catch(() => { if (active) setError('Não foi possível consultar a loja.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  async function provision() {
    if (busy || !storeId || (account && account.status !== 'FAILED')) return
    setBusy(true); setError('')
    try {
      setAccount(await subaccounts.provision(storeId))
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Não foi possível solicitar a vinculação.')
    } finally { setBusy(false) }
  }

  async function refresh() {
    if (busy || !storeId) return
    setBusy(true); setError('')
    try { setAccount(await subaccounts.get(storeId)) }
    catch { setError('Não foi possível consultar o estado da vinculação.') }
    finally { setBusy(false) }
  }

  return <div className="bg-card rounded-2xl p-4 flex flex-wrap items-center gap-3">
    <span className="text-sm font-semibold text-text">Vinculação financeira</span>
    {loading && <span className="text-sm text-text/60">Consultando...</span>}
    {account && <span className="text-sm text-text/70">{LABELS[account.status]}</span>}
    {!loading && (!account || account.status === 'FAILED') && !error && <Button onClick={() => { void provision() }} disabled={busy}>
      {account?.status === 'FAILED' ? 'Tentar vincular novamente' : 'Vincular loja'}
    </Button>}
    {account && account.status !== 'ACTIVE' && <Button variant="outline" onClick={() => { void refresh() }} disabled={busy}>Atualizar situação</Button>}
    {error && <span role="alert" className="text-sm text-danger">{error}</span>}
  </div>
}
