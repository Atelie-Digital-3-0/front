import test from 'node:test'
import assert from 'node:assert/strict'
import { storeFormData } from '../src/services/storeFormData.ts'

test('multipart de loja preserva request JSON e partes de arquivo do controller', async () => {
  const image = new File(['logo'], 'logo.png', { type: 'image/png' })
  const banner = new File(['banner'], 'banner.webp', { type: 'image/webp' })
  const data = storeFormData({ name: 'Loja', phone: '84999999999', email: 'a@b.com', description: null,
    category_id: '00000000-0000-0000-0000-000000000001', address: { street: 'Rua', number: 'S/N', neighborhood: 'Centro', city: 'Natal', state: 'RN', zip_code: '59000000', complement: '' } }, image, banner)
  assert.equal(data.get('image'), image)
  assert.equal(data.get('banner'), banner)
  assert.equal(data.get('request').type, 'application/json')
  const request = JSON.parse(await data.get('request').text())
  assert.equal(request.address.number, 'S/N')
  assert.equal('pix_key' in request, false)
})
