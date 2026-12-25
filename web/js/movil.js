// Lo propio del móvil: instalarla, tirar para actualizar, mantener pulsado, volver y compartir archivos.
import { $, $$, alternar, avance, completado, D, descartado, esc, fijado, guardarLocal, imposible, leerLocal, mio, ORDENES, pc, plural, puedeSeguir, quieto } from './nucleo.js?v=dev';
import { vertical } from './arte.js?v=dev';
import { anillo, falta, ICONO } from './piezas.js?v=dev';

export const iphone = /iPhone|iPod/.test(navigator.userAgent);
export const instalada = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
export const tactil = matchMedia('(hover:none) and (pointer:coarse)').matches;
export const AQUI = pc ? 'en este PC' : instalada() ? 'en esta app' : 'en este navegador';

// ---------- Instalarla ----------
const COMPARTIR = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 12.5V2.5M6.5 5.8L10 2.5l3.5 3.3M6.5 8.5H5a1.5 1.5 0 0 0-1.5 1.5v6A1.5 1.5 0 0 0 5 17.5h10a1.5 1.5 0 0 0 1.5-1.5v-6A1.5 1.5 0 0 0 15 8.5h-1.5"/></svg>';
const MAS = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><rect x="3" y="3" width="14" height="14" rx="4"/><path d="M10 7v6M7 10h6"/></svg>';
export const pasosIphone = `<ol class="pasos-ios"><li><span>${COMPARTIR}</span><p>En <b>Safari</b>, toca <b>Compartir</b>. Si no lo ves, está dentro del botón de los tres puntos.</p></li>
  <li><span>${MAS}</span><p>Baja y elige <b>Añadir a pantalla de inicio</b>. Deja activado «Abrir como app web».</p></li><li><span>${ICONO.enplan}</span><p>Toca <b>Añadir</b> y ábrela desde su icono.</p></li></ol>`;
function hoja(clase, etiqueta, html) {
  const d = document.createElement('dialog'); d.className = `hoja ${clase}`; d.setAttribute('aria-label', etiqueta); d.innerHTML = `<i class="agarre" aria-hidden="true"></i>${html}`;
  d.tabIndex = -1; d.autofocus = true; document.body.append(d); d.showModal(); d.focus();
  const cerrar = () => { if (quieto()) return d.close(); d.classList.add('fuera'); setTimeout(() => d.close(), 220); };
  d.onclose = () => d.remove(); d.cerrar = cerrar;
  d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-cerrar]')) cerrar(); });
  // Arrastrarla hacia abajo la cierra.
  let y0 = null, dy = 0;
  d.addEventListener('touchstart', e => { y0 = d.scrollTop <= 0 ? e.touches[0].clientY : null; dy = 0; }, { passive: true });
  d.addEventListener('touchmove', e => { if (y0 === null) return; dy = Math.max(0, e.touches[0].clientY - y0); d.style.transition = 'none'; d.style.translate = `0 ${dy}px`; }, { passive: true });
  d.addEventListener('touchend', () => { if (y0 === null) return; d.style.transition = ''; if (dy > 90) cerrar(); else d.style.translate = ''; });
  return d;
}
const verInstalar = () => hoja('instalar', 'Instalar en el iPhone', `<img src="iconos/icono-180.png" alt="" width="72" height="72"><h2>Tenla como app</h2><p>Se abre a pantalla completa, sin la barra de Safari, y funciona sin conexión.</p>${pasosIphone}<button type="button" class="boton fuerte" data-cerrar>Entendido</button>`);
// En Safari del iPhone, una invitación en Inicio. Si se cierra, no vuelve a salir; los pasos siguen en Ajustes.
export function invitar(main) {
  if (!iphone || instalada() || leerLocal('cazador-instalar', false)) return;
  $('.tira', main)?.insertAdjacentHTML('beforebegin', `<div class="ancho"><div class="invita"><img src="iconos/icono-180.png" alt="" width="48" height="48"><p><b>Ponla como app en tu iPhone</b><span>A pantalla completa y también sin conexión.</span></p><button type="button" class="flecha" id="no-instalar" aria-label="No volver a mostrar">${ICONO.cerrar}</button><button type="button" class="boton fuerte" id="instalar-ios">Ver cómo</button></div></div>`);
  $('#instalar-ios', main).onclick = verInstalar;
  $('#no-instalar', main).onclick = e => { guardarLocal('cazador-instalar', true); e.currentTarget.closest('.ancho').remove(); };
}

