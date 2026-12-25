// Movimiento: cambios de página, inclinación de carátulas, cifras que cuentan, partículas y celebraciones.
import { $, $$, avance, completado, D, esc, jugado, media, num, pausa, plural, quieto } from './nucleo.js?v=dev';
import { ambientar, arte, NEUTRO, tonoDe, vertical } from './arte.js?v=dev';
import { anillo } from './piezas.js?v=dev';

// ---------- Cambio de página ----------
// La carátula pulsada viaja hasta su sitio en la página siguiente.
let marcada = null;
const marcar = el => { if (marcada) marcada.style.viewTransitionName = ''; marcada = el ?? null; if (marcada) marcada.style.viewTransitionName = 'portada'; };
export const recordarCaratula = el => marcar(el);
export async function transicion(pintar, { volverA, sin } = {}) {
  if (sin || quieto() || !document.startViewTransition || document.hidden) { marcar(null); await pintar(); return; }
  const t = document.startViewTransition(async () => {
    marcar(null);
    await pintar();
    if (volverA) marcar($(`.juego[data-id="${volverA}"] .caja, .elegir[data-id="${volverA}"] .caja`));
  });
  t.ready.catch(() => {}); // si llega otro cambio, este se salta
  t.finished.finally(() => { if (volverA) marcar(null); }).catch(() => {});
  await t.updateCallbackDone;
}
export const suave = f => { if (quieto() || !document.startViewTransition) f(); else document.startViewTransition(f).ready.catch(() => {}); };

// ---------- Inclinación con el ratón ----------
let inclinada = null;
if (matchMedia('(hover:hover) and (pointer:fine)').matches) document.addEventListener('pointermove', e => {
  const c = e.target.closest?.('.brillo, .inclina');
  if (inclinada && inclinada !== c) { inclinada.style.cssText = inclinada.style.cssText.replace(/--(rx|ry|gx|gy):[^;]+;?/g, ''); inclinada.classList.remove('viva'); inclinada = null; }
  if (!c || quieto()) return;
  const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height, f = c.classList.contains('inclina') ? 9 : 13;
  inclinada = c; c.classList.add('viva');
  c.style.setProperty('--ry', `${(x - .5) * f * 2}deg`); c.style.setProperty('--rx', `${(.5 - y) * f}deg`);
  c.style.setProperty('--gx', `${x * 100}%`); c.style.setProperty('--gy', `${y * 100}%`);
}, { passive: true });

// ---------- Cifras que cuentan ----------
export const cifra = (n, d = 0) => `<span data-cuenta="${n}" data-dec="${d}">${num(n, d)}</span>`;
export function contar(el, ms = 1300) {
  if (el.contada) return;
  el.contada = true;
  const fin = Number(el.dataset.cuenta), d = Number(el.dataset.dec) || 0;
  if (quieto() || !fin) return;
  const t0 = performance.now(), ancho = el.getBoundingClientRect().width;
  if (getComputedStyle(el).display !== 'inline') el.style.minWidth = `${ancho}px`;
  const paso = t => { const x = Math.min(1, (t - t0) / ms), v = fin * (1 - (1 - x) ** 4); el.textContent = num(x === 1 ? fin : d ? v : Math.round(v), d); if (x < 1 && el.isConnected) requestAnimationFrame(paso); else el.textContent = num(fin, d); };
  requestAnimationFrame(paso);
}
// Se pone en marcha lo que entra en pantalla: cifras y trozos con «al-ver».
let ojo = null;
export function vigilar(raiz) {
  ojo?.disconnect();
  ojo = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; ojo.unobserve(e.target); e.target.classList.add('visto'); if (e.target.dataset.cuenta) contar(e.target); e.target.alVer?.(); }), { threshold: .25 });
  $$('[data-cuenta], .al-ver', raiz).forEach(x => ojo.observe(x));
}

