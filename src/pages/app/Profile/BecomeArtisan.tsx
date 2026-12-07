import { Link } from 'react-router-dom'

export function BecomeArtisan() {
  return (
    <div className="bg-card rounded-2xl p-6">
      <div className="flex flex-col gap-4">
        <div>
          <h3 className="font-title text-xl text-primary mb-2 font-bold">
            Você também cria produtos artesanais?
          </h3>
          <p className="text-text/70 mb-1">
            Você pode criar uma loja para apresentar seus produtos no Ateliê Digital.
          </p>
          <p className="text-sm text-text/50">
            Após a criação da loja, o acesso de artesão será atualizado pelo sistema.
          </p>
        </div>

        <div className="bg-surface rounded-xl p-4 mt-2">
          <h4 className="font-semibold text-text mb-3">Benefícios de ser vendedor:</h4>
          <ul className="space-y-2 text-sm text-text/70">
            <li className="flex items-start gap-2">
              <span className="text-success font-bold">✓</span>
              <span>Crie e gerencie sua própria loja</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-success font-bold">✓</span>
              <span>Publique produtos artesanais</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-success font-bold">✓</span>
              <span>Acompanhe pedidos e vendas</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-success font-bold">✓</span>
              <span>Continue comprando normalmente</span>
            </li>
          </ul>
        </div>

        <div className="flex gap-3 pt-2">
          <Link to="/artisan/store/new" className="rounded-full bg-success hover:bg-success-dark text-white px-5 py-2.5 text-sm font-medium">
            Continuar para criar loja
          </Link>
        </div>
      </div>
    </div>
  )
}
