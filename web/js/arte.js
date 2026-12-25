// Imágenes de los juegos, color de la app y carátulas propias.
import { $, $$, D, esc, guardarLocal, leerLocal, pc } from './nucleo.js?v=dev';

const CDN = 'https://cdn.akamai.steamstatic.com/steam/apps/';
const IMG = 'https://shared.akamai.steamstatic.com/community_assets/images/apps/'; // aquí están todos los iconos, también los nuevos
// La app de Windows las pide a través de sí misma y las guarda en el PC.
export const arte = (id, archivo) => pc ? `/img/arte/${id}/${archivo}` : `${CDN}${id}/${archivo}`;
export const urlIcono = (id, s) => !s ? '' : /^https:/.test(s) ? s : pc ? `/img/icono/${id}/${s}` : `${IMG}${id}/${s}`;
export const iconoJuego = j => j.ico ? urlIcono(j.id, `${j.ico}.jpg`) : '';
export const cargar = (src, cors) => new Promise((si, no) => { const i = new Image(); if (cors) i.crossOrigin = 'anonymous'; i.onload = () => si(i); i.onerror = no; i.src = src; });
const paraLeer = (id, archivo) => cargar(pc ? arte(id, archivo) : `${arte(id, archivo)}?t=1`, true); // otra dirección: la copia sin permiso de lectura puede estar en caché

// ---------- Carátulas propias (IndexedDB) ----------
const propias = new Map();
const base = () => new Promise((si, no) => { const r = indexedDB.open('cazador', 1); r.onupgradeneeded = () => r.result.createObjectStore('caratulas'); r.onsuccess = () => si(r.result); r.onerror = () => no(r.error); });
const operar = async (modo, f) => { const b = await base(); return new Promise((si, no) => { const t = b.transaction('caratulas', modo), r = f(t.objectStore('caratulas')); t.oncomplete = () => { b.close(); si(r?.result); }; t.onerror = () => { b.close(); no(t.error); }; }); };
export async function cargarPropias() {
  try { const [ids, urls] = await Promise.all([operar('readonly', s => s.getAllKeys()), operar('readonly', s => s.getAll())]); propias.clear(); ids.forEach((id, i) => propias.set(id, urls[i])); } catch { /* sin almacenamiento */ }
}
export const todasLasPropias = () => Object.fromEntries(propias);
export const tienePropia = id => propias.has(id);
export async function quitarPropia(id) { await operar('readwrite', s => s.delete(id)); propias.delete(id); tonos.delete(id); }
export async function guardarPropia(id, url) { if (!/^data:image\/(jpeg|png|webp);base64,/.test(url)) return; await operar('readwrite', s => s.put(url, id)); propias.set(id, url); tonos.delete(id); }
export async function crearPropia(id, archivo) {
  const u = URL.createObjectURL(archivo);
  try {
    const i = await cargar(u), c = Object.assign(document.createElement('canvas'), { width: 600, height: 900 }), e = Math.max(600 / i.naturalWidth, 900 / i.naturalHeight), w = i.naturalWidth * e, h = i.naturalHeight * e;
    c.getContext('2d').drawImage(i, (600 - w) / 2, (900 - h) / 2, w, h);
    await guardarPropia(id, c.toDataURL('image/jpeg', .86));
  } finally { URL.revokeObjectURL(u); }
}

// ---------- Carátulas ----------
export const vertical = (j, clase = '') => `<span class="caja ${clase}" data-id="${j.id}"><img src="${propias.get(j.id) ?? arte(j.id, 'library_600x900.jpg')}" alt="" loading="lazy" data-paso="vertical"></span>`;
export const apaisada = j => `<span class="caja" data-id="${j.id}"><img src="${arte(j.id, 'header.jpg')}" alt="" loading="lazy" data-paso="apaisada"></span>`;
const rotulo = j => `<span class="texto"><span>${j.ico ? `<img src="${esc(iconoJuego(j))}" alt="">` : ''}${esc(j.n)}</span></span>`;
// Sin carátula de Steam se compone una: la ilustración grande con el logotipo; si no hay, la cabecera sobre su versión
// borrosa; y si tampoco, el icono y el nombre.
document.addEventListener('error', e => {
  const i = e.target;
  if (i.tagName !== 'IMG') return;
  const caja = i.closest('.caja'), j = caja && D.porId.get(Number(caja.dataset.id)), paso = i.dataset.paso;
  if (!j || !paso) { if (paso === 'logotipo') i.remove(); else i.style.visibility = 'hidden'; return; }
  if (paso === 'vertical') caja.innerHTML = `<img class="compuesta" src="${arte(j.id, 'library_hero.jpg')}" alt="" data-paso="compuesta"><img class="logotipo" src="${arte(j.id, 'logo.png')}" alt="" data-paso="logotipo">`;
  else if (paso === 'compuesta') { const u = arte(j.id, 'header.jpg'); caja.innerHTML = `<img class="borrosa" src="${u}" alt=""><img class="entera" src="${u}" alt="" data-paso="apaisada">`; }
  else if (paso === 'logotipo') i.outerHTML = `<b class="logotipo">${esc(j.n)}</b>`;
  else if (caja.closest('.losas')) caja.remove();
  else caja.innerHTML = rotulo(j);
}, true);