// ---------- Partículas doradas ----------
export function particulas({ cuantas = 190, origen = [.5, .45], sobre = document.body } = {}) {
  if (quieto()) return;
  const c = Object.assign(document.createElement('canvas'), { className: 'particulas' }), e = Math.min(2, devicePixelRatio || 1), x = c.getContext('2d');
  c.width = innerWidth * e; c.height = innerHeight * e; sobre.append(c);
  const k = c.width / 1600 * .5 + .7 * e, tonos = ['#F6C65B', '#FFE7A3', '#D99A2B', '#FFF6DA'];
  const p = Array.from({ length: cuantas }, (_, i) => {
    const a = Math.random() * Math.PI * 2, v = (5 + Math.random() * 17) * k;
    return { x: origen[0] * c.width, y: origen[1] * c.height, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 7 * k, r: (2.500 + Math.random() * 7) * k, g: Math.random() * 6, vg: (Math.random() - .5) * .28, f: Math.random() * 6, color: tonos[i % 4], t: 70 + Math.random() * 110 };
  });
  let n = 0;
  const paso = () => {
    x.clearRect(0, 0, c.width, c.height); n++;
    let vivas = 0;
    for (const q of p) {
      if (n > q.t) continue;
      vivas++;
      q.vx *= .965; q.vy = q.vy * .965 + .3 * k; q.x += q.vx + Math.sin(n / 14 + q.f) * .7 * k; q.y += q.vy; q.g += q.vg;
      x.save(); x.translate(q.x, q.y); x.rotate(q.g); x.scale(Math.cos(n / 9 + q.f), 1); // giran como láminas
      x.globalAlpha = Math.min(1, (q.t - n) / 30); x.fillStyle = q.color; x.beginPath();
      for (let i = 0; i < 6; i++) x.lineTo(Math.cos(i * Math.PI / 3) * q.r, Math.sin(i * Math.PI / 3) * q.r);
      x.fill(); x.restore();
    }
    if (vivas && c.isConnected) requestAnimationFrame(paso); else c.remove();
  };
  requestAnimationFrame(paso);
}

// ---------- Celebración de un juego completado ----------
let enFiesta = Promise.resolve();
export const celebrar = j => enFiesta = enFiesta.then(() => fiesta(j)).catch(() => {});
async function fiesta(j) {
  const d = document.createElement('dialog'), orden = D.juegos.filter(x => completado(x) && (x.l ?? 0) <= (j.l ?? 0)).length;
  const t = await Promise.race([tonoDe(j), pausa(1200).then(() => NEUTRO)]); // sin esperar de más a la carátula
  d.className = 'fiesta'; d.style.setProperty('--h', t.h); d.style.setProperty('--c', t.c); d.setAttribute('aria-label', `${j.n} completado`);
  d.innerHTML = `<img class="tras" src="${arte(j.id, 'library_hero.jpg')}" alt="" data-paso="logotipo"><div class="rayos"></div>
    <div class="carta">${vertical(j, 'inclina')}${anillo(100)}</div>
    <div class="dicho"><h1>¡Completado!</h1><p class="nombre">${esc(j.n)}</p>
    <p>${plural(j.c, 'logro', 'logros')}${j.m ? ` en ${jugado(j.m).replace(/ jugad.s$/, '')}` : ''}. Es tu juego completado número ${num(orden)} y tu media está en el ${num(media(), 2)} %.</p>
    <button type="button" class="boton fuerte">Seguir cazando</button></div>`;
  document.body.append(d); d.showModal();
  const salir = new Promise(s => d.addEventListener('close', s, { once: true }));
  $('button', d).onclick = () => { d.classList.add('fuera'); setTimeout(() => d.close(), quieto() ? 0 : 260); };
  pausa(560).then(() => { if (d.open) { particulas({ sobre: d, origen: [innerWidth > 820 ? .32 : .5, .42] }); } });
  pausa(1150).then(() => { if (d.open) particulas({ sobre: d, cuantas: 90, origen: [.7, .3] }); });
  await salir; d.remove();
}

// ---------- Entrada de la app ----------
export async function entrada(listos) {
  const e = $('#entrada');
  let ya = quieto();
  try { ya ||= sessionStorage.getItem('entrada') === '1'; sessionStorage.setItem('entrada', '1'); } catch { /* sin almacenamiento */ }
  if (ya) { e.remove(); await listos; return; }
  e.hidden = false;
  await Promise.all([listos, pausa(document.documentElement.classList.contains('instalada') ? 420 : 950)]);
  e.classList.add('fuera'); setTimeout(() => e.remove(), 600);
}
export { ambientar, avance };
