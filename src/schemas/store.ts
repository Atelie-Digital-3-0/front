import { z } from 'zod'

export const addressSchema = z.object({
  street: z.string().max(255),
  number: z.string().min(1, 'Número é obrigatório').max(20),
  neighborhood: z.string().max(255),
  city: z.string().max(100),
  state: z.string().length(2, 'UF deve ter 2 letras'),
  zip_code: z.string().regex(/^\d{5}-?\d{3}$/, 'CEP inválido'),
  complement: z.string().max(255).nullable(),
})

export const categorySchema = z.object({ id: z.uuid(), name: z.string() })

export const storeCreateSchema = z.object({
  name: z.string().min(3, 'Nome deve ter pelo menos 3 caracteres').max(150),
  phone: z.string().regex(/^(?:\+55\s?)?\(?[1-9][0-9]\)?\s?9?[0-9]{4}-?[0-9]{4}$/, 'Telefone inválido'),
  email: z.email('Email inválido').max(254),
  description: z.string().max(500).nullable(),
  category_id: z.uuid('Selecione uma categoria'),
  image: z.string().nullable(),
  banner: z.string().nullable(),
  address: addressSchema,
})

export const storeUpdateSchema = z.object({
  description: z.string().max(500).nullable().optional(),
  phone: z.string().regex(/^(?:\+55\s?)?\(?[1-9][0-9]\)?\s?9?[0-9]{4}-?[0-9]{4}$/).optional(),
  email: z.email().max(254).optional(),
  image: z.string().nullable().optional(),
  banner: z.string().nullable().optional(),
  address: addressSchema.partial().optional(),
})

export type Address = z.infer<typeof addressSchema>
export type Category = z.infer<typeof categorySchema>
export type StoreCreate = z.infer<typeof storeCreateSchema>
export type StoreUpdate = z.infer<typeof storeUpdateSchema>
export type StorePublic = import('../services/stores').Store
