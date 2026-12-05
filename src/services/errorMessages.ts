import { ApiError } from './api.ts'

export function friendlyError(error: unknown, fallback: string): string {
  if (!(error instanceof ApiError)) return fallback
  const message = error.rawMessage.toLowerCase()
  if (error.status === 409) {
    if (message.includes('cpf') && (message.includes('email') || message.includes('e-mail'))) {
      return 'Este CPF ou e-mail já está cadastrado.'
    }
    if (message.includes('email') || message.includes('e-mail')) return 'Este e-mail já está em uso.'
    if (message.includes('cpf')) return 'Este CPF já está cadastrado.'
    return 'Estes dados já estão cadastrados ou foram alterados. Confira e tente novamente.'
  }
  if (error.status === 401) return 'Sua sessão expirou. Entre novamente para continuar.'
  if (error.status === 403 && error.message === 'ACCOUNT_INCOMPLETE') return 'Complete seu cadastro para continuar.'
  if (error.status === 429) return 'Muitas tentativas. Aguarde um instante e tente novamente.'
  if (error.status >= 500) return 'O serviço está temporariamente indisponível. Tente novamente em instantes.'
  return fallback
}
