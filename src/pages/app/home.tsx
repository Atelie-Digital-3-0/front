import {ProductCard} from '../../components/ui/ProductCard'
import {Carousel} from '../../components/ui/Carousel'
import { useEffect, useState } from 'react'
import { products, type Product } from '../../services/products'
import {Banner} from '../../components/ui/Banner'

export function Home(){
  const [items, setItems] = useState<Product[]>([])
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    products.search(new URLSearchParams({ page: '0', size: '8' })).then(result => {
      if (active) setItems(result.content)
    }).catch(() => { if (active) setError('Não foi possível carregar os produtos.') })
    return () => { active = false }
  }, [])
  return(<>
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
      <Banner
        title="13ª Feirinha da Barriguda"
        subtitle="Cidade de Alexandria-RN"
        variant="warm"
      />

      <Banner
        title="Coleção Casamento"
        subtitle="Detalhes feitos à mão"
        variant="light"
      />

    </div>
    <section className="min-w-0">
    <h2 className='text-2xl mb-6 font-bold'>Achadinhos</h2>
    {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    <Carousel>
      {items.map(product => (
        <ProductCard key={product.id} product={product} />
      ))}
    </Carousel>
  </section>
    
  </>)
}