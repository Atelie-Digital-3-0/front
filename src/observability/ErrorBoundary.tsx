import { Component, type ErrorInfo, type ReactNode } from 'react'
import { reportError } from './telemetry'

type Props = { children: ReactNode }
type State = { failed: boolean }

/**
 * Captura erros de renderização (que o React não propaga a window.onerror),
 * envia ao Faro e mostra uma tela de recuperação em vez da página em branco.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { failed: false }

  static getDerivedStateFromError(): State {
    return { failed: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    reportError(error, { source: 'react_error_boundary', component_stack: info.componentStack?.slice(0, 1000) })
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <main role="alert" className="flex min-h-screen flex-col items-center justify-center gap-4 p-8 text-center">
        <h1 className="text-2xl font-semibold">Algo deu errado</h1>
        <p>Não foi possível exibir esta página. Tente recarregar.</p>
        <button type="button" className="rounded-md border px-4 py-2" onClick={() => window.location.reload()}>
          Recarregar
        </button>
      </main>
    )
  }
}
