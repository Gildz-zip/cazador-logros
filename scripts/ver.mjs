// Servidor local para ver la web en http://localhost:8080
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { dirname, extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const web = join(dirname(fileURLToPath(import.meta.url)), '..', 'web');
const tipos = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const puerto = Number(process.env.PUERTO) || 8080;
createServer(async (q, r) => {
  if (process.env.REGISTRO) console.log(new Date().toISOString().slice(11, 19), decodeURIComponent(q.url));
  const ruta = normalize(join(web, decodeURIComponent(new URL(q.url, 'http://x').pathname)));
  const archivo = ruta.endsWith(sep) ? join(ruta, 'index.html') : ruta;
  try {
    if (!archivo.startsWith(web + sep)) throw 0;
    const datos = await readFile(archivo);
    r.writeHead(200, { 'content-type': tipos[extname(archivo)] ?? 'application/octet-stream', 'cache-control': 'no-store' }).end(datos);
  } catch { r.writeHead(404).end('No encontrado'); }
}).listen(puerto, '127.0.0.1', () => console.log(`Abierto en http://localhost:${puerto}`));
