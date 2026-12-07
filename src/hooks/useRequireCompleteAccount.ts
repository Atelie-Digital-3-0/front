import { useNavigate } from 'react-router-dom'
import { useAuth } from './useAuth'
import { useToast } from '../providers/toastContext'

export function useRequireCompleteAccount() {
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const notify = useToast()

  return async (): Promise<boolean> => {
    if (!user) {
      await login(window.location.pathname + window.location.search)
      return false
    }
    if (user.accountIncomplete) {
      notify('warning', 'Complete seu cadastro para continuar.')
      navigate('/profile')
      return false
    }
    return true
  }
}
