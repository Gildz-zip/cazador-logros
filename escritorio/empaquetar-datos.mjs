// Junta web/datos en un solo archivo comprimido para incluirlo en el instalador. Lo que se calcula (estadísticas, buscador) no va: la app lo rehace.
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const aqui = dirname(fileURLToPath(import.meta.url)), datos = join(aqui, '..', 'web', 'datos'), todo = {};
for (const n of ['estado.json', 'actividad.json', 'revisiones.json', 'juegos.json']) todo[n] = readFileSync(join(datos, n), 'utf8');
for (const n of readdirSync(join(datos, 'logros')).filter(n => n.endsWith('.json'))) todo[`logros/${n}`] = readFileSync(join(datos, 'logros', n), 'utf8');
mkdirSync(join(aqui, 'recursos'), { recursive: true });
const z = gzipSync(JSON.stringify(todo), { level: 9 });
writeFileSync(join(aqui, 'recursos', 'datos-iniciales.json.gz'), z);
console.log(`${Object.keys(todo).length} archivos, ${Math.round(z.length / 1024)} KB`);
