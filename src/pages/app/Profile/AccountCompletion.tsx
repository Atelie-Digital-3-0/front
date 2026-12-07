import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Input } from '../../../components/ui/Input'
import { Button } from '../../../components/ui/Button'
import { api } from '../../../services'
import { ApiError } from '../../../services/api'
import { completeAccountPayload, validateCpf, digits, type CompleteAccountInput } from '../../../services/accountContract'
import { useAuth } from '../../../hooks/useAuth'
import { accounts, type AccountResponse } from '../../../services/accounts'
import { friendlyError } from '../../../services/errorMessages'
import { formatCEP, formatCPF, formatPhone } from '../../../utils/formatters'
import { useToast } from '../../../providers/toastContext'

const empty: CompleteAccountInput = {
  firstName: '', lastName: '', cellphone: '', dateOfBirth: '', cpf: '',
  address: { zipCode: '', street: '', number: '', complement: '', neighborhood: '', city: '', state: '', main: true },
}

export function AccountCompletion() {
  const notify = useToast()
  const [form, setForm] = useState<CompleteAccountInput>(empty)
  const [error, setError] = useState('')
  const [isSubmitting, setSubmitting] = useState(false)
  const [loading, setLoading] = useState(true)
  const { user, refreshSession } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    let active = true
    accounts.me().then((account: AccountResponse) => {
      if (!active) return
      const address = account.addresses.find(item => item.main) ?? account.addresses[0]
      setForm(current => ({
        ...current,
        firstName: current.firstName || account.first_name || '',
        lastName: current.lastName || account.last_name || '',
        cellphone: current.cellphone || account.cellphone || '',
        dateOfBirth: current.dateOfBirth || account.date_of_birth || '',
        cpf: current.cpf || account.cpf || '',
        address: address ? {
          zipCode: current.address.zipCode || address.zip_code,
          street: current.address.street || address.street,
          number: current.address.number || address.number,
          complement: current.address.complement || address.complement || '',
          neighborhood: current.address.neighborhood || address.neighborhood,
          city: current.address.city || address.city,
          state: current.address.state || address.state, main: address.main,
        } : current.address,
      }))
    }).catch(caught => {
      if (!active) return
      if (!(caught instanceof ApiError && caught.status === 404)) {
        setError(friendlyError(caught, 'Não foi possível carregar seus dados. Você pode preenchê-los manualmente.'))
      }
      setForm(current => ({ ...current,
        firstName: current.firstName || user?.firstName || '',
        lastName: current.lastName || user?.lastName || '',
      }))
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [user?.firstName, user?.lastName])

  function change(name: keyof Omit<CompleteAccountInput, 'address'>, value: string) {
    setError('')
    setForm(current => ({ ...current, [name]: value }))
  }
  function changeAddress(name: keyof CompleteAccountInput['address'], value: string | boolean) {
    setError('')
    setForm(current => ({ ...current, address: { ...current.address, [name]: value } }))
  }

  async function lookupCep() {
    const cep = digits(form.address.zipCode)
    if (cep.length !== 8) return
    try {
      const result = await api.get<{ found: boolean; street: string; neighborhood: string; city: string; state: string }>(`/api/accounts/me/addresses/cep/${cep}`)
      if (result.found) setForm(current => ({ ...current, address: {
        ...current.address, street: result.street || current.address.street,
        neighborhood: result.neighborhood || current.address.neighborhood,
        city: result.city || current.address.city, state: result.state || current.address.state,
      } }))
    } catch { setError('Não foi possível consultar o CEP. Preencha o endereço manualmente.') }
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (isSubmitting) return
    if (!form.firstName.trim() || !form.lastName.trim() || !form.cellphone.trim() || !form.dateOfBirth || !form.cpf) {
      setError('Preencha seus dados obrigatórios.'); return
    }
    if (form.dateOfBirth >= new Date().toISOString().slice(0, 10)) { setError('A data de nascimento deve ser anterior a hoje.'); return }
    if (!validateCpf(form.cpf)) { setError('Informe um CPF válido.'); return }
    const address = form.address
    if (digits(address.zipCode).length !== 8 || !address.street.trim() || !address.number.trim() || !address.neighborhood.trim() || !address.city.trim() || address.state.trim().length !== 2) {
      setError('Preencha o endereço completo, com CEP e UF válidos.'); return
    }
    setError(''); setSubmitting(true)
    try {
      await api.put('/api/accounts/me/complete', completeAccountPayload(form))
      await refreshSession()
      notify('success', 'Cadastro concluído.')
      navigate('/profile', { replace: true })
    } catch (caught) {
      setError(friendlyError(caught, 'Não foi possível completar o cadastro. Tente novamente.'))
    } finally { setSubmitting(false) }
  }

  return <div className="bg-card rounded-2xl p-6 flex flex-col gap-6">
    <div><h2 className="font-title text-2xl text-primary">Complete seu cadastro</h2>
      <p className="text-sm text-text/60">Informe seus dados para usar as funções da plataforma.</p></div>
    <form onSubmit={submit} className="flex flex-col gap-4">
      {loading && <p className="text-sm text-text/60">Carregando seus dados...</p>}
      <div className="grid grid-cols-2 gap-3">
        <Input label="Nome" value={form.firstName} onChange={event => change('firstName', event.target.value)} required />
        <Input label="Sobrenome" value={form.lastName} onChange={event => change('lastName', event.target.value)} required />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Input label="CPF" value={formatCPF(form.cpf)} onChange={event => change('cpf', formatCPF(event.target.value))} inputMode="numeric" maxLength={14} required />
        <Input label="Telefone" type="tel" value={formatPhone(form.cellphone)} onChange={event => change('cellphone', formatPhone(event.target.value))} maxLength={15} required />
      </div>
      <Input label="Data de nascimento" type="date" value={form.dateOfBirth} onChange={event => change('dateOfBirth', event.target.value)} required />
      <div className="grid grid-cols-2 gap-3">
        <Input label="CEP" value={formatCEP(form.address.zipCode)} onChange={event => changeAddress('zipCode', formatCEP(event.target.value))} onBlur={() => void lookupCep()} inputMode="numeric" maxLength={9} required />
        <Input label="Número" value={form.address.number} onChange={event => changeAddress('number', event.target.value)} required />
      </div>
      <Input label="Rua" value={form.address.street} onChange={event => changeAddress('street', event.target.value)} required />
      <Input label="Complemento" value={form.address.complement} onChange={event => changeAddress('complement', event.target.value)} />
      <Input label="Bairro" value={form.address.neighborhood} onChange={event => changeAddress('neighborhood', event.target.value)} required />
      <div className="grid grid-cols-2 gap-3">
        <Input label="Cidade" value={form.address.city} onChange={event => changeAddress('city', event.target.value)} required />
        <Input label="Estado (UF)" value={form.address.state} onChange={event => changeAddress('state', event.target.value)} maxLength={2} required />
      </div>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <div className="flex justify-end"><Button type="submit" disabled={isSubmitting || loading}>{isSubmitting ? 'Salvando...' : 'Salvar cadastro'}</Button></div>
    </form>
  </div>
}
