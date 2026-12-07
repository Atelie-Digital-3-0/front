/// <reference types="vite/client" />

/** Versão do package.json injetada pelo Vite (`define` em vite.config.ts). */
declare const __APP_VERSION__: string

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string
  /** Endpoint do receptor Faro (Alloy). Vazio = telemetria desligada. */
  readonly VITE_OBS_FARO_URL?: string
  /** FARO_API_KEY da stack de observabilidade. */
  readonly VITE_OBS_FARO_API_KEY?: string
  /** dev | staging | prod (vira `app_environment`). Padrão: dev/prod pelo modo do Vite. */
  readonly VITE_OBS_ENVIRONMENT?: string
  /** Fração de sessões amostradas, 0..1. Padrão 1. */
  readonly VITE_OBS_FARO_SAMPLE_RATE?: string
  /** Sobrescreve a versão do app (ex.: SHA do commit no CI). */
  readonly VITE_APP_VERSION?: string
}
