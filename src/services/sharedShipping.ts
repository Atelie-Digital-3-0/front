import type { ShippingOption, ShippingSelection } from './checkouts'

export type SharedShippingOption = {
  service_id: string
  carrier: string
  price_in_cents: number
  delivery_days: number
  selections: ShippingSelection[]
}

export function sharedShippingOptions(options: ShippingOption[], storeIds: string[]): SharedShippingOption[] {
  const requiredStores = new Set(storeIds)
  if (!requiredStores.size) return []
  const groups = new Map<string, Map<string, ShippingOption>>()
  for (const option of options) {
    if (!requiredStores.has(option.store_id)) continue
    const key = `${option.service_id}\u0000${option.carrier}`
    const byStore = groups.get(key) ?? new Map<string, ShippingOption>()
    byStore.set(option.store_id, option)
    groups.set(key, byStore)
  }
  return [...groups.values()].filter(byStore => byStore.size === requiredStores.size).map(byStore => {
    const quotes = [...byStore.values()]
    return {
      service_id: quotes[0].service_id,
      carrier: quotes[0].carrier,
      price_in_cents: quotes.reduce((sum, quote) => sum + quote.price_in_cents, 0),
      delivery_days: Math.max(...quotes.map(quote => quote.delivery_days)),
      selections: quotes.map(quote => ({
        store_id: quote.store_id, quote_id: quote.quote_id, service_id: quote.service_id,
      })),
    }
  }).sort((left, right) => left.price_in_cents - right.price_in_cents || left.delivery_days - right.delivery_days)
}
