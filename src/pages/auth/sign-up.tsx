import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { useAuth } from '../../hooks/useAuth'

export function SignUp() {
  const { register } = useAuth()
  const [searchParams] = useSearchParams()
  const [popupBlocked, setPopupBlocked] = useState(false)
  const popupFlow = searchParams.get('flow') === 'registration'

  useEffect(() => {
    if (popupFlow) void register()
  }, [popupFlow, register])

  function openRegistration() {
    const url = new URL('/auth/sign-up?flow=registration', window.location.origin)
    const popup = window.open(url.href, 'atelie-registration')
    if (!popup) setPopupBlocked(true)
  }

  if (popupFlow) return <p className="p-8 text-text">Redirecionando para cadastro...</p>

  return <div className="min-h-screen flex items-center justify-center p-6">
    <div className="bg-card rounded-2xl p-6 max-w-md w-full flex flex-col gap-4 text-center">
      <h1 className="font-title text-xl font-bold text-primary">Criar conta</h1>
      <p className="text-sm text-text/70">O cadastro será aberto em outra aba. Depois de confirmar seu e-mail, esta aba entrará automaticamente e abrirá o formulário para completar seu cadastro.</p>
      {popupBlocked && <p role="alert" className="text-sm text-danger">O navegador bloqueou a nova aba. Permita pop-ups para este site e tente novamente.</p>}
      <Button onClick={openRegistration}>Continuar cadastro</Button>
    </div>
  </div>
}