// ---------- Guardar archivos ----------
// En el iPhone, una app web no puede descargar: se abre el menú de compartir, con «Guardar en Archivos».
export async function guardarArchivo(blob, nombre, avisar) {
  if (!iphone || !navigator.canShare) return false;
  const f = new File([blob], nombre, { type: blob.type });
  if (!navigator.canShare({ files: [f] })) return false;
  const dar = () => navigator.share({ files: [f] });
  try { await dar(); } catch (e) { if (e.name !== 'AbortError') avisar('El archivo está listo.', { accion: 'Guardar', dura: 20000, alPulsar: () => dar().catch(() => {}) }); } // iOS exige que lo pida un toque reciente
  return true;
}

// ---------- Menú al mantener pulsada una carátula ----------
function menuDe(j, repintar) {
  const p = fijado(j), x = descartado(j), fin = completado(j);
  const d = hoja('menu', j.n, `<div class="quien">${vertical(j)}<div><h2>${esc(j.n)}</h2><p>${fin ? `Completado, ${plural(j.c, 'logro', 'logros')}` : j.u ? `${falta(j)} de ${plural(j.c, 'logro', 'logros')}` : plural(j.c, 'logro', 'logros')}${imposible(j) ? '. No se puede completar' : ''}</p></div>${anillo(avance(j))}</div>
    <ul><li><a href="#/juego/${j.id}" data-cerrar>${ICONO.vitrina}Ver los logros</a></li>${fin ? '' : `<li><button type="button" data-hacer="fijados">${p ? ICONO.enplan : ICONO.fijados}${p ? 'Quitar del plan' : 'Añadir al plan'}</button></li><li><button type="button" data-hacer="descartados">${x ? ICONO.girar : ICONO.descartados}${x ? 'Recuperar' : 'Descartar'}</button></li>`}
    <li><a href="https://steamcommunity.com/app/${j.id}/guides/?browsefilter=toprated&amp;requiredtags%5B%5D=Achievements" target="_blank" rel="noopener" data-cerrar>${ICONO.buscar}Guías de logros</a></li></ul><button type="button" class="boton" data-cerrar>Cancelar</button>`);
  d.addEventListener('click', e => { const b = e.target.closest('[data-hacer]'); if (b) { alternar(b.dataset.hacer, j.id); d.cerrar(); repintar(); } });
}
function mantenerPulsado(repintar) {
  let reloj = 0, x = 0, y = 0, tragar = false;
  const soltar = () => { clearTimeout(reloj); $$('.pulsada').forEach(c => c.classList.remove('pulsada')); };
  document.addEventListener('touchstart', e => {
    soltar(); tragar = false;
    const caja = e.target.closest('main .juego .caja, main .elegir .caja, main .apaisada .caja, main .corte .caja, main .hechos .caja'), j = caja && D.porId.get(Number(caja.dataset.id));
    if (!j || e.touches.length > 1) return;
    x = e.touches[0].clientX; y = e.touches[0].clientY; caja.classList.add('pulsada');
    reloj = setTimeout(() => { tragar = true; soltar(); menuDe(j, repintar); }, 430);
  }, { passive: true });
  document.addEventListener('touchmove', e => { if (Math.hypot(e.touches[0].clientX - x, e.touches[0].clientY - y) > 9) soltar(); }, { passive: true });
  document.addEventListener('touchcancel', soltar);
  // El toque que ha abierto el menú no debe además pulsar la carátula.
  document.addEventListener('touchend', e => { soltar(); if (tragar) { tragar = false; e.preventDefault(); } }, { passive: false });
  document.addEventListener('contextmenu', e => { if (e.target.closest('.caja')) e.preventDefault(); });
}

