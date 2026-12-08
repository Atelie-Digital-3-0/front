import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(fileURLToPath(new URL('./dist/', import.meta.url)))
const mime = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
}

createServer(async (request, response) => {
  if (request.url === '/healthz') {
    response.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' })
    response.end('ok\n')
    return
  }

  const pathname = new URL(request.url ?? '/', 'http://localhost').pathname
  let candidate = resolve(root, `.${decodeURIComponent(pathname)}`)
  if (candidate !== root && !candidate.startsWith(`${root}${sep}`)) {
    response.writeHead(400).end()
    return
  }

  try {
    const details = await stat(candidate)
    if (details.isDirectory()) candidate = resolve(candidate, 'index.html')
  } catch {
    candidate = resolve(root, 'index.html')
  }

  try {
    const body = await readFile(candidate)
    const isAsset = candidate.includes(`${sep}assets${sep}`)
    response.writeHead(200, {
      'content-type': mime[extname(candidate)] ?? 'application/octet-stream',
      'cache-control': isAsset ? 'public, max-age=31536000, immutable' : 'no-cache',
      'x-content-type-options': 'nosniff',
    })
    response.end(body)
  } catch {
    response.writeHead(404).end()
  }
}).listen(Number(process.env.PORT ?? 4173), '0.0.0.0')
