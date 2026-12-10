import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import { useAuth } from '../../hooks/useAuth'

export function AccountConfirmed() {
  const { login } = useAuth()
  const [error, setError] = useState('')

  function enterSystem() {
    void login('/profile').catch(() => setError('Não foi possível abrir o login. Tente novamente.'))
  }

  return <div className="min-h-screen flex items-center justify-center p-6">
    <div className="bg-card rounded-2xl p-6 max-w-md w-full flex flex-col gap-4 text-center">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-success/10 text-2xl text-success" aria-hidden="true">✓</div>
      <h1 className="font-title text-xl font-bold text-primary">Conta confirmada</h1>
      <p className="text-sm text-text/70">Seu e-mail foi confirmado. A aba em que você iniciou o cadastro será direcionada para completar seu perfil.</p>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <Button onClick={enterSystem}>Entrar nesta aba</Button>
    </div>
  </div>
}
