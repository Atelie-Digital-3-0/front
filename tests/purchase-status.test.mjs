import test from 'node:test'
import assert from 'node:assert/strict'
import { purchaseStatus } from '../src/services/purchaseStatus.ts'

test('a compra só aparece entregue quando todas as lojas entregaram', () => {
  const purchase = { orders: [{ status: 'DELIVERED' }, { status: 'SHIPPED' }] }
  assert.equal(purchaseStatus(purchase), 'PROCESSING')
  purchase.orders[1].status = 'DELIVERED'
  assert.equal(purchaseStatus(purchase), 'DELIVERED')
})
