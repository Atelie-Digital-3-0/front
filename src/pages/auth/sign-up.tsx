import { useEffect } from 'react'
import { useAuth } from '../../hooks/useAuth'

export function SignUp() {
  const { register } = useAuth()
  useEffect(() => { void register() }, [register])
  return <p className="p-8 text-text">Redirecionando para cadastro...</p>
}
