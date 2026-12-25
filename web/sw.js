// Guarda la web en el móvil para que abra al momento y también sin conexión.
// - La página y los datos: primero la red; si no hay o tarda, lo guardado.
// - El código, la letra y los iconos: lo guardado, porque su dirección cambia con cada versión.
// - Las imágenes de Steam: lo guardado, con un tope.
const V = '?v=dev', CASCARA = `cascara-${V}`, DATOS = 'datos', IMAGENES = 'imagenes', TOPE = 900;
const PIEZAS = ['./', 'manifest.webmanifest', 'fuentes/mona-sans-latin-wdth-normal.woff2', 'iconos/icono-180.png', 'iconos/icono-192.png', `estilo.css${V}`,
  ...['ajustes', 'amigos', 'app', 'arte', 'biblioteca', 'buscar', 'compartir', 'efectos', 'excel', 'inicio', 'juego', 'movil', 'nucleo', 'partida', 'piezas', 'plan', 'previo', 'progreso', 'qrcode', 'resumen', 'sorpresa', 'vitrina'].map(n => `js/${n}.js${V}`)];

addEventListener('install', e => e.waitUntil(caches.open(CASCARA).then(c => c.addAll(PIEZAS.map(u => new Request(u, { cache: 'no-cache' }))))));
addEventListener('activate', e => e.waitUntil((async () => {
  for (const n of await caches.keys()) if (n.startsWith('cascara-') && n !== CASCARA) await caches.delete(n);
  await clients.claim();
})()));

// Pedir más tiempo cuando el evento ya ha avanzado puede fallar; guardar es opcional, contestar no.
const seguir = (e, p) => { p = p.catch(() => {}); try { e.waitUntil(p); } catch { /* se intenta igual */ } };
const responde = r => r && (r.ok || r.type === 'opaque');
// La red manda, pero no se espera por ella más de unos segundos si ya hay algo guardado.
async function redPrimero(e, cache, clave, espera) {
  const c = await caches.open(cache), guardado = await c.match(clave);
  const red = fetch(e.request).then(async r => { if (r.ok) await c.put(clave, r.clone()); else if (r.status === 404) await c.delete(clave); return r; });
  seguir(e, red);
  if (!guardado) return red;
  const r = await Promise.race([red.catch(() => null), new Promise(s => setTimeout(s, espera, null))]);
  return r && (r.ok || r.status === 404) ? r : guardado;
}
async function guardadoPrimero(e, cache) {
  const c = await caches.open(cache), g = await c.match(e.request); if (g) return g;
  const r = await fetch(e.request); if (r.ok) seguir(e, c.put(e.request, r.clone())); return r;
}
// Se pide con permiso de lectura, que sirve igual para enseñarla y para sacar su color. Los sitios que no lo dan se guardan a ciegas.
const sinPermiso = new Set(); let guardadas = 0;
async function imagen(e) {
  const u = new URL(e.request.url), leer = e.request.mode === 'cors', clave = u.origin + u.pathname, c = await caches.open(IMAGENES), g = await c.match(clave);
  if (g && !(leer && g.type === 'opaque')) return g;
  let r = null;
  if (!sinPermiso.has(u.host)) try { r = await fetch(`${clave}?t=1`, { mode: 'cors', credentials: 'omit' }); } catch { if (navigator.onLine) sinPermiso.add(u.host); }
  r ??= await fetch(e.request);
  if (responde(r)) seguir(e, c.put(clave, r.clone()).then(async () => { if (++guardadas % 40 === 0) { const k = await c.keys(); for (const x of k.slice(0, Math.max(0, k.length - TOPE))) await c.delete(x); } }));
  return r;
}
addEventListener('fetch', e => {
  const u = new URL(e.request.url), dentro = u.href.startsWith(registration.scope), ruta = u.href.slice(registration.scope.length);
  if (e.request.method !== 'GET' || e.request.headers.has('range')) return;
  if (/\.steamstatic\.com$/.test(u.host) && e.request.destination !== 'document') return e.respondWith(imagen(e));
  if (!dentro || ruta.startsWith('descarga/')) return;
  if (e.request.mode === 'navigate') return e.respondWith(redPrimero(e, CASCARA, './', 3000));
  if (ruta.startsWith('datos/')) return e.respondWith(redPrimero(e, DATOS, u.origin + u.pathname, 5000));
  if (/^(js|fuentes|iconos)\/|^(estilo\.css|manifest)/.test(ruta)) return e.respondWith(guardadoPrimero(e, CASCARA));
});
// Lo que la primera visita cargó antes de estar esto en marcha, y las fichas de los juegos que tienes a medias.
addEventListener('message', e => {
  if (!Array.isArray(e.data?.fichas)) return;
  e.waitUntil((async () => {
    const c = await caches.open(DATOS), cola = ['estado', 'juegos', 'actividad', 'estadisticas', ...e.data.fichas.filter(Number.isSafeInteger).slice(0, 80).map(id => `logros/${id}`)].map(n => new URL(`datos/${n}.json`, registration.scope).href);
    const obrero = async () => { for (let u; (u = cola.shift());) if (!await c.match(u)) try { const r = await fetch(u); if (r.ok) await c.put(u, r); } catch { return; } };
    await Promise.all([obrero(), obrero(), obrero()]);
    for (const u of (e.data.imagenes ?? []).slice(0, 80)) if (/^https:\/\/[\w.-]+\.steamstatic\.com\//.test(u)) await imagen({ request: new Request(u, { mode: 'no-cors' }), waitUntil: p => e.waitUntil(p) }).catch(() => {});
  })());
});