// ---------- Tirar para actualizar ----------
// Safari ya lo trae; al abrirla como app no. iOS deja estirar la página y dice cuánto con un desplazamiento negativo.
const LIMITE = 92;
export function tirar(actualizar) {
  const t = document.createElement('div'); t.className = 'tirador'; t.setAttribute('aria-hidden', 'true'); t.innerHTML = anillo(0, ' '); document.body.append(t);
  const lleno = $('.lleno', t), fondo = $('#fondo'); let tocando = false, ocupado = false;
  const pintar = () => {
    const y = Math.max(0, -scrollY), p = Math.min(1, y / LIMITE);
    if (!ocupado) { t.style.opacity = p; t.style.scale = .5 + p * .5; t.style.rotate = `${p * 60}deg`; lleno.style.setProperty('--p', p * 100); t.classList.toggle('lista', p === 1); }
    // La ilustración se estira con el dedo en lugar de separarse del borde.
    fondo.style.translate = y ? `0 ${-y}px` : ''; fondo.style.scale = y ? 1 + y / fondo.offsetHeight : '';
  };
  addEventListener('scroll', pintar, { passive: true });
  addEventListener('touchstart', () => { tocando = true; }, { passive: true });
  addEventListener('touchend', async () => {
    if (!tocando || ocupado || scrollY > -LIMITE || $('dialog[open]')) { tocando = false; return; }
    tocando = false; ocupado = true; t.classList.add('girando');
    await Promise.all([actualizar(true), new Promise(r => setTimeout(r, 800))]);
    ocupado = false; t.classList.remove('girando', 'lista'); t.style.opacity = 0;
  }, { passive: true });
}

// ---------- Puesta en marcha ----------
// Tras un toque, iOS deja el efecto de «ratón encima» puesto. En pantallas táctiles se quitan esas reglas.
function sinRaton() {
  const limpiar = reglas => { for (let i = reglas.length - 1; i >= 0; i--) { const r = reglas[i]; if (r.selectorText?.includes(':hover')) { const quedan = r.selectorText.split(/,(?![^(]*\))/).filter(s => !s.includes(':hover')); if (quedan.length) r.selectorText = quedan.join(','); else r.parentRule ? r.parentRule.deleteRule(i) : r.parentStyleSheet.deleteRule(i); } else if (r.cssRules?.length) limpiar(r.cssRules); } };
  for (const h of document.styleSheets) try { limpiar(h.cssRules); } catch { /* hoja de otro sitio */ }
}
export function prepararMovil({ actualizar, repintar }) {
  if (pc) return;
  if (instalada()) { navigator.storage?.persist?.().catch(() => {}); if (iphone) tirar(actualizar); }
  if (tactil) {
    sinRaton(); mantenerPulsado(repintar);
    // Alto visible con el teclado abierto, para que los resultados del buscador no queden debajo.
    const vv = visualViewport, medir = () => document.documentElement.style.setProperty('--vv', `${vv.height}px`); if (vv) { vv.addEventListener('resize', medir); medir(); }
  }
  // Al volver a la app tras un rato, se mira si hay datos o una versión nueva.
  let desde = Date.now();
  document.addEventListener('visibilitychange', async () => {
    if (document.hidden) { desde = Date.now(); return; }
    if (Date.now() - desde < 10 * 60000) return;
    const mia = document.querySelector('link[href^="estilo.css"]').getAttribute('href'), otra = await fetch('./', { cache: 'no-cache' }).then(r => r.text()).then(t => /estilo\.css\?v=\w+/.exec(t)?.[0]).catch(() => null);
    if (otra && otra !== mia && !$('dialog[open], main .editor')) return location.reload();
    actualizar(false);
  });
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(r => {
    const cerca = D.juegos.filter(puedeSeguir), ids = [...new Set([...mio.fijados, ...[...cerca].sort(ORDENES.reciente[1]).slice(0, 25).map(j => j.id), ...cerca.filter(j => j.u).sort(ORDENES.esfuerzo[1]).slice(0, 40).map(j => j.id)])];
    setTimeout(() => r.active?.postMessage({ fichas: ids, imagenes: [...document.images].filter(i => i.complete && i.naturalWidth).map(i => i.currentSrc) }), 6000);
  }).catch(() => {});
}
