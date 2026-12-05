import { useNavigate, useLocation } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { accounts, type AccountResponse } from '../../../services/accounts'
import { PersonalData } from './PersonalData'
import { AddressTab } from './AddressTab' 
import { BecomeArtisan } from './BecomeArtisan'
import { AccountCompletion } from './AccountCompletion'
import { useAuth } from '../../../hooks/useAuth'

type Tab = 'personal' | 'address' | 'artisan'


const BASE_TABS: { key: Tab; label: string; path: string }[] = [
  { key: 'personal', label: 'Dados Pessoais', path: '/profile' },
  { key: 'address', label: 'Endereço', path: '/profile/address' },
  { key: 'artisan', label: 'Mudar para vendedor', path: '/profile/change-artisan' },
]

export function Profile() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [account, setAccount] = useState<AccountResponse | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (user?.accountIncomplete) return
    let active = true
    accounts.me().then(value => { if (active) setAccount(value) }).catch(() => {
      if (active) setError('Não foi possível carregar o perfil.')
    })
    return () => { active = false }
  }, [user?.accountIncomplete])

  if (user?.accountIncomplete) return <AccountCompletion />

  const artisan = user?.roles.includes('ARTISAN') === true
  const tabs = artisan ? BASE_TABS.filter(tab => tab.key !== 'artisan') : BASE_TABS

  // Descobrimos a aba ativa olhando para a URL atual
  const activeTab = tabs.find(tab => location.pathname === tab.path)?.key || 'personal'

  // Função que navega para o path da aba clicada
  const handleTabChange = (path: string) => {
    navigate(path)
  }

  return (
    <div className="flex flex-col gap-6">
      <h2 className="font-title text-2xl text-primary">Configurações do Perfil</h2>

      {/* Tabs */}
      <div className="flex items-center gap-2 flex-wrap">
        {tabs.map(tab => (
          <button
            key={tab.key}
            onClick={() => handleTabChange(tab.path)} // Usa o path aqui
            className={`
              px-5 py-2 rounded-full text-sm font-medium transition-colors border
              ${activeTab === tab.key
                ? 'bg-warning text-white border-warning shadow-md'
                : 'border-primary/20 text-text/60 hover:border-primary/40 hover:text-primary '
              }
            `}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Renderização condicional baseada na aba ativa */}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      {!account && !error && <p className="text-sm text-text/60">Carregando perfil...</p>}
      {account && activeTab === 'personal' && <PersonalData user={account} onUpdated={setAccount} />}
      {account && activeTab === 'address' && <AddressTab />}
      {!artisan && activeTab === 'artisan' && <BecomeArtisan />}
    </div>
  )
}
