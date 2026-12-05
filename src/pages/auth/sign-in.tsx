import { useEffect } from 'react'
import { useAuth } from '../../hooks/useAuth'

export function SignIn() {
  const { login } = useAuth()
  useEffect(() => { void login('/') }, [login])
  return <p className="p-8 text-text">Redirecionando para entrar...</p>
}
