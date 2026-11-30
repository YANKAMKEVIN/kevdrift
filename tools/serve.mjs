// Petit serveur statique sans dépendance : sert un dossier (par défaut dist/, le jeu construit).
// Utilisé par les tests de bout en bout ; en ligne de commande : node tools/serve.mjs [dossier] [port]
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.json': 'application/json',
};

/** Port au hasard entre 5200 et 5999 (machine partagée : jamais un port par défaut). */
const randomPort = () => 5200 + Math.floor(Math.random() * 800);

/**
 * Démarre le serveur ; renvoie { url, close }. Sans port donné, en essaie au hasard entre 5200 et 5999
 * jusqu'à en trouver un libre (jamais un serveur déjà lancé par quelqu'un d'autre).
 */
export async function serve(root, port) {
  if (port !== undefined) return listen(root, port);
  for (let i = 0; ; i++) {
    try { return await listen(root, randomPort()); } catch (e) { if (e.code !== 'EADDRINUSE' || i >= 30) throw e; }
  }
}

function listen(root, port) {
  const ROOT = resolve(root);
  const server = createServer(async (req, res) => {
    const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
    const file = join(ROOT, path.endsWith('/') ? path + 'index.html' : path);
    if (!file.startsWith(ROOT)) { res.writeHead(403).end(); return; }
    try {
      const body = await readFile(file);
      res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' }).end(body);
    } catch { res.writeHead(404).end('introuvable'); }
  });
  return new Promise((ok, ko) => {
    server.once('error', ko);
    server.listen(port, '127.0.0.1', () => {
      ok({ url: `http://127.0.0.1:${server.address().port}`, close: () => new Promise(r => server.close(r)) });
    });
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = process.argv[2] || 'dist';
  const p = process.argv[3] || process.env.PORT;
  const { url } = await serve(root, p ? Number(p) : undefined);
  console.log(`KEVDRIFT (${root}) : ${url}`);
}
