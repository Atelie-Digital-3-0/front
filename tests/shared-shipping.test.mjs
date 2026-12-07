import test from 'node:test'
import assert from 'node:assert/strict'
import { sharedShippingOptions } from '../src/services/sharedShipping.ts'

const quote = (store_id, service_id, carrier, price_in_cents, delivery_days) => ({
  store_id, service_id, carrier, price_in_cents, delivery_days,
  quote_id: `${store_id}-${service_id}-${carrier}`, expires_at: '2027-01-01T00:00:00Z',
})

test('oferece um serviço comum com custo somado, prazo máximo e uma cotação por loja', () => {
  const options = sharedShippingOptions([
    quote('a', 'express', 'Carrier', 1500, 2),
    quote('b', 'express', 'Carrier', 2200, 5),
    quote('a', 'economy', 'Carrier', 900, 7),
    quote('b', 'economy', 'Carrier', 1200, 9),
  ], ['a', 'b'])
  assert.deepEqual(options.map(option => option.service_id), ['economy', 'express'])
  assert.equal(options[1].price_in_cents, 3700)
  assert.equal(options[1].delivery_days, 5)
  assert.deepEqual(options[1].selections, [
    { store_id: 'a', quote_id: 'a-express-Carrier', service_id: 'express' },
    { store_id: 'b', quote_id: 'b-express-Carrier', service_id: 'express' },
  ])
})

test('omite serviços ausentes em alguma loja e não mistura transportadoras', () => {
  assert.deepEqual(sharedShippingOptions([
    quote('a', 'express', 'Carrier A', 1500, 2),
    quote('b', 'express', 'Carrier B', 2200, 5),
    quote('a', 'economy', 'Carrier A', 900, 7),
  ], ['a', 'b']), [])
  assert.equal(sharedShippingOptions([quote('a', 'express', 'Carrier A', 1500, 2)], ['a']).length, 1)
})
