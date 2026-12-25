// Copia en el PC de las imágenes de Steam que se van viendo, para cargar al momento y sin conexión.
import { mkdir, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const ORIGEN = { arte: 'https://cdn.akamai.steamstatic.com/steam/apps/', icono: 'https://shared.akamai.steamstatic.com/community_assets/images/apps/' };
const RUTA = /^\/img\/(arte|icono)\/(\d{1,10})\/([\w-]+\.(jpg|png|webp))$/;
const TIPO = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
const VALE = 30 * 86400000; // un juego sin carátula puede tenerla más adelante: se vuelve a mirar al mes

export class Imagenes {
  constructor(carpeta, pedir) { this.carpeta = carpeta; this.pedir = pedir; this.enCurso = new Map(); this.bytes = null; }

  // Devuelve { datos, tipo }, o null si Steam no la tiene. Lanza un error si no hay conexión y no está guardada.
  async dar(ruta) {
    const m = RUTA.exec(ruta); if (!m) return null;
    const [, clase, id, archivo, ext] = m, sitio = join(this.carpeta, clase, `${id}_${archivo}`), tipo = TIPO[ext];
    try { return { datos: await readFile(sitio), tipo }; } catch { /* aún no está */ }
    const s = await stat(`${sitio}.no`).catch(() => null);
    if (s && Date.now() - s.mtimeMs < VALE) return null;
    if (!this.enCurso.has(sitio)) this.enCurso.set(sitio, this.#bajar(`${ORIGEN[clase]}${id}/${archivo}`, sitio).finally(() => this.enCurso.delete(sitio)));
    const datos = await this.enCurso.get(sitio);
    return datos && { datos, tipo };
  }
  async #bajar(url, sitio) {
    const r = await this.pedir(url, { signal: AbortSignal.timeout(20000) });
    await mkdir(join(sitio, '..'), { recursive: true });
    if (r.status === 404 || r.status === 403) { await writeFile(`${sitio}.no`, ''); return null; }
    if (!r.ok || !/^image\//.test(r.headers.get('content-type') ?? '')) throw new Error(`Imagen: ${r.status}`);
    const datos = Buffer.from(await r.arrayBuffer());
    await writeFile(`${sitio}.tmp`, datos); await rename(`${sitio}.tmp`, sitio);
    if (this.bytes != null) this.bytes += datos.length;
    return datos;
  }
  async mb() {
    if (this.bytes == null) {
      this.bytes = 0;
      for (const c of Object.keys(ORIGEN)) for (const n of await readdir(join(this.carpeta, c)).catch(() => [])) this.bytes += (await stat(join(this.carpeta, c, n)).catch(() => null))?.size ?? 0;
    }
    return this.bytes / 1e6;
  }
  async vaciar() { await rm(this.carpeta, { recursive: true, force: true }); this.bytes = 0; }
  // Guarda la carátula de todos y, de los empezados, también la ilustración y el logotipo. De cuatro en cuatro.
  async bajarTodas(todos, empezados, avisar) {
    const cola = [...empezados.flatMap(id => ['library_600x900.jpg', 'library_hero.jpg', 'logo.png'].map(f => `/img/arte/${id}/${f}`)), ...todos.filter(id => !empezados.includes(id)).map(id => `/img/arte/${id}/library_600x900.jpg`)];
    let hechas = 0, seguidos = 0; const total = cola.length;
    const obrero = async () => {
      for (let u; seguidos < 12 && (u = cola.shift());) {
        try { await this.dar(u); seguidos = 0; } catch { seguidos++; }
        if (++hechas % 8 === 0 || hechas === total) avisar({ hechas, total, mb: await this.mb() });
      }
    };
    await Promise.all([1, 2, 3, 4].map(obrero));
    return { hechas, total, cortado: seguidos >= 12 };
  }
}
