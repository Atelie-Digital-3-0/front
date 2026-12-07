import type { OrderStatus, Purchase } from './orders'

export function purchaseStatus(purchase: Purchase): OrderStatus {
  const statuses = purchase.orders.map(order => order.status)
  if (!statuses.length) return 'PENDING'
  return statuses.every(status => status === statuses[0]) ? statuses[0] : 'PROCESSING'
}
