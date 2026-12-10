import { existsSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const frontRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const servicesRoot = resolve(frontRoot, '..')
const backendRoot = resolve(servicesRoot, 'Atelie-Digital')

export function localComposeCommand(...args) {
  const configuredFile = process.env.E2E_COMPOSE_FILE
  const legacyFile = resolve(servicesRoot, 'compose-geral.yml')
  const composeFile = configuredFile
    ? resolve(servicesRoot, configuredFile)
    : existsSync(legacyFile) ? legacyFile : resolve(backendRoot, 'compose.yml')
  const projectArgs = process.env.E2E_COMPOSE_PROJECT
    ? ['-p', process.env.E2E_COMPOSE_PROJECT]
    : []

  return {
    command: ['compose', ...projectArgs, '-f', composeFile, ...args],
    cwd: servicesRoot,
  }
}
