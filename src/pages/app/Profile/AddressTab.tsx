import { useEffect, useState, type FormEvent } from 'react'
import { Pencil, Trash2 } from 'lucide-react'
import { Table } from '../../../components/ui/Table'
import { Button } from '../../../components/ui/Button'
import { Input } from '../../../components/ui/Input'
import { accounts, type AddressPayload, type AddressResponse } from '../../../services/accounts'
import { ApiError } from '../../../services/api'
import { formatCEP, unformatCEP } from '../../../utils/formatters'
import { useToast } from '../../../providers/toastContext'
import { ConfirmModal } from '../../../components/ui/ConfirmModal'

const EMPTY_ADDRESS: AddressPayload = {
  street: '', number: '', complement: '', neighborhood: '', city: '', state: '', zip_code: '', main: false,
}

async function loadAddresses(): Promise<AddressResponse[]> {
  const all: AddressResponse[] = []
  for (let page = 0; ; page++) {
    const result = await accounts.addresses(page, 50)
    all.push(...result.content)
    if (all.length >= result.total_elements || result.content.length === 0) return all
  }
}

export function AddressTab() {
  const notify = useToast()
  const [addresses, setAddresses] = useState<AddressResponse[]>([])
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState<AddressPayload>(EMPTY_ADDRESS)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<AddressResponse | null>(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    let active = true
    loadAddresses().then(items => { if (active) setAddresses(items) }).catch(() => {
      if (active) setError('Não foi possível carregar os endereços.')
    })
    return () => { active = false }
  }, [])

  function edit(row: AddressResponse) {
    setEditingId(row.id)
    setForm({ zip_code: row.zip_code, street: row.street, number: row.number,
      complement: row.complement ?? '', neighborhood: row.neighborhood, city: row.city,
      state: row.state, main: row.main })
    setShowForm(true)
  }

  async function remove(row: AddressResponse) {
    if (deleting) return
    setDeleting(true)
    setError('')
    try {
      await accounts.deleteAddress(row.id)
      setAddresses(await loadAddresses())
      setDeleteTarget(null)
      notify('success', 'Endereço excluído.')
    } catch (caught) { notify('error', caught instanceof ApiError ? caught.message : 'Não foi possível excluir o endereço.') }
    finally { setDeleting(false) }
  }

  const columns = [
    { key: 'address', label: 'Endereço', render: (row: AddressResponse) => <div className="flex items-center gap-2">
      <span className="font-medium">{row.street}, {row.number}</span>
      {row.main && <span className="text-xs text-success border border-success/30 rounded-full px-2 py-0.5">Padrão</span>}
    </div> },
    { key: 'neighborhood', label: 'Comp. / Bairro', render: (row: AddressResponse) => <div>
      <p className="text-xs text-text/50">{row.complement ?? '-'}</p><p>{row.neighborhood}</p>
    </div> },
    { key: 'city', label: 'Cidade/UF', render: (row: AddressResponse) => <span>{row.city} / {row.state}</span> },
    { key: 'zip_code', label: 'CEP', render: (row: AddressResponse) => <span>{formatCEP(row.zip_code)}</span> },
    { key: 'actions', label: 'Ações', render: (row: AddressResponse) => <div className="flex items-center gap-3">
      <button aria-label="Editar" onClick={() => edit(row)} className="text-warning hover:text-warning/70 transition-colors"><Pencil size={16} /></button>
      <button aria-label="Excluir" onClick={() => setDeleteTarget(row)} className="text-danger hover:text-danger-dark transition-colors"><Trash2 size={16} /></button>
    </div> },
  ]

  function handleChange(event: React.ChangeEvent<HTMLInputElement>) {
    const { name, value } = event.target
    setForm(current => ({ ...current, [name]: name === 'zip_code' ? formatCEP(value) : value }))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    const payload = { ...form, zip_code: unformatCEP(form.zip_code), state: form.state.toUpperCase() }
    if (payload.zip_code.length !== 8 || !payload.street.trim() || !payload.number.trim() || !payload.neighborhood.trim() || !payload.city.trim() || payload.state.length !== 2) {
      setError('Preencha o endereço completo, com CEP e UF válidos.'); return
    }
    setSaving(true); setError('')
    try {
      if (editingId) await accounts.updateAddress(editingId, payload)
      else await accounts.createAddress(payload)
      setAddresses(await loadAddresses())
      setShowForm(false); setEditingId(null); setForm(EMPTY_ADDRESS)
      notify('success', editingId ? 'Endereço atualizado.' : 'Endereço cadastrado.')
    } catch (caught) { notify('error', caught instanceof ApiError ? caught.message : 'Não foi possível salvar o endereço.') }
    finally { setSaving(false) }
  }

  return <div className="flex flex-col gap-4">
    <ConfirmModal isOpen={Boolean(deleteTarget)} onClose={() => setDeleteTarget(null)}
      onConfirm={() => { if (deleteTarget) void remove(deleteTarget) }}
      title="Excluir endereço" message="Deseja excluir este endereço?" confirmText="Excluir" isConfirming={deleting} />
    <Table columns={columns} data={addresses} emptyMessage="Nenhum endereço cadastrado" />
    {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    {showForm ? <div className="bg-card rounded-2xl p-6">
      <h3 className="font-title text-lg text-primary mb-4">{editingId ? 'Editar Endereço' : 'Novo Endereço'}</h3>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-3">
          <Input label="CEP" name="zip_code" value={formatCEP(form.zip_code)} onChange={handleChange} placeholder="59965-000" inputMode="numeric" maxLength={9} required />
          <Input label="Número" name="number" value={form.number} onChange={handleChange} placeholder="442" required />
        </div>
        <Input label="Rua" name="street" value={form.street} onChange={handleChange} placeholder="Rua das Araucarias" required />
        <Input label="Complemento" name="complement" value={form.complement ?? ''} onChange={handleChange} placeholder="Apto 101" />
        <Input label="Bairro" name="neighborhood" value={form.neighborhood} onChange={handleChange} placeholder="Centro" required />
        <div className="grid grid-cols-2 gap-3">
          <Input label="Cidade" name="city" value={form.city} onChange={handleChange} placeholder="Alexandria" required />
          <Input label="Estado (UF)" name="state" value={form.state} onChange={handleChange} placeholder="RN" maxLength={2} required />
        </div>
        <div className="flex items-center gap-2">
          <input id="is_main" type="checkbox" checked={form.main} onChange={event => setForm(current => ({ ...current, main: event.target.checked }))} className="accent-primary" />
          <label htmlFor="is_main" className="text-sm text-text/70">Definir como endereço padrão</label>
        </div>
        <div className="flex gap-3 justify-end pt-2">
          <Button type="button" variant="secondary" size="sm" onClick={() => { setShowForm(false); setEditingId(null); setForm(EMPTY_ADDRESS) }}>Cancelar</Button>
          <Button type="submit" size="sm" disabled={saving}>{saving ? 'Salvando...' : 'Salvar endereço'}</Button>
        </div>
      </form>
    </div> : <div className="flex justify-end"><Button variant="success" size="sm" onClick={() => setShowForm(true)}>Adicionar novo endereço</Button></div>}
  </div>
}
