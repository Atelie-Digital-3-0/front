import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import { useAuth } from '../../hooks/useAuth'

export function Callback() {
  const { authError, login } = useAuth()
  const [retryError, setRetryError] = useState('')

  return <div className="min-h-screen flex items-center justify-center p-6">
    <div className="bg-card rounded-2xl p-6 max-w-md w-full flex flex-col gap-4 text-center">
      <h1 className="font-title text-xl font-bold text-primary">Não foi possível concluir o acesso</h1>
      <p role="alert" className="text-sm text-text/70">{authError || 'A resposta de autenticação não pôde ser processada.'}</p>
      <p className="text-xs text-text/50">Inicie uma nova tentativa de login.</p>
      {retryError && <p role="alert" className="text-sm text-danger">{retryError}</p>}
      <Button onClick={() => { void login('/').catch(() => setRetryError('Não foi possível abrir o login.')) }}>Entrar novamente</Button>
    </div>
  </div>
}
