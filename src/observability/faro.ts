// Inicialização do Grafana Faro (RUM): Web Vitals, erros JS, console, sessões,
// navegação, performance e traces do browser enviados ao Alloy da stack de
// observabilidade (`faro.receiver` em :12347/collect → Loki/Tempo).
import { getWebInstrumentations, initializeFaro, LogLevel } from '@grafana/faro-web-sdk'
import { TracingInstrumentation } from '@grafana/faro-web-tracing'
import { scrubTelemetryItem } from './privacy'

const env = import.meta.env

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function samplingRate(): number {
  const raw = Number(env.VITE_OBS_FARO_SAMPLE_RATE ?? '1')
  return Number.isFinite(raw) ? Math.min(Math.max(raw, 0), 1) : 1
}

/**
 * Inicializa o Faro se `VITE_OBS_FARO_URL` estiver definido. Sem a variável o
 * front funciona normalmente e toda a fachada de telemetria vira no-op.
 */
export function initObservability(): void {
  const url = env.VITE_OBS_FARO_URL
  if (!url) return

  // A API pode estar em outra origem (VITE_API_BASE_URL); só ela recebe
  // `traceparent`. Mesma origem já é propagada por padrão. Nunca propagar para
  // o Keycloak nem para o próprio coletor.
  const apiOrigin = env.VITE_API_BASE_URL ? new URL(env.VITE_API_BASE_URL).origin : null
  const propagateTraceHeaderCorsUrls = apiOrigin ? [new RegExp(`^${escapeRegExp(apiOrigin)}/api/`)] : []

  try {
    initializeFaro({
      url,
      // O faro.receiver do Alloy exige a chave (FARO_API_KEY da stack). Não é
      // segredo forte (vai no bundle): só filtra ruído de quem não é o app.
      apiKey: env.VITE_OBS_FARO_API_KEY || undefined,
      app: {
        name: 'atelie-web',
        namespace: 'atelie-digital',
        version: env.VITE_APP_VERSION || __APP_VERSION__,
        environment: env.VITE_OBS_ENVIRONMENT || (env.PROD ? 'prod' : 'dev'),
      },
      sessionTracking: { enabled: true, persistent: true, samplingRate: samplingRate() },
      // console.info/log viram ruído; só warn/error são úteis no RUM.
      consoleInstrumentation: {
        disabledLevels: [LogLevel.TRACE, LogLevel.DEBUG, LogLevel.LOG, LogLevel.INFO],
      },
      instrumentations: [
        ...getWebInstrumentations({ captureConsole: true }),
        new TracingInstrumentation({
          instrumentationOptions: { propagateTraceHeaderCorsUrls },
        }),
      ],
      // Assets do Vite em dev (/src, /node_modules, /@vite) e o próprio coletor
      // não interessam como "resource timing"/spans.
      ignoreUrls: [/\/@vite\//, /\/@react-refresh/, /\/node_modules\//, /\/src\/.*\.(tsx?|css)(\?|$)/, new RegExp(escapeRegExp(url))],
      // Extensões e erros sem informação útil.
      ignoreErrors: [/^ResizeObserver loop/, /chrome-extension:\/\//, /moz-extension:\/\//],
      beforeSend: item => scrubTelemetryItem(item),
    })
  } catch (error) {
    console.warn('[observability] Faro não inicializado', error)
  }
}
