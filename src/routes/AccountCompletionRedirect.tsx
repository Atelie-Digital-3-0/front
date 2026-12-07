import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { useToast } from '../providers/toastContext'

export function AccountCompletionRedirect() {
  const { user, markAccountIncomplete } = useAuth()
  const navigate = useNavigate()
  const notify = useToast()

  useEffect(() => {
    if (!user?.accountIncomplete || window.sessionStorage.getItem('atelie.account-completion-notice') !== '1') return
    window.sessionStorage.removeItem('atelie.account-completion-notice')
    notify('warning', 'Complete seu cadastro para continuar.')
  }, [user?.accountIncomplete, notify])

  useEffect(() => {
    function onIncomplete() {
      markAccountIncomplete()
      notify('warning', 'Complete seu cadastro para continuar.')
      navigate('/profile')
    }
    window.addEventListener('atelie:account-incomplete', onIncomplete)
    return () => window.removeEventListener('atelie:account-incomplete', onIncomplete)
  }, [markAccountIncomplete, navigate, notify])

  return null
}
