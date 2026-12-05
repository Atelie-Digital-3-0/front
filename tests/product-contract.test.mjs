import test from 'node:test'
import assert from 'node:assert/strict'
import { createProductFormData } from '../src/services/productContract.ts'

test('distribui índices de imagens por variação sem reutilizá-los', async () => {
  const first = new File(['a'], 'a.png', { type: 'image/png' })
  const second = new File(['b'], 'b.png', { type: 'image/png' })
  const result = createProductFormData('Produto', '', [
    { price: 10, stock: 2, primary: true, images: [first] },
    { price: 12, stock: 3, primary: false, images: [second] },
  ])
  const request = JSON.parse(await result.get('request').text())
  assert.deepEqual(request.variations.map(variation => variation.image_indexes), [[0], [1]])
  assert.deepEqual(result.getAll('images'), [first, second])
  assert.equal(request.variations[0].primary, true)
})
