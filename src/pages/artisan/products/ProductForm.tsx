// src/pages/artisan/products/ProductForm.tsx
import { useState, useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Plus, Trash2, Upload, X } from 'lucide-react'
import { Input } from '../../../components/ui/Input'
import { Button } from '../../../components/ui/Button'
import type { ProductVariationCreate } from '../../../schemas/product'
import { productCreateSchema } from '../../../schemas/product'
import { products, type Product } from '../../../services/products'
import { stores } from '../../../services/stores'
import { createProductFormData } from '../../../services/productContract'
import { ApiError } from '../../../services/api'
import { useToast } from '../../../providers/toastContext'

type ProductFormProps = {
  mode: 'create' | 'edit'
}

const EMPTY_VARIATION: ProductVariationCreate = {
  price: 0,
  weight: 0,
  length: 0,
  width: 0,
  height: 0,
  sku: null,
  stock: 0,
  color: null,
  size: null,
  images: [],
}

type FormErrors = Partial<Record<string, string>>

export function ProductForm({ mode }: ProductFormProps) {
  const navigate = useNavigate()
  const notify = useToast()
  const { id } = useParams()

  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [variations, setVariations] = useState<ProductVariationCreate[]>([{ ...EMPTY_VARIATION }])
  const [errors, setErrors] = useState<FormErrors>({})
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isLoading, setIsLoading] = useState(mode === 'edit')
  const [loadedProduct, setLoadedProduct] = useState<Product | null>(null)
  const [variationIds, setVariationIds] = useState<(string | null)[]>([])
  const [removedVariationIds, setRemovedVariationIds] = useState<string[]>([])
  const [filePreviews, setFilePreviews] = useState<{ file: File; url: string }[][]>([[]])

  // Carregar dados do produto se for edição
 

  async function loadProduct(productId: string) {
    try {
      setIsLoading(true)
      
      const product = await products.get(productId)
      setLoadedProduct(product)
      setVariationIds(product.variations.map(variation => variation.id))
      setFilePreviews(product.variations.map(() => []))

      // Preenche o formulário
      setName(product.name)
      setDescription(product.description ?? '')
      setVariations(product.variations.map(v => ({
        price: v.price,
        weight: v.weight ?? 0,
        length: v.length ?? 0,
        width: v.width ?? 0,
        height: v.height ?? 0,
        sku: v.sku,
        stock: v.stock,
        color: v.color,
        size: v.size,
        images: v.images.map(img => ({
          url: img.url,
          is_primary: img.display_order === 0,
        })),
      })))
    } catch (error) {
      setErrors({ name: error instanceof ApiError ? error.message : 'Não foi possível carregar o produto.' })
    } finally {
      setIsLoading(false)
    }
  }


  useEffect(() => {
    if (mode === 'edit' && id) {
      void Promise.resolve().then(() => loadProduct(id))
    }
  }, [mode, id])

  // ── variação handlers
  function handleVariationChange(
    index: number,
    field: keyof ProductVariationCreate,
    value: string | number | null,
  ) {
    setVariations(prev => prev.map((v, i) =>
      i === index ? { ...v, [field]: value } : v
    ))
  }

  function addVariation() {
    setVariations(prev => [...prev, { ...EMPTY_VARIATION }])
    setVariationIds(prev => [...prev, null])
    setFilePreviews(prev => [...prev, []])
  }

  function removeVariation(index: number) {
    const existingId = variationIds[index]
    if (mode === 'edit' && existingId) setRemovedVariationIds(prev => [...prev, existingId])
    setVariationIds(prev => prev.filter((_, i) => i !== index))
    setFilePreviews(prev => prev.filter((_, i) => i !== index))
    setVariations(prev => prev.filter((_, i) => i !== index))
  }

  // imagem handlers
  function handleImageUpload(index: number, files: FileList | null) {
    if (!files) return
    const newFiles = Array.from(files)
    if (newFiles.some(file => !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) || variations[index].images.length + newFiles.length > 6) {
      setErrors({ variations: 'Use até 6 imagens por variação, JPG/PNG/WEBP de até 5 MB.' })
      return
    }
    const urls = Array.from(files).map((file, i) => ({
      url: URL.createObjectURL(file),
      is_primary: i === 0,
    }))
    setFilePreviews(prev => prev.map((items, i) => i === index ? [...items, ...newFiles.map((file, fileIndex) => ({ file, url: urls[fileIndex].url }))] : items))
    setVariations(prev => prev.map((v, i) =>
      i === index ? { ...v, images: [...v.images, ...urls] } : v
    ))
  }

  function removeImage(varIndex: number, imgIndex: number) {
    const url = variations[varIndex].images[imgIndex]?.url
    setFilePreviews(prev => prev.map((items, i) => i === varIndex ? items.filter(item => item.url !== url) : items))
    setVariations(prev => prev.map((v, i) =>
      i === varIndex
        ? { ...v, images: v.images.filter((_, j) => j !== imgIndex) }
        : v
    ))
  }

  function setPrimaryImage(varIndex: number, imgIndex: number) {
    if (mode === 'edit') {
      setErrors({ variations: 'A API atual não permite alterar a imagem principal de um produto existente.' })
      return
    }
    setVariations(prev => prev.map((v, i) =>
      i === varIndex
        ? { ...v, images: v.images.map((img, j) => ({ ...img, is_primary: j === imgIndex })) }
        : v
    ))
  }

  // submit
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (isSubmitting) return
    setErrors({})

    const result = productCreateSchema.safeParse({ name, description, variations })

    if (!result.success) {
      const flat = result.error.flatten()
      const fieldErrors: FormErrors = {}
      if (flat.fieldErrors.name) fieldErrors.name = flat.fieldErrors.name[0]
      if (flat.fieldErrors.description) fieldErrors.description = flat.fieldErrors.description[0]
      if (flat.fieldErrors.variations) fieldErrors.variations = flat.fieldErrors.variations[0]
      setErrors(fieldErrors)
      return
    }

    setIsSubmitting(true)
    try {
      if (mode === 'create') {
        const store = await stores.mine()
        const data = createProductFormData(name, description, variations.map((variation, index) => ({
          ...variation, primary: index === 0,
          images: [...filePreviews[index]]
            .sort((a, b) => Number(variation.images.find(image => image.url === b.url)?.is_primary) - Number(variation.images.find(image => image.url === a.url)?.is_primary))
            .map(item => item.file),
        })))
        await products.create(store.id, data)
      } else {
        if (!id || !loadedProduct) throw new Error('Produto não carregado')
        await products.update(id, { name, description })
        const knownIds = new Set(loadedProduct.variations.map(item => item.id))
        for (let index = 0; index < variations.length; index++) {
          const variationId = variationIds[index]
          const variation = variations[index]
          const payload = {
            price: variation.price, stock: variation.stock, weight: variation.weight || null,
            length: variation.length || null, width: variation.width || null, height: variation.height || null,
            sku: variation.sku, color: variation.color, size: variation.size,
          }
          const newFiles = filePreviews[index].map(item => item.file)
          if (!variationId) {
            const created = await products.addVariation(id, { ...payload, primary: false }, newFiles)
            const added = created.variations.find(item => !knownIds.has(item.id))
            if (!added) throw new Error('Não foi possível identificar a nova variação.')
            knownIds.add(added.id)
            setVariationIds(current => current.map((value, position) => position === index ? added.id : value))
            continue
          }
          await products.updateVariation(id, variationId, payload)
          if (newFiles.length) await products.addVariationImages(id, variationId, newFiles)
          const originals = loadedProduct.variations.find(item => item.id === variationId)?.images ?? []
          const currentUrls = new Set(variation.images.map(image => image.url))
          for (const image of originals) {
            if (!currentUrls.has(image.url)) await products.deleteVariationImage(id, variationId, image.id)
          }
        }
        for (const variationId of removedVariationIds) await products.deleteVariation(id, variationId)
      }

      notify('success', mode === 'create' ? 'Produto criado.' : 'Produto atualizado.')
      navigate('/artisan/products')
    } catch (error) {
      setErrors({ name: error instanceof ApiError ? error.message : 'Erro ao salvar produto. Tente novamente.' })
    } finally {
      setIsSubmitting(false)
    }
  }

  // Loading state
  if (isLoading) {
    return (
      <div className="flex justify-center items-center min-h-[400px]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
          <p className="text-text/60 mt-4">Carregando produto...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6 justify-center items-center">
      <form onSubmit={handleSubmit} className="flex flex-col gap-6 max-w-3xl w-full">
        
        {/* Header */}
        <div className="text-center">
          <h2 className="font-title text-3xl text-primary font-bold">
            {mode === 'create' ? 'Cadastro do Produto' : 'Editar Produto'}
          </h2>
          <p className="text-sm text-text/50 mt-1">
            {mode === 'create'
              ? 'Crie e personalize seu produto com variantes e atributos'
              : 'Atualize as informações do seu produto'}
          </p>
        </div>

        {/* Informações do Produto */}
        <div className="bg-card rounded-2xl p-6 flex flex-col gap-4">
          <h3 className="font-title text-lg text-primary">Informações do Produto</h3>

          <Input
            label="Nome*"
            value={name}
            onChange={e => setName(e.target.value)}
            placeholder="Digite o nome do produto"
            error={errors.name}
          />

          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium text-text">Descrição*</label>
            <textarea
              value={description}
              onChange={e => setDescription(e.target.value)}
              placeholder="Descreva o produto"
              rows={4}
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
        </div>

        {/* Variações */}
        {variations.map((variation, varIndex) => (
          <div key={varIndex} className="bg-card rounded-2xl p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h3 className="font-title text-lg text-primary">
                Variação {varIndex + 1}
              </h3>
              {variations.length > 1 && (
                <button
                  type="button"
                  onClick={() => removeVariation(varIndex)}
                  className="text-danger hover:text-danger-dark transition-colors"
                  aria-label="Remover variação"
                >
                  <Trash2 size={16} />
                </button>
              )}
            </div>

            {/* Atributos */}
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Cor"
                value={variation.color ?? ''}
                onChange={e => handleVariationChange(varIndex, 'color', e.target.value || null)}
                placeholder="Rosa Bebê"
              />
              <Input
                label="Tamanho"
                value={variation.size ?? ''}
                onChange={e => handleVariationChange(varIndex, 'size', e.target.value || null)}
                placeholder="P / M / G / U"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Preço (R$)*"
                type="number"
                value={variation.price || ''}
                onChange={e => handleVariationChange(varIndex, 'price', Number(e.target.value))}
                placeholder="0,00"
                min={0}
                step={0.01}
              />
              <Input
                label="Estoque*"
                type="number"
                value={variation.stock || ''}
                onChange={e => handleVariationChange(varIndex, 'stock', Number(e.target.value))}
                placeholder="0"
                min={0}
              />
            </div>

            <Input
              label="SKU"
              value={variation.sku ?? ''}
              onChange={e => handleVariationChange(varIndex, 'sku', e.target.value || null)}
              placeholder="LAC-001-ROSA"
            />

            {/* Dimensões */}
            <div>
              <p className="text-sm font-medium text-text mb-2">Dimensões (cm) e Peso (kg)</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <Input
                  label="Comprimento"
                  type="number"
                  value={variation.length || ''}
                  onChange={e => handleVariationChange(varIndex, 'length', Number(e.target.value))}
                  placeholder="0"
                  min={0}
                  step={0.1}
                />
                <Input
                  label="Largura"
                  type="number"
                  value={variation.width || ''}
                  onChange={e => handleVariationChange(varIndex, 'width', Number(e.target.value))}
                  placeholder="0"
                  min={0}
                  step={0.1}
                />
                <Input
                  label="Altura"
                  type="number"
                  value={variation.height || ''}
                  onChange={e => handleVariationChange(varIndex, 'height', Number(e.target.value))}
                  placeholder="0"
                  min={0}
                  step={0.1}
                />
                <Input
                  label="Peso (kg)"
                  type="number"
                  value={variation.weight || ''}
                  onChange={e => handleVariationChange(varIndex, 'weight', Number(e.target.value))}
                  placeholder="0"
                  min={0}
                  step={0.01}
                />
              </div>
            </div>

            {/* Upload de imagens */}
            <div className="flex flex-col gap-2">
              <p className="text-sm font-medium text-text">Imagens</p>

              {variation.images.length > 0 && (
                <div className="flex gap-2 flex-wrap">
                  {variation.images.map((img, imgIndex) => (
                    <div key={imgIndex} className="relative group">
                      <img
                        src={img.url}
                        alt=""
                        className={`
                          w-20 h-20 rounded-xl object-cover cursor-pointer border-2 transition-colors
                          ${img.is_primary ? 'border-primary' : 'border-transparent'}
                        `}
                        onClick={() => setPrimaryImage(varIndex, imgIndex)}
                      />
                      {img.is_primary && (
                        <span className="absolute bottom-1 left-1 text-[10px] bg-primary text-white rounded px-1">
                          Principal
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => removeImage(varIndex, imgIndex)}
                        className="absolute -top-1.5 -right-1.5 bg-danger text-white rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <X size={10} />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <label className={`
                flex flex-col items-center justify-center gap-2
                border-2 border-dashed border-primary/20 rounded-2xl
                p-8 cursor-pointer hover:border-primary/50 transition-colors
              `}>
                <Upload size={24} className="text-primary/40" />
                <span className="text-sm text-primary/60">Clique para fazer upload da imagem</span>
                <span className="text-xs text-text/40">Formatos suportados: JPG, PNG, WEBP (máx. 5MB)</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  className="hidden"
                  onChange={e => handleImageUpload(varIndex, e.target.files)}
                />
              </label>
            </div>
          </div>
        ))}

        {errors.variations && (
          <p className="text-xs text-danger">{errors.variations}</p>
        )}

        {/* Adicionar variação */}
        <button
          type="button"
          onClick={addVariation}
          className="flex items-center justify-center gap-2 border-2 border-dashed border-primary/20 rounded-2xl p-4 text-sm text-primary/60 hover:border-primary/50 hover:text-primary transition-colors"
        >
          <Plus size={16} />
          Adicionar outra variação
        </button>

        {/* Ações */}
        <div className="flex gap-3 justify-end">
          <Button
            type="button"
            variant="danger"
            onClick={() => navigate('/artisan/products')}
          >
            Cancelar
          </Button>
          <Button type="submit" variant="success" disabled={isSubmitting}>
            {isSubmitting
              ? (mode === 'create' ? 'Cadastrando...' : 'Salvando...')
              : (mode === 'create' ? 'Cadastrar Produto' : 'Salvar Alterações')
            }
          </Button>
        </div>

      </form>
    </div>
  )
}
