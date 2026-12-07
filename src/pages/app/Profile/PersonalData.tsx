import { useRef, useState } from 'react'
import { Camera } from 'lucide-react'
import { Input } from '../../../components/ui/Input'
import { Button } from '../../../components/ui/Button'
import { accounts, type AccountResponse } from '../../../services/accounts'
import { ApiError } from '../../../services/api'
import { formatCPF, formatPhone, unformatPhone } from '../../../utils/formatters'
import { useToast } from '../../../providers/toastContext'
import { useAuth } from '../../../hooks/useAuth'

type PersonalDataProps = {
  user: AccountResponse
  onUpdated: (account: AccountResponse) => void
}

export function PersonalData({ user, onUpdated }: PersonalDataProps) {
  const notify = useToast()
  const { setProfileImageUrl } = useAuth()
  const photoInput = useRef<HTMLInputElement>(null)
  const [photoBusy, setPhotoBusy] = useState(false)
  const [form, setForm] = useState({
    first_name:    user.first_name,
    last_name:     user.last_name,
    email:         user.email,
    cellphone:     user.cellphone,
    date_of_birth: user.date_of_birth,
    bio:           user.bio,
  })
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function uploadPhoto(event: React.ChangeEvent<HTMLInputElement>) {
    const image = event.target.files?.[0]
    event.target.value = ''
    if (!image || photoBusy) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(image.type) || image.size > 5 * 1024 * 1024) {
      notify('warning', 'Escolha uma imagem JPG, PNG ou WebP de até 5 MB.')
      return
    }
    setPhotoBusy(true)
    try {
      const updated = await accounts.uploadPhoto(image)
      onUpdated(updated)
      setProfileImageUrl(updated.profile_image_url)
      notify('success', 'Foto de perfil atualizada.')
    } catch (caught) {
      notify('error', caught instanceof ApiError ? caught.message : 'Não foi possível enviar a foto.')
    } finally { setPhotoBusy(false) }
  }

  async function removePhoto() {
    if (photoBusy) return
    setPhotoBusy(true)
    try {
      const updated = await accounts.removePhoto()
      onUpdated(updated)
      setProfileImageUrl(null)
      notify('success', 'Foto de perfil removida.')
    } catch (caught) {
      notify('error', caught instanceof ApiError ? caught.message : 'Não foi possível remover a foto.')
    } finally { setPhotoBusy(false) }
  }

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const { name, value } = e.target
    let formattedValue = value
    
    if (name === 'cellphone') {
      formattedValue = formatPhone(value)
    }
   
    setForm(prev => ({
      ...prev,
      [name]: formattedValue,
    }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (saving) return
    setError(''); setSaving(true)
    try {
      const updated = await accounts.update({
        first_name: form.first_name, last_name: form.last_name, email: form.email,
        cellphone: unformatPhone(form.cellphone), date_of_birth: form.date_of_birth, bio: form.bio,
      })
      onUpdated(updated)
      notify('success', 'Perfil atualizado.')
    } catch (caught) {
      notify('error', caught instanceof ApiError ? caught.message : 'Não foi possível atualizar o perfil.')
    } finally { setSaving(false) }
  }

  return (
    <div className="bg-card rounded-2xl p-6 flex-1 flex-col gap-6">

    
      <div className="flex items-center gap-4">
        <div className="relative">
          <div className="w-32 h-32 rounded-full bg-surface overflow-hidden flex items-center justify-center">
            {user.profile_image_url
              ? <img src={user.profile_image_url} alt="Sua foto de perfil" className="h-full w-full object-cover" />
              : <Camera size={48} className="text-primary/30" />}
          </div>
          <input id="avatar" ref={photoInput} type="file" accept="image/jpeg,image/png,image/webp"
            onChange={event => void uploadPhoto(event)} className="sr-only" aria-label="Escolher foto de perfil" />
          <label
            htmlFor="avatar"
            className="absolute -bottom-1 -right-1 bg-primary text-white rounded-full p-1.5 cursor-pointer"
          >
            <Camera size={18} />
          </label>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="success" disabled={photoBusy} onClick={() => photoInput.current?.click()}>
            {photoBusy ? 'Enviando...' : user.profile_image_url ? 'Alterar foto' : 'Adicionar foto'}
          </Button>
          {user.profile_image_url && <Button size="sm" disabled={photoBusy} onClick={() => void removePhoto()}>Remover foto</Button>}
        </div>
      </div>

    
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-3">
          <Input
            label="Nome"
            name="first_name"
            value={form.first_name ?? ''}
            onChange={handleChange}
            placeholder="Valdivania"
            required
          />
          <Input
            label="Sobrenome"
            name="last_name"
            value={form.last_name ?? ''}
            onChange={handleChange}
            placeholder="Silva"
            required
          />
        </div>

        <Input
          label="CPF"
          name="cpf"
          value={formatCPF(user.cpf ?? '')}
          placeholder="000.000.000-00"
          disabled
        />

        <Input
          label="Email"
          name="email"
          type="email"
          value={form.email ?? ''}
          onChange={handleChange}
          placeholder="seu@email.com"
          required
        />

        <Input
          label="Data de Nascimento"
          name="date_of_birth"
          type="date"
          value={form.date_of_birth ?? ''}
          onChange={handleChange}
        />

        <Input
          label="Telefone"
          name="cellphone"
          type="tel"
          value={formatPhone(form.cellphone ?? '')}
          onChange={handleChange}
          placeholder="(84) 99999-9999"
          maxLength={15}
        />

        <div className="flex justify-end pt-2">
          <Button type="submit" size="sm" disabled={saving}>{saving ? 'Salvando...' : 'Salvar alterações'}</Button>
        </div>
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      </form>
    </div>
  )
}
