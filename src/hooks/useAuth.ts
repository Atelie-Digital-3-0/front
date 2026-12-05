import { useContext } from 'react'
import { AuthContext } from '../providers/authContext'

export function useAuth() {
  return useContext(AuthContext)
}
