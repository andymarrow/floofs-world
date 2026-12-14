// node tools/serve.mjs [port]: the site on http://localhost:8000 with the same addresses as the live one,
// so /pricing opens pricing.html and /pricing.html moves to /pricing.
import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const port = Number(process.argv[2]) || 8000
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp',
  '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.apk': 'application/vnd.android.package-archive',
}
const isFile = (p) => stat(p).then((s) => s.isFile(), () => false)

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost')
  const path = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, '')
  const page = path.match(/^\/([a-z0-9-]+)\.html$/)
  if (page) {
    res.writeHead(308, { Location: (page[1] === 'index' ? '/' : '/' + page[1]) + url.search })
    return res.end()
  }
  let file = join(root, path === '/' ? 'index.html' : path)
  if (!extname(file) && await isFile(file + '.html')) file += '.html'
  if (!file.startsWith(root) || !await isFile(file)) { res.writeHead(404); return res.end('Not found') }
  res.writeHead(200, { 'Content-Type': types[extname(file)] || 'application/octet-stream' })
  res.end(await readFile(file))
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}`))