// ---------- Color ----------
// Tono dominante de la carátula: el más presente entre los colores vivos.
const tonos = new Map(Object.entries(leerLocal('cazador-tonos', {})).map(([k, [h, c]]) => [Number(k), { h, c }]));
export const NEUTRO = { h: 285, c: .035 };
export async function tonoDe(j) {
  if (tonos.has(j.id)) return tonos.get(j.id);
  let tono = NEUTRO;
  try {
    const i = await (propias.has(j.id) ? cargar(propias.get(j.id)) : paraLeer(j.id, 'library_600x900.jpg').catch(() => paraLeer(j.id, 'header.jpg')).catch(() => paraLeer(j.id, 'library_hero.jpg')));
    const c = Object.assign(document.createElement('canvas'), { width: 32, height: 32 }), x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(i, 0, 0, 32, 32);
    const d = x.getImageData(0, 0, 32, 32).data, cubos = Array.from({ length: 18 }, () => [0, 0, 0]);
    for (let k = 0; k < d.length; k += 4) {
      const [r, g, b] = [d[k], d[k + 1], d[k + 2]].map(v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
      const l = Math.cbrt(.4122 * r + .5363 * g + .0515 * b), m = Math.cbrt(.2119 * r + .6807 * g + .1074 * b), s = Math.cbrt(.0883 * r + .2817 * g + .63 * b);
      const A = 1.978 * l - 2.4286 * m + .4506 * s, B = .0259 * l + .7828 * m - .8087 * s, C = Math.hypot(A, B);
      if (C < .035) continue;
      const q = cubos[Math.floor(((Math.atan2(B, A) * 180 / Math.PI + 360) % 360) / 20)], peso = C * C;
      q[0] += A * peso; q[1] += B * peso; q[2] += peso;
    }
    const total = cubos.reduce((s, q) => s + q[2], 0), mejor = cubos.reduce((a, q) => q[2] > a[2] ? q : a);
    if (total > .6) {
      const a = mejor[0] / mejor[2], b = mejor[1] / mejor[2];
      tono = { h: Math.round((Math.atan2(b, a) * 180 / Math.PI + 360) % 360), c: Math.round(Math.min(.15, Math.max(.07, Math.hypot(a, b))) * 1000) / 1000 };
    }
    tonos.set(j.id, tono);
    guardarLocal('cazador-tonos', Object.fromEntries([...tonos].slice(-1500).map(([k, t]) => [k, [t.h, t.c]])));
  } catch { tonos.set(j.id, tono); /* sin arte o sin permiso para leerlo: tono neutro, solo por ahora */ }
  return tono;
}
let ultimoH = 285;
export function ponerTono(t) {
  // El camino más corto en el círculo de color: de 350 a 10 pasa por 360, no por todo el arcoíris.
  ultimoH += ((t.h - ultimoH) % 360 + 540) % 360 - 180;
  document.documentElement.style.setProperty('--h', ultimoH); document.documentElement.style.setProperty('--c', t.c);
}
let ambiente = 0;
export async function ambientar(j, forma = '') {
  const mi = ++ambiente, f = $('#fondo');
  f.className = `fondo ${j ? forma : 'nada'}`;
  if (!j) { f.replaceChildren(); return; }
  tonoDe(j).then(t => { if (mi === ambiente) ponerTono(t); });
  if (forma === 'solo') { f.replaceChildren(); return; } // solo el color, sin ilustración
  let borrosa = false;
  const grande = innerWidth * (devicePixelRatio || 1) > 2000 ? cargar(arte(j.id, 'library_hero_2x.jpg')) : Promise.reject();
  const img = await grande.catch(() => cargar(arte(j.id, 'library_hero.jpg'))).catch(() => { borrosa = true; return cargar(arte(j.id, 'header.jpg')); }).catch(() => null);
  if (mi !== ambiente) return;
  const viejas = $$('img', f);
  if (img) { img.alt = ''; if (borrosa) img.className = 'borrosa'; f.append(img); img.getBoundingClientRect(); img.classList.add('ver'); }
  viejas.forEach(v => { v.classList.remove('ver'); setTimeout(() => v.remove(), 900); });
}

// Muchos logotipos son negros porque van sobre arte claro: esos necesitan un halo para leerse aquí.
function logoOscuro(i) {
  try {
    const x = Object.assign(document.createElement('canvas'), { width: 60, height: 30 }).getContext('2d', { willReadFrequently: true });
    x.drawImage(i, 0, 0, 60, 30);
    const d = x.getImageData(0, 0, 60, 30).data; let oscuros = 0, total = 0;
    for (let k = 0; k < d.length; k += 4) if (d[k + 3] > 120) { total++; if (.21 * d[k] + .72 * d[k + 1] + .07 * d[k + 2] < 62) oscuros++; }
    return total > 0 && oscuros / total > .42;
  } catch { return false; }
}
// Logotipo del juego; si no tiene, su nombre.
export function ponerLogo(caja, j) {
  caja.replaceChildren();
  const pedido = caja.pedido = j.id;
  paraLeer(j.id, 'logo.png').then(i => {
    if (!caja.isConnected || caja.pedido !== pedido) return;
    i.alt = j.n; if (logoOscuro(i)) i.className = 'oscuro'; caja.replaceChildren(i);
  }).catch(() => { if (caja.pedido === pedido) caja.innerHTML = `<b>${esc(j.n)}</b>`; });
}
