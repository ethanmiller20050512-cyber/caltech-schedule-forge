import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'

const root = process.cwd()
const clientDir = path.join(root, 'dist', 'client')
const serverDir = path.join(root, 'dist', 'server')
const hostingDir = path.join(root, 'dist', '.openai')
const hostingSource = path.join(root, '.openai', 'hosting.json')
const hostingTarget = path.join(hostingDir, 'hosting.json')

const contentTypes = new Map([
  ['.css', 'text/css; charset=utf-8'],
  ['.html', 'text/html; charset=utf-8'],
  ['.js', 'application/javascript; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'],
  ['.png', 'image/png'],
  ['.svg', 'image/svg+xml'],
  ['.webp', 'image/webp'],
])

async function walk(dir, rootDir = dir) {
  const entries = await readdir(dir, { withFileTypes: true })
  const files = []

  for (const entry of entries) {
    const absolute = path.join(dir, entry.name)

    if (entry.isDirectory()) {
      files.push(...(await walk(absolute, rootDir)))
    } else {
      files.push({
        absolute,
        route: `/${path.relative(rootDir, absolute).replaceAll(path.sep, '/')}`,
      })
    }
  }

  return files
}

const files = await walk(clientDir)
const assets = []
let html = ''

for (const file of files) {
  const body = await readFile(file.absolute, 'utf8')

  if (file.route === '/index.html') {
    html = body
    continue
  }

  assets.push({
    route: file.route,
    type: contentTypes.get(path.extname(file.route)) ?? 'application/octet-stream',
    body,
  })
}

await rm(serverDir, { recursive: true, force: true })
await mkdir(serverDir, { recursive: true })
await mkdir(hostingDir, { recursive: true })
await writeFile(hostingTarget, await readFile(hostingSource, 'utf8'))

const worker = `const html = ${JSON.stringify(html)};
const assets = new Map(${JSON.stringify(
  assets.map((asset) => [asset.route, { type: asset.type, body: asset.body }]),
)});

export default {
  async fetch(request) {
    const url = new URL(request.url);
    const asset = assets.get(url.pathname);

    if (asset) {
      return new Response(asset.body, {
        headers: {
          "content-type": asset.type,
          "cache-control": "public, max-age=31536000, immutable"
        }
      });
    }

    return new Response(html, {
      headers: {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "no-store"
      }
    });
  }
};
`

await writeFile(path.join(serverDir, 'index.js'), worker)
