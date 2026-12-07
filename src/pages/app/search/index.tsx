import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ProductCard } from '../../../components/ui/ProductCard'
import { products, type Product } from '../../../services/products'
import { stores } from '../../../services/stores'
import { Pagination } from '../../../components/ui/Pagination'
import { trackEvent } from '../../../observability/telemetry'

function resultsBucket(total: number): string {
  if (total === 0) return '0'
  if (total <= 10) return '1-10'
  if (total <= 50) return '11-50'
  return '50+'
}

export function SearchPage() {
  const [searchParams] = useSearchParams()
  const query = searchParams.get('q') ?? ''
  const categoryId = searchParams.get('categoryId') ?? ''
  const [page, setPage] = useState(1)
  const [items, setItems] = useState<Product[]>([])
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  const [categoryName, setCategoryName] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    const params = new URLSearchParams({ page: String(page - 1), size: '20' })
    if (query) params.set('q', query)
    if (categoryId) params.set('categoryId', categoryId)
    products.search(params).then(result => {
      if (!active) return
      setItems(result.content); setTotal(result.total_elements); setTotalPages(result.total_pages); setError('')
      // Nunca o termo digitado (pode conter PII): só o tipo de busca e se achou algo.
      trackEvent('search_performed', {
        has_query: Boolean(query), has_category: Boolean(categoryId), page,
        results: resultsBucket(result.total_elements),
      })
    }).catch(() => { if (active) setError('Não foi possível buscar os produtos.') })
    return () => { active = false }
  }, [query, categoryId, page])

  useEffect(() => {
    if (!categoryId) return
    let active = true
    stores.categories().then(categories => {
      if (active) setCategoryName(categories.find(category => category.id === categoryId)?.name ?? '')
    }).catch(() => { if (active) setCategoryName('') })
    return () => { active = false }
  }, [categoryId])

  const title = query ? `Resultados para "${query}"` : categoryId ? `Categoria: ${categoryName || 'Selecionada'}` : 'Todos os produtos'

  return <div className="flex flex-col gap-6">
    <div className="flex items-center justify-between">
      <h2 className="text-2xl">{title}</h2>
      <span className="text-sm text-text/50">{total} produtos encontrados</span>
    </div>
    {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    {items.length > 0 ? <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
      {items.map(product => <ProductCard key={product.id} product={product} />)}
    </div> : !error && <div className="flex flex-col items-center justify-center py-20 gap-3 text-center">
      <p className="text-xl font-semibold text-primary">Nenhum produto encontrado</p>
      <p className="text-sm text-text/50">Tente buscar por outro termo ou explore as categorias</p>
    </div>}
    {totalPages > 1 && <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />}
  </div>
}
