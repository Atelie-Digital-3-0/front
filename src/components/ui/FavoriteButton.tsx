import {Heart} from 'lucide-react'
import {useState} from 'react'
import { isAccountIncompleteError } from '../../services/api'


type FavoriteButtonProps ={
  initialFavorite?: boolean
  onChange?: (favorited: boolean) => Promise<boolean | void>
}


export function FavoriteButton({initialFavorite = false, onChange}: FavoriteButtonProps) {

  const [favorited, setFavorited] = useState(initialFavorite)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function handleToggle(event: React.MouseEvent<HTMLButtonElement>) {
    event.preventDefault()
    event.stopPropagation()
    if (busy || !onChange) return
    const next = !favorited
    setBusy(true)
    setError('')
    try {
      if (await onChange(next) !== false) setFavorited(next)
    } catch (caught) {
      if (isAccountIncompleteError(caught)) return
      setError('Não foi possível atualizar o favorito.')
    } finally {
      setBusy(false)
    }
  }

  
  return(
    <button
      type="button"
      aria-label={favorited ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
      title={error || undefined}
      disabled={busy}
      onClick={event => { void handleToggle(event) }}
      className='bg-background rounded-full p-1.5 transition-colors hover:scale-110 cursor-pointer'
    >
      
    <Heart
      size={24}
      className={favorited ? 'text-primary fill-primary' : 'text-primary'}
    />  
    
    </button>
  )
}
