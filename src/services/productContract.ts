export type ProductVariationInput = {
  price: number; stock: number; primary: boolean; images: File[]
  weight?: number | null; length?: number | null; width?: number | null; height?: number | null
  sku?: string | null; color?: string | null; size?: string | null
}

export function createProductFormData(name: string, description: string, variations: ProductVariationInput[]): FormData {
  if (variations.length === 0 || variations.filter(variation => variation.primary).length !== 1) {
    throw new Error('O produto deve ter exatamente uma variação principal')
  }
  const data = new FormData()
  const files: File[] = []
  const payload = {
    name, description,
    variations: variations.map(variation => {
      const imageIndexes = variation.images.map(image => { files.push(image); return files.length - 1 })
      return {
        price: variation.price, stock: variation.stock, primary: variation.primary,
        weight: variation.weight || null, length: variation.length || null,
        width: variation.width || null, height: variation.height || null,
        sku: variation.sku || null, color: variation.color || null, size: variation.size || null,
        image_indexes: imageIndexes,
      }
    }),
  }
  data.append('request', new Blob([JSON.stringify(payload)], { type: 'application/json' }))
  files.forEach(file => data.append('images', file))
  return data
}
