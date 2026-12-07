import { useState, useEffect } from 'react'
import {Link, useNavigate} from 'react-router-dom'
import { Pencil, Trash2 } from 'lucide-react'
import { Table } from '../../../components/ui/Table'
import { Pagination } from '../../../components/ui/Pagination'
import { Button } from '../../../components/ui/Button'
import { DashboardTabs } from '../components/DashboardTabs'
import { ConfirmModal } from '../../../components/ui/ConfirmModal'
import { products, type Product } from '../../../services/products'
import { stores } from '../../../services/stores'
import { ApiError } from '../../../services/api'
import { useToast } from '../../../providers/toastContext'


type ArtisanProduct = {
  id: string
  name: string
  price: number
  stock: number
  is_active: boolean
  image?: string
}

const ITEMS_PER_PAGE = 4

function toRow(product: Product): ArtisanProduct {
  const variations = product.variations
  if (!variations.length) throw new Error('Produto sem variação retornado pela API')
  return {
    id: product.id, name: product.name,
    price: Math.min(...variations.map(variation => variation.price)),
    stock: variations.reduce((sum, variation) => sum + variation.stock, 0),
    is_active: true, // A consulta do backend retorna apenas produtos não excluídos.
    image: variations.find(variation => variation.primary)?.images[0]?.url ?? variations[0]?.images[0]?.url,
  }
}

export function ArtisanProducts() {
  const notify = useToast()
  const [page, setPage] = useState(1)
  const [rows, setRows] = useState<ArtisanProduct[]>([])
  const [totalPages, setTotalPages] = useState(0)
  const [storeId, setStoreId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const navigate = useNavigate()

  // Estados para o modal 
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false)
  const [productToDelete, setProductToDelete] = useState<ArtisanProduct | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  useEffect(() => {
    let active = true
    stores.mine().then(store => {
      if (!active) return
      setStoreId(store.id)
      return products.byStore(store.id, page - 1, ITEMS_PER_PAGE)
    }).then(result => {
      if (active && result) { setRows(result.content.map(toRow)); setTotalPages(result.total_pages) }
    }).catch(() => { if (active) setError('Não foi possível carregar os produtos.') })
    return () => { active = false }
  }, [page])


   // Abre o modal com o produto selecionado
  function handleOpenDeleteModal(product: ArtisanProduct) {
    setProductToDelete(product)
    setIsDeleteModalOpen(true)
  }

  // Fecha o modal
  function handleCloseDeleteModal() {
    setIsDeleteModalOpen(false)
    setProductToDelete(null)
  }

  // Confirma a exclusão
  async function handleConfirmDelete() {
    if (!productToDelete) return

    setIsDeleting(true)
    try {
      await products.delete(productToDelete.id)
      if (storeId) {
        const result = await products.byStore(storeId, page - 1, ITEMS_PER_PAGE)
        setRows(result.content.map(toRow)); setTotalPages(result.total_pages)
      }

      // Fecha o modal
      handleCloseDeleteModal()
      notify('success', 'Produto excluído.')

    } catch (error) {
      notify('error', error instanceof ApiError ? error.message : 'Não foi possível excluir o produto.')
    } finally {
      setIsDeleting(false)
    }
  }

  const COLUMNS = [
  {
    key: 'name',
    label: 'Nome do Produto',
    render: (row: ArtisanProduct) => (
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-surface shrink-0 overflow-hidden">
          {row.image
            ? <img src={row.image} alt={row.name} className="w-full h-full object-cover" />
            : <div className="w-full h-full bg-primary/10" />
          }
        </div>
        <span className="font-medium">{row.name}</span>
      </div>
    ),
  },
  {
    key: 'price',
    label: 'Preço',
    render: (row: ArtisanProduct) => (
      <span className="text-primary font-semibold">
        R$ {row.price.toFixed(2).replace('.', ',')}
      </span>
    ),
  },
  {
    key: 'stock',
    label: 'Estoque',
    render: (row: ArtisanProduct) => (
      <span className={row.stock === 0 ? 'text-text/40' : 'text-text'}>
        {row.stock === 0 ? 'None unid.' : `${row.stock} unid.`}
      </span>
    ),
  },
  {
    key: 'status',
    label: 'Status',
    render: (row: ArtisanProduct) => (
      <span className={`
        text-xs font-semibold px-3 py-1 rounded-full
        ${row.is_active
          ? 'bg-success/10 text-success'
          : 'bg-danger/10 text-danger'
        }
      `}>
        {row.is_active ? 'ATIVO' : 'INATIVO'}
      </span>
    ),
  },
  {
      key: 'actions',
      label: 'Ações',
      render: (row: ArtisanProduct) => (
      
        <div className="flex items-center justify-center gap-3">
          
          <Link 
            to={`/artisan/products/edit/${row.id}`}
            className="inline-flex items-center justify-center text-warning hover:text-warning/70 transition-colors cursor-pointer"
          >
            <Pencil size={16} />
          </Link> 

          <button 
            aria-label="Excluir" 
            className="inline-flex items-center justify-center text-danger hover:text-danger-dark transition-colors cursor-pointer"
            onClick={() => handleOpenDeleteModal(row)}
          >
            <Trash2 size={16} />
          </button>
        
        </div>
      ),
    }
  ]

  return (
    <div className="flex flex-col gap-6">
      <DashboardTabs />

      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <Table
        columns={COLUMNS}
        data={rows}
        emptyMessage="Nenhum produto cadastrado"
      />
    
      <div className="flex items-center justify-end">
        <Button size="md" variant="success" onClick={()=> navigate('/artisan/products/new')}>
          Adicionar Produto
        </Button>
      </div>
        <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage}  />

      {/* Modal de confirmação de exclusão */}
        <ConfirmModal
          isOpen={isDeleteModalOpen}
          onClose={handleCloseDeleteModal}
          onConfirm={handleConfirmDelete}
          title="Excluir produto"
          message={
            productToDelete
              ? `Tem certeza que deseja excluir "${productToDelete.name}"? Esta ação não pode ser desfeita.`
              : 'Tem certeza que deseja excluir este produto? Esta ação não pode ser desfeita.'
          }
          confirmText="Excluir"
          cancelText="Cancelar"
          variant="danger"
          isConfirming={isDeleting}
        />
    </div>
  )
}
