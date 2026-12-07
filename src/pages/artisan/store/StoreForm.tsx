import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { Upload } from 'lucide-react'
import { Input } from '../../../components/ui/Input'
import { Button } from '../../../components/ui/Button'
import { stores, type StoreInput } from '../../../services/stores'
import { ApiError } from '../../../services/api'
import { useAuth } from '../../../hooks/useAuth'
import { formatCEP, formatPhone, unformatCEP } from '../../../utils/formatters'
import { useToast } from '../../../providers/toastContext'
import { 
  storeCreateSchema, 
  storeUpdateSchema, 
  type StoreCreate, 
  type StoreUpdate,
  type StorePublic,
  type Category 
} from '../../../schemas/store'

type StoreFormProps = {
  mode: 'create' | 'edit'
}

const EMPTY_CREATE_FORM: StoreCreate = {
  name: '',
  phone: '',
  email: '',
  description: null,
  category_id: '',
  image: null,
  banner: null,
  address: {
    street: '',
    number: '',
    neighborhood: '',
    city: '',
    state: '',
    zip_code: '',
    complement: null,
  },
}

type FormErrors = Partial<Record<string, string>>

export function StoreForm({ mode }: StoreFormProps) {
  const navigate = useNavigate()
  const notify = useToast()
  const { refreshSession } = useAuth()
  const [categories, setCategories] = useState<Category[]>([])
  const [store, setStore] = useState<StorePublic | null>(null)
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [bannerFile, setBannerFile] = useState<File | null>(null)
  const [submitted, setSubmitted] = useState(false)

  // Estados diferentes para create e edit
  const [createForm, setCreateForm] = useState<StoreCreate>(EMPTY_CREATE_FORM)
  const [updateForm, setUpdateForm] = useState<StoreUpdate | null>(null)
  const [errors, setErrors] = useState<FormErrors>({})
  const [isLoading, setIsLoading] = useState(mode === 'edit')

  // Carregar dados se for edição
  const loadStore = useCallback(async () => {
    try {
      setIsLoading(true)
      
      const store = await stores.mine()
      setStore(store)

      setUpdateForm({
        description: store.description,
        phone: store.phone,
        email: store.email,
        image: store.image,
        banner: store.banner,
        address: store.address
          ? {
              street: store.address.street,
              number: store.address.number,
              neighborhood: store.address.neighborhood,
              city: store.address.city,
              state: store.address.state,
              zip_code: store.address.zip_code,
              complement: store.address.complement,
            }
          : undefined,
      })
    } catch (error) {
      setErrors({ general: error instanceof ApiError ? error.message : 'Não foi possível carregar a loja.' })
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    stores.categories().then(setCategories).catch(() => setErrors(previous => ({ ...previous, category_id: 'Não foi possível carregar as categorias.' })))
  }, [])

  useEffect(() => {
    if (mode === 'edit') {
      void Promise.resolve().then(loadStore)
    }
  }, [mode, loadStore])

  function handleChange(e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) {
    const { name } = e.target
    const value = name === 'phone' ? formatPhone(e.target.value) : e.target.value
    
    if (mode === 'create') {
      setCreateForm(prev => ({ ...prev, [name]: value }))
    } else {
      setUpdateForm(prev => prev ? { ...prev, [name]: value } : null)
    }
  }

  function handleAddressChange(e: React.ChangeEvent<HTMLInputElement>) {
    const { name } = e.target
    const value = name === 'zip_code' ? formatCEP(e.target.value) : name === 'state' ? e.target.value.toUpperCase() : e.target.value
    if (name === 'zip_code') setErrors(previous => ({ ...previous, zip_code: undefined }))
    
    if (mode === 'create') {
      setCreateForm(prev => ({
        ...prev,
        address: {
          ...prev.address,
          [name]: value,
        },
      }))
    } else {
      setUpdateForm(prev => {
        const currentAddress = prev?.address || {
          street: '',
          number: '',
          neighborhood: '',
          city: '',
          state: '',
          zip_code: '',
          complement: null,
        }
        
        return prev ? {
          ...prev,
          address: {
            ...currentAddress,
            [name]: value,
          },
        } : null
      })
    }
  }

  async function lookupZipCode() {
    const zipCode = unformatCEP(mode === 'create' ? createForm.address.zip_code : updateForm?.address?.zip_code ?? '')
    if (zipCode.length !== 8) return
    try {
      const result = await stores.lookupZipCode(zipCode)
      const fill = (address: StoreCreate['address']) => ({
        ...address,
        street: result.street || address.street,
        neighborhood: result.neighborhood || address.neighborhood,
        city: result.city || address.city,
        state: result.state || address.state,
      })
      if (mode === 'create') setCreateForm(current => unformatCEP(current.address.zip_code) === zipCode ? { ...current, address: fill(current.address) } : current)
      else setUpdateForm(current => current?.address && unformatCEP(current.address.zip_code ?? '') === zipCode
        ? { ...current, address: fill({ ...EMPTY_CREATE_FORM.address, ...current.address }) } : current)
      setErrors(previous => ({ ...previous, zip_code: undefined }))
    } catch {
      setErrors(previous => ({ ...previous, zip_code: 'CEP não encontrado ou consulta indisponível. Preencha o endereço manualmente.' }))
    }
  }

  function handleImageUpload(field: 'image' | 'banner', files: FileList | null) {
    if (!files?.[0]) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(files[0].type) || files[0].size > 5 * 1024 * 1024) {
      setErrors(previous => ({ ...previous, [field]: 'Use JPG, PNG ou WEBP de até 5 MB.' }))
      return
    }
    if (field === 'image') setImageFile(files[0]); else setBannerFile(files[0])
    const url = URL.createObjectURL(files[0])
    
    if (mode === 'create') {
      setCreateForm(prev => ({ ...prev, [field]: url }))
    } else {
      setUpdateForm(prev => prev ? { ...prev, [field]: url } : null)
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (isLoading || submitted || (mode === 'create' && store)) return
    setErrors({})

    let result
    
    if (mode === 'create') {
      result = storeCreateSchema.safeParse(createForm)
    } else {
      result = storeUpdateSchema.safeParse(updateForm)
    }

    if (!result.success) {
      const flat = result.error.flatten()
      const fieldErrors: FormErrors = {}

      Object.entries(flat.fieldErrors).forEach(([key, msgs]) => {
        if (msgs?.[0]) fieldErrors[key] = msgs[0]
      })

      if (flat.fieldErrors.address) {
        fieldErrors.address = 'Verifique os campos de endereço'
      }

      setErrors(fieldErrors)
      return
    }

    if (mode === 'create' && (!imageFile || !bannerFile)) {
      setErrors({ image: 'Logo e banner são obrigatórios.' })
      return
    }

    try {
      setSubmitted(true)
      if (mode === 'create') {
        const request: StoreInput = {
          name: createForm.name, phone: createForm.phone, email: createForm.email,
          description: createForm.description, category_id: createForm.category_id,
          address: createForm.address,
        }
        const created = await stores.create(request, imageFile!, bannerFile!)
        setStore(created)
        notify('success', 'Loja criada. Ativando o acesso de artesão.')
        // A role é concedida pela outbox depois da criação. A tentativa é limitada.
        for (let attempt = 0; attempt < 5; attempt++) {
          await new Promise(resolve => setTimeout(resolve, 2000))
          try {
            const session = await refreshSession()
            if (!session.roles.includes('ARTISAN')) continue
            navigate('/artisan/dashboard')
            return
          } catch { /* A role pode ainda não ter sido propagada. */ }
        }
        setErrors({ general: 'Loja criada. O acesso de artesão ainda está sendo ativado. Atualize a sessão mais tarde.' })
      } else {
        if (!store) throw new Error('Loja não carregada')
        await stores.update(store.id, {
          description: updateForm?.description, phone: updateForm?.phone, email: updateForm?.email,
          address: updateForm?.address,
        }, imageFile, bannerFile)
        notify('success', 'Loja atualizada.')
        navigate('/artisan/dashboard')
      }
    } catch (error) {
      setErrors({ general: error instanceof ApiError ? error.message : 'Não foi possível salvar a loja.' })
    } finally {
      setSubmitted(false)
    }
  }

  // Loading state
  if (isLoading) {
    return (
      <div className="flex justify-center items-center min-h-[400px]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
          <p className="text-text/60 mt-4">Carregando loja...</p>
        </div>
      </div>
    )
  }

  // Dados para renderização
  const form = mode === 'create' ? createForm : (updateForm || EMPTY_CREATE_FORM)
  const isCreate = mode === 'create'

  return (
    <div className="flex flex-col gap-6 justify-center items-center min-h-screen py-8">
      <form onSubmit={handleSubmit} className="flex flex-col gap-6 max-w-3xl w-full px-4">
        
        <div className="text-center">
          <h2 className="font-title text-2xl text-primary font-bold">
            {isCreate ? 'Criar Minha Loja' : 'Editar Loja'}
          </h2>
          <p className="text-sm text-text/50 mt-1">
            {isCreate ? 'Configure sua loja e comece a vender' : 'Atualize as informações da sua loja'}
          </p>
        </div>

        {/* Informações básicas */}
        <div className="bg-card rounded-2xl p-6 flex flex-col gap-4">
          <h3 className="font-title text-lg text-primary">Informações da Loja</h3>

          {/* Nome - readonly na edição */}
          <Input
            label={isCreate ? "Nome da Loja*" : "Nome da Loja"}
            name="name"
            value={isCreate ? createForm.name : store?.name ?? ''}
            onChange={handleChange}
            placeholder="Ateliê das Flores"
            error={errors.name}
            disabled={!isCreate}
          />

          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium text-text">Descrição</label>
            <textarea
              name="description"
              value={form.description ?? ''}
              onChange={handleChange}
              placeholder="Conte um pouco sobre sua loja..."
              rows={3}
              className={`
                w-full rounded-2xl border border-primary/20 bg-surface
                px-4 py-3 text-sm text-text placeholder:text-text/40
                outline-none transition-colors resize-none
                focus:border-primary focus:ring-2 focus:ring-primary/20
                ${errors.description ? 'border-danger' : ''}
              `}
            />
            {errors.description && (
              <p className="text-xs text-danger">{errors.description}</p>
            )}
          </div>

          {/* Categoria - readonly na edição */}
          {isCreate ? (
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-medium text-text">Categoria*</label>
              <select
                name="category_id"
                value={createForm.category_id}
                onChange={handleChange}
                className={`
                  h-10 w-full rounded-full border border-primary/20 bg-surface
                  px-4 text-sm text-text outline-none transition-colors
                  focus:border-primary focus:ring-2 focus:ring-primary/20
                  ${errors.category_id ? 'border-danger' : ''}
                `}
              >
                <option value="" disabled>Selecione uma categoria</option>
                {categories.map(cat => (
                  <option key={cat.id} value={cat.id}>{cat.name}</option>
                ))}
              </select>
              {errors.category_id && (
                <p className="text-xs text-danger">{errors.category_id}</p>
              )}
            </div>
          ) : (
            <Input
              label="Categoria"
              value={store?.category.name ?? ''}
              disabled
            />
          )}

          <div className="grid grid-cols-2 gap-3">
            <Input label="Telefone*" name="phone" type="tel" value={isCreate ? createForm.phone : updateForm?.phone ?? ''} onChange={handleChange} error={errors.phone} maxLength={15} required={isCreate} />
            <Input label="E-mail*" name="email" type="email" value={isCreate ? createForm.email : updateForm?.email ?? ''} onChange={handleChange} error={errors.email} required={isCreate} />
          </div>
        </div>

        {/* Imagens */}
        <div className="bg-card rounded-2xl p-6 flex flex-col gap-4">
          <h3 className="font-title text-lg text-primary">Imagens</h3>

          {/* Logo */}
          <div className="flex flex-col gap-2">
            <p className="text-sm font-medium text-text">Logo da Loja</p>
            {form.image && (
              <img
                src={form.image}
                alt="Logo"
                className="w-20 h-20 rounded-full object-cover border-2 border-primary/20"
              />
            )}
            <label className="flex flex-col items-center justify-center gap-2 border-2 border-dashed border-primary/20 rounded-2xl p-6 cursor-pointer hover:border-primary/50 transition-colors">
              <Upload size={20} className="text-primary/40" />
              <span className="text-sm text-primary/60">
                {isCreate ? 'Clique para fazer upload da logo' : 'Clique para atualizar a logo'}
              </span>
              <span className="text-xs text-text/40">JPG, PNG, WEBP (máx. 5MB)</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={e => handleImageUpload('image', e.target.files)}
              />
            </label>
          </div>

          {/* Banner */}
          <div className="flex flex-col gap-2">
            <p className="text-sm font-medium text-text">Banner da Loja</p>
            {form.banner && (
              <img
                src={form.banner}
                alt="Banner"
                className="w-full h-32 rounded-2xl object-cover border-2 border-primary/20"
              />
            )}
            <label className="flex flex-col items-center justify-center gap-2 border-2 border-dashed border-primary/20 rounded-2xl p-6 cursor-pointer hover:border-primary/50 transition-colors">
              <Upload size={20} className="text-primary/40" />
              <span className="text-sm text-primary/60">
                {isCreate ? 'Clique para fazer upload do banner' : 'Clique para atualizar o banner'}
              </span>
              <span className="text-xs text-text/40">JPG, PNG, WEBP (máx. 5MB)</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={e => handleImageUpload('banner', e.target.files)}
              />
            </label>
          </div>
        </div>

        {errors.image && <p className="text-xs text-danger">{errors.image}</p>}

        {/* Endereço */}
        <div className="bg-card rounded-2xl p-6 flex flex-col gap-4">
          <h3 className="font-title text-lg text-primary">Endereço</h3>

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="CEP*"
              name="zip_code"
              value={form.address?.zip_code ?? ''}
              onChange={handleAddressChange}
              onBlur={() => void lookupZipCode()}
              placeholder="59965-000"
              maxLength={9}
              inputMode="numeric"
              error={errors.zip_code}
            />
            <Input
              label="Número*"
              name="number"
              value={form.address?.number || ''}
              onChange={handleAddressChange}
              placeholder="442"
            />
          </div>

          <Input
            label="Rua*"
            name="street"
            value={form.address?.street ?? ''}
            onChange={handleAddressChange}
            placeholder="Rua das Araucarias"
          />

          <Input
            label="Complemento"
            name="complement"
            value={form.address?.complement ?? ''}
            onChange={handleAddressChange}
            placeholder="Apto 101"
          />

          <Input
            label="Bairro*"
            name="neighborhood"
            value={form.address?.neighborhood ?? ''}
            onChange={handleAddressChange}
            placeholder="Centro"
          />

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Cidade*"
              name="city"
              value={form.address?.city ?? ''}
              onChange={handleAddressChange}
              placeholder="Alexandria"
            />
            <Input
              label="Estado (UF)*"
              name="state"
              value={form.address?.state ?? ''}
              onChange={handleAddressChange}
              placeholder="RN"
              maxLength={2}
            />
          </div>

          {errors.address && (
            <p className="text-xs text-danger">{errors.address}</p>
          )}
        </div>

        {/* Ações */}
        {errors.general && <p role="alert" className="text-sm text-danger">{errors.general}</p>}
        <div className="flex gap-3 justify-end">
          <Button
            type="button"
            variant="danger"
            onClick={() => navigate(-1)}
          >
            Cancelar
          </Button>
          <Button type="submit" variant='success' disabled={submitted || (isCreate && Boolean(store))}>
            {submitted ? 'Salvando...' : isCreate && store ? 'Loja criada' : isCreate ? 'Criar Loja' : 'Salvar Alterações'}
          </Button>
        </div>

      </form>
    </div>
  )
}
