import type { PaymentStatus } from './checkouts'
import type { OrderStatus, ShipmentStatus } from './orders'

export const orderStatusLabel: Record<OrderStatus, string> = {
  PENDING: 'Pendente', PAID: 'Pago', PROCESSING: 'Em preparação', SHIPPED: 'Enviado',
  DELIVERED: 'Entregue', EXPIRED: 'Expirado', REFUSED: 'Recusado', CANCELLED: 'Cancelado',
}

export const shipmentStatusLabel: Record<ShipmentStatus, string> = {
  PENDING: 'Aguardando etiqueta', LABEL_REQUESTED: 'Etiqueta solicitada',
  LABEL_PURCHASED: 'Etiqueta comprada', LABEL_GENERATED: 'Etiqueta gerada',
  SHIPPED: 'Em transporte', DELIVERED: 'Entregue', CANCELLED: 'Cancelado',
}

export const paymentStatusLabel: Record<PaymentStatus, string> = {
  CREATING: 'Criando cobrança', PENDING: 'Aguardando pagamento',
  CREATION_UNKNOWN: 'Confirmando criação', PAID: 'Pago', EXPIRED: 'Expirado',
  CANCELLED: 'Cancelado', FAILED: 'Falhou',
}

export const withdrawalStatusLabel = {
  REQUESTED: 'Solicitado', PROCESSING: 'Em processamento', COMPLETED: 'Concluído',
  FAILED: 'Falhou', UNKNOWN: 'Aguardando confirmação',
} as const
