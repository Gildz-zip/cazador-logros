'use strict';
(() => {
// ---------- Utilidades ----------
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const num = (n, d = 0) => n.toLocaleString('es-ES', { maximumFractionDigits: d, useGrouping: 'always' });
const pct = p => p == null ? 'Sin dato' : p === 0 ? '< 0,1 %' : `${num(p, 1)} %`;
const lotiene = p => p === 0 ? 'menos del 0,1 %' : `el ${pct(p)}`; // «lo tiene el 12 % de los jugadores»
const plural = (n, uno, varios) => `${num(n)} ${n === 1 ? uno : varios}`;
const horas = m => m < 60 ? `${m} min` : `${num(Math.round(m / 60))} h`;
const jugado = m => m == null ? '' : `${horas(m)} ${m < 60 ? 'jugados' : 'jugadas'}`;
const fecha = t => t ? new Date(t * 1000).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Sin fecha';
const completado = j => j.u === j.c;
const avance = j => completado(j) ? 100 : Math.min(99.9, Math.floor(j.u / j.c * 1000) / 10);
const masRaro = j => { const v = j.p.filter(p => p != null); return v.length ? v[v.length - 1] : null; };
const sinTildes = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function hace(t) {
  const m = Math.max(0, Math.round((Date.now() / 1000 - t) / 60));
  if (m < 2) return 'hace un momento';
  if (m < 60) return `hace ${m} minutos`;
  const h = Math.round(m / 60);
  return h < 48 ? `hace ${plural(h, 'hora', 'horas')}` : `hace ${Math.round(h / 24)} días`;
}

// ---------- Datos ----------
const pc = window.escritorio ?? null; // la app de Windows; en la web no existe
let deSerie = { hayClave: true, situacion: { fase: 'reposo' } };
const incrustados = window.DATOS_INCRUSTADOS; // solo en la vista previa de un único archivo
async function traer(ruta) {
  if (incrustados) return incrustados[ruta] ?? null;
  const r = await fetch(`datos/${ruta}`, { cache: 'no-cache' });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`Error ${r.status}`);
  return r.json();
}
let estado, juegos = [], porId = new Map(), actividad;

// Fijados, descartados y horas estimadas: solo en este navegador.
const CLAVE = 'cazador-logros';
const mio = { fijados: [], descartados: [], horas: {} };
try { Object.assign(mio, JSON.parse(localStorage.getItem(CLAVE)) || {}); } catch { /* sin almacenamiento */ }
const guardarMio = () => { try { localStorage.setItem(CLAVE, JSON.stringify(mio)); } catch { /* sin almacenamiento */ } };
const fijado = j => mio.fijados.includes(j.id), descartado = j => mio.descartados.includes(j.id);
function alternar(lista, id) {
  const otra = lista === 'fijados' ? 'descartados' : 'fijados', esta = mio[lista].includes(id);
  mio[lista] = esta ? mio[lista].filter(x => x !== id) : [...mio[lista], id];
  if (!esta) mio[otra] = mio[otra].filter(x => x !== id);
  guardarMio();
}

// ---------- Arte de los juegos ----------
const CDN = 'https://cdn.akamai.steamstatic.com/';
const IMG = 'https://shared.akamai.steamstatic.com/community_assets/images/apps/'; // aquí están todos los iconos, también los nuevos
const arte = (id, archivo) => `${CDN}steam/apps/${id}/${archivo}`;
const iconoJuego = j => j.ico ? `${IMG}${j.id}/${j.ico}.jpg` : '';
const urlIcono = (id, s) => !s ? '' : /^https:/.test(s) ? s : `${IMG}${id}/${s}`;
const cargar = (src, cors) => new Promise((si, no) => { const i = new Image(); if (cors) i.crossOrigin = 'anonymous'; i.onload = () => si(i); i.onerror = no; i.src = src; });

const vertical = (j, clase = '') => `<span class="caja ${clase}" data-id="${j.id}"><img src="${arte(j.id, 'library_600x900.jpg')}" alt="" loading="lazy" data-paso="vertical"></span>`;
const apaisada = j => `<span class="caja" data-id="${j.id}"><img src="${arte(j.id, 'header.jpg')}" alt="" loading="lazy" data-paso="apaisada"></span>`;
const rotulo = j => `<span class="texto"><span>${j.ico ? `<img src="${esc(iconoJuego(j))}" alt="">` : ''}${esc(j.n)}</span></span>`;
// Si falta la carátula: cabecera apaisada sobre su propia versión borrosa. Si tampoco hay: icono y nombre, sobre la
// ilustración grande cuando existe.
document.addEventListener('error', e => {
  const i = e.target;
  if (i.tagName !== 'IMG') return;
  const caja = i.closest('.caja'), j = caja && porId.get(Number(caja.dataset.id));
  if (j && i.dataset.paso === 'vertical') {
    const u = arte(j.id, 'header.jpg');
    caja.innerHTML = `<img class="borrosa" src="${u}" alt=""><img class="entera" src="${u}" alt="" data-paso="apaisada">`;
  } else if (j && i.dataset.paso === 'apaisada') { if (caja.closest('.losas')) caja.remove(); else caja.innerHTML = `<img class="tras" src="${arte(j.id, 'library_hero.jpg')}" alt="" data-paso="ilustracion">${rotulo(j)}`; }
  else if (i.dataset.paso === 'ilustracion') i.remove();
  else i.style.visibility = 'hidden';
}, true);

// Tono dominante de la carátula: el más presente entre los colores vivos.
const tonos = new Map();
async function tonoDe(j) {
  if (tonos.has(j.id)) return tonos.get(j.id);
  let tono = { h: 285, c: .035 };
  try {
    const i = await cargar(`${arte(j.id, 'library_600x900.jpg')}?t=1`, true).catch(() => cargar(`${arte(j.id, 'header.jpg')}?t=1`, true)).catch(() => cargar(`${arte(j.id, 'library_hero.jpg')}?t=1`, true));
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
      tono = { h: Math.round((Math.atan2(b, a) * 180 / Math.PI + 360) % 360), c: Math.min(.15, Math.max(.07, Math.hypot(a, b))) };
    }
  } catch { /* sin arte o sin permiso para leerlo: tono neutro */ }
  tonos.set(j.id, tono);
  return tono;
}
let ambiente = 0;
async function ambientar(j, forma = '') {
  const mi = ++ambiente, f = $('#fondo');
  f.className = `fondo ${j ? forma : 'nada'}`;
  if (!j) { f.innerHTML = ''; return; }
  if (forma === 'solo') f.innerHTML = ''; // solo el color, sin ilustración
  tonoDe(j).then(t => { if (mi === ambiente) { document.documentElement.style.setProperty('--h', t.h); document.documentElement.style.setProperty('--c', t.c); } });
  if (forma === 'solo') return;
  let borrosa = false;
  const grande = innerWidth * (devicePixelRatio || 1) > 2000 ? cargar(arte(j.id, 'library_hero_2x.jpg')) : Promise.reject();
  const img = await grande.catch(() => cargar(arte(j.id, 'library_hero.jpg'))).catch(() => { borrosa = true; return cargar(arte(j.id, 'header.jpg')); }).catch(() => null);
  if (mi !== ambiente) return;
  const viejas = $$('img', f);
  if (img) { img.alt = ''; if (borrosa) img.className = 'borrosa'; f.append(img); img.getBoundingClientRect(); img.classList.add('ver'); }
  viejas.forEach(v => { v.classList.remove('ver'); setTimeout(() => v.remove(), 650); });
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
function ponerLogo(caja, j) {
  caja.innerHTML = '';
  const pedido = caja.pedido = j.id;
  cargar(`${arte(j.id, 'logo.png')}?t=1`, true).then(i => {
    if (!caja.isConnected || caja.pedido !== pedido) return;
    i.alt = j.n; if (logoOscuro(i)) i.className = 'oscuro'; caja.replaceChildren(i);
  }).catch(() => { if (caja.pedido === pedido) caja.innerHTML = `<b>${esc(j.n)}</b>`; });
}

// ---------- Piezas ----------
const trazo = (d, w = 1.7) => `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICONO = {
  fijados: trazo('<path d="M7 2.5h6l-.8 5.2 3 3.3H4.8l3-3.3zM10 11v6.5"/>'),
  descartados: trazo('<circle cx="10" cy="10" r="7"/><path d="M5.2 5.2l9.6 9.6"/>'),
  jugar: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path d="M6 3.6v12.8a.8.8 0 0 0 1.2.7l10.2-6.4a.8.8 0 0 0 0-1.4L7.2 2.9A.8.8 0 0 0 6 3.6z"/></svg>',
  girar: trazo('<path d="M16.5 10a6.5 6.5 0 1 1-1.900-4.6L16.5 7.2M16.5 3v4.2h-4.2"/>'),
  ajustes: trazo('<path d="M3 6h7M14 6h3M3 14h3M10 14h7"/><circle cx="12" cy="6" r="2"/><circle cx="8" cy="14" r="2"/>'),
  izq: trazo('<path d="M12 4l-6 6 6 6"/>', 2), der: trazo('<path d="M8 4l6 6-6 6"/>', 2),
};
const botonMarca = (j, lista, conTexto) => {
  const si = mio[lista].includes(j.id), t = lista === 'fijados' ? (si ? 'Quitar de fijados' : 'Fijar') : (si ? 'Recuperar' : 'Descartar');
  return `<button type="button" data-${lista}="${j.id}" aria-pressed="${si}" ${conTexto ? 'class="boton"' : `title="${t}" aria-label="${t}: ${esc(j.n)}"`}>${ICONO[lista]}${conTexto ? t : ''}</button>`;
};
const botonJugar = (j, clase = '') => pc ? `<button type="button" class="boton ${clase}" data-jugar="${j.id}">${ICONO.jugar}Jugar</button>` : '';
const barra = j => `<div class="barra ${completado(j) ? 'oro' : ''}"><i style="width:${avance(j)}%"></i></div>`;
const rareza = p => p == null ? '' : p < 1 ? 'raro rarisimo' : p < 10 ? 'raro' : '';
const ico = (id, l, src = l.ico) => `<span class="ico ${rareza(l.p)}"><img src="${esc(urlIcono(id, src))}" alt="" loading="lazy"></span>`;
const logro = (l, { g = l.g, conFecha } = {}) => {
  const j = l.g && porId.get(l.g);
  return `<li class="logro">${ico(g, l, l.t === null && l.gris ? l.gris : l.ico)}
    <div><h3>${esc(l.n)}</h3><p>${l.d ? esc(l.d) : l.o ? 'Logro oculto: Steam no publica cómo se consigue.' : ''}${j ? `${l.d ? '<br>' : ''}<a href="#/juego/${j.id}">${esc(j.n)}</a>` : ''}</p></div>
    <div class="rareza ${rareza(l.p)}">${pct(l.p)}${conFecha ? `<small>${fecha(l.t)}</small>` : ''}</div></li>`;
};
const marcador = j => `<div class="marcador">${barra(j)}<p>${num(j.u)} de ${plural(j.c, 'logro', 'logros')}, ${num(avance(j), 1)} %${j.m != null ? `<span class="tenue">, ${jugado(j.m)}</span>` : ''}</p></div>`;

// Las listas largas se añaden por tandas al acercarse al final.
let vigia = null;
function porTandas(ul, datos, html, tanda) {
  let n = 0;
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'boton mas'; b.textContent = 'Mostrar más';
  const seguir = () => {
    ul.insertAdjacentHTML('beforeend', datos.slice(n, n += tanda).map(html).join(''));
    if (n >= datos.length) { vigia?.unobserve(b); b.remove(); }
  };
  b.onclick = seguir; b.seguir = seguir;
  ul.after(b); seguir();
  if (b.isConnected) vigia.observe(b);
}
const nuevoVigia = () => { vigia?.disconnect(); vigia = new IntersectionObserver(es => es.forEach(e => e.isIntersecting && e.target.seguir()), { rootMargin: '700px' }); };

const globo = $('#globo');
function mostrarGlobo(x, y, html) {
  globo.innerHTML = html; globo.hidden = false;
  const r = globo.getBoundingClientRect();
  globo.style.left = `${Math.max(8, Math.min(innerWidth - r.width - 8, x - r.width / 2))}px`;
  globo.style.top = `${y - r.height - 12 < 8 ? y + 18 : y - r.height - 12}px`;
}
// Cuánto ha crecido la base respecto a los 16 px habituales.
const rem = () => parseFloat(getComputedStyle(document.documentElement).fontSize) / 16;
const ocultarGlobo = () => { globo.hidden = true; };

// Flechas de una tira: solo si hay carátulas fuera de la vista, y apagadas al llegar a cada extremo.
const medidor = new ResizeObserver(es => es.forEach(e => ajustarFlechas(e.target)));
function ajustarFlechas(c) {
  const t = c.closest('.tira'), max = c.scrollWidth - c.clientWidth;
  if (!t) return;
  t.classList.toggle('desborda', max > 4);
  $('[data-mover="-1"]', t).disabled = c.scrollLeft < 4;
  $('[data-mover="1"]', t).disabled = c.scrollLeft > max - 4;
}
const vigilarTiras = main => $$('.carril', main).forEach(c => { medidor.observe(c); c.addEventListener('scroll', () => ajustarFlechas(c), { passive: true }); });

// ---------- Listas y orden ----------
const ORDENES = {
  esfuerzo: ['Más fáciles de terminar', (a, b) => a.e - b.e || (b.l ?? 0) - (a.l ?? 0)],
  pendientes: ['Menos logros pendientes', (a, b) => (a.c - a.u) - (b.c - b.u) || a.e - b.e],
  avance: ['Más cerca del 100 %', (a, b) => b.u / b.c - a.u / a.c || a.e - b.e],
  reciente: ['Último jugado', (a, b) => (b.r ?? b.l ?? 0) - (a.r ?? a.l ?? 0)],
  horas: ['Más horas jugadas', (a, b) => (b.m ?? 0) - (a.m ?? 0)],
  nombre: ['Nombre', (a, b) => a.n.localeCompare(b.n, 'es')],
};
const VER = {
  curso: ['En curso', j => j.u > 0 && !completado(j) && !descartado(j)],
  sinempezar: ['Sin empezar', j => j.u === 0 && !descartado(j)],
  completados: ['Completados', completado],
  fijados: ['Fijados', fijado],
  descartados: ['Descartados', descartado],
  todos: ['Todos', () => true],
};
// El más raro de cada juego, para que uno solo no acapare la portada.
const rarosPorJuego = () => actividad.porJuego ?? (() => { const vistos = new Set(); return actividad.raros.filter(l => !vistos.has(l.g) && vistos.add(l.g)); })();
const pendientesDe = f => f.logros.filter(l => l.t === null).sort((a, b) => (b.p ?? -1) - (a.p ?? -1));

// ---------- Inicio ----------
let elegidoId = null;
const tira = (titulo, cuerpo, enlace = '', clase = '') => `<section class="tira"><div class="titulo ancho"><h2>${titulo}</h2>${enlace}<div class="flechas"><button type="button" class="flecha" data-mover="-1" aria-label="Anteriores">${ICONO.izq}</button><button type="button" class="flecha" data-mover="1" aria-label="Siguientes">${ICONO.der}</button></div></div><div class="carril ${clase}">${cuerpo}</div></section>`;

async function pintarElegido(j) {
  elegidoId = j.id;
  const caja = $('.elegido'), faltan = j.c - j.u;
  ambientar(j);
  $('.logo', caja) || (caja.innerHTML = '<div class="logo"></div><h1></h1><div class="hueco"></div><ul class="medallas"></ul><div class="botones"></div>');
  ponerLogo($('.logo', caja), j);
  $('h1', caja).innerHTML = completado(j) ? 'Completado' : `Te ${faltan === 1 ? 'falta' : 'faltan'} ${plural(faltan, 'logro', 'logros')}<span class="oculto"> para completar ${esc(j.n)}</span>`;
  $('.hueco', caja).innerHTML = marcador(j);
  $('.botones', caja).innerHTML = `<a class="boton fuerte" href="#/juego/${j.id}">Ver ${faltan === 1 ? 'el juego' : 'los logros'}</a>${botonJugar(j)}${completado(j) ? '' : botonMarca(j, 'fijados', true)}`;
  $$('.elegir').forEach(b => b.setAttribute('aria-pressed', Number(b.dataset.id) === j.id));
  const f = await traer(`logros/${j.id}.json`).catch(() => null);
  if (elegidoId !== j.id || !caja.isConnected) return;
  const p = f ? pendientesDe(f) : [];
  $('.medallas', caja).innerHTML = p.slice(0, 3).map(l => `<li>${ico(j.id, l)}<div><h3>${esc(l.n)}</h3><p>Lo tiene ${lotiene(l.p ?? 0)}</p></div></li>`).join('') + (p.length > 3 ? `<li class="tenue">y ${num(p.length - 3)} más</li>` : '');
}

function vistaInicio(main) {
  const curso = juegos.filter(VER.curso[1]).sort(ORDENES.esfuerzo[1]);
  const fij = juegos.filter(j => fijado(j) && !completado(j)).sort(ORDENES.esfuerzo[1]);
  const lista = [...fij, ...curso.filter(j => !fijado(j))].slice(0, 24);
  const hechos = juegos.filter(completado).sort((a, b) => (b.l ?? 0) - (a.l ?? 0));
  const seguir = curso.filter(j => j.r).sort(ORDENES.reciente[1]).slice(0, 12);
  const empezados = juegos.filter(j => j.u > 0), media = empezados.reduce((s, j) => s + j.u / j.c * 100, 0) / (empezados.length || 1);
  // Losas suficientes para llenar el mural en cualquier pantalla.
  const r = rem() * 16, movil = innerWidth <= 820, cuantos = movil ? 40 : Math.ceil(innerWidth * .8 / (7.75 * r) + 1) * Math.ceil(33.75 * 1.7 / 11.25 + 1);
  main.innerHTML = `${lista.length ? '<section class="elegido ancho" aria-label="Juego elegido" aria-live="polite"></section>' : '<section class="pagina ancho"><h1>No te queda nada pendiente</h1><p class="entrada">Todos tus juegos empezados están completados o descartados.</p></section>'}
    ${lista.length ? tira(fij.length ? 'Fijados y más fáciles de terminar' : 'Los más fáciles de terminar', lista.map(j => `<button type="button" class="elegir" data-id="${j.id}" aria-label="${esc(j.n)}: ${plural(j.c - j.u, 'logro pendiente', 'logros pendientes')}">${vertical(j)}${barra(j)}<small>${j.c - j.u === 1 ? 'Falta' : 'Faltan'} ${num(j.c - j.u)}</small></button>`).join(''), '<a class="enlace" href="#/biblioteca">Ver la biblioteca</a>') : ''}
    ${seguir.length ? tira('Sigue por donde lo dejaste', seguir.map(j => `<a class="apaisada" href="#/juego/${j.id}">${apaisada(j)}<h3>${esc(j.n)}</h3><p>${j.c - j.u === 1 ? 'Falta 1 logro' : `Faltan ${num(j.c - j.u)} logros`}, ${jugado(j.m)}</p></a>`).join('')) : ''}
    ${actividad.raros.length ? tira('Tus logros más raros', rarosPorJuego().slice(0, 30).map(l => `<a href="#/juego/${l.g}" title="${esc(porId.get(l.g)?.n)}">${ico(l.g, l)}<h3>${esc(l.n)}</h3><p>${pct(l.p)}</p></a>`).join(''), '<a class="enlace" href="#/raros">Ver la vitrina</a>', 'estante') : ''}
    ${hechos.length ? `<section class="mural"><div class="losas" aria-hidden="true">${Array.from({ length: cuantos }, (_, i) => vertical(hechos[i % hechos.length])).join('')}</div>
      <div class="dicho ancho"><p class="cifra" style="margin:0">${num(hechos.length)}</p><h2>${hechos.length === 1 ? 'juego completado' : 'juegos completados'}</h2><p>Llevas ${plural(juegos.reduce((s, j) => s + j.u, 0), 'logro', 'logros')} y una media del ${num(media, 1)} % en los ${num(empezados.length)} juegos que has empezado.</p><a class="boton" href="#/biblioteca/completados">Ver los completados</a></div></section>` : ''}`;
  // Se abre con el que estás jugando ahora, si es de los que te quedan cerca.
  const actual = [...lista].sort(ORDENES.reciente[1])[0];
  if (lista.length) {
    pintarElegido(lista.find(j => j.id === elegidoId) ?? (fij.length ? lista[0] : actual));
    const b = $('.elegir[aria-pressed=true]', main), c = b.parentElement;
    if (b.offsetLeft > c.clientWidth - 200) c.scrollTo({ left: b.offsetLeft - 200, behavior: 'instant' });
  } else ambientar(null);
  vigilarTiras(main);
  $$('.carril', main).forEach(c => c.onkeydown = e => {
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key], hijo = d && document.activeElement.closest('.carril > *');
    const s = hijo && (d > 0 ? hijo.nextElementSibling : hijo.previousElementSibling);
    if (s) { e.preventDefault(); s.focus({ preventScroll: true }); s.scrollIntoView({ block: 'nearest', inline: 'nearest' }); if (s.matches('.elegir')) pintarElegido(porId.get(Number(s.dataset.id))); }
  });
  main.onclick = e => {
    const v = e.target.closest('[data-mover]');
    if (v) { const c = $('.carril', v.closest('.tira')); c.scrollBy({ left: v.dataset.mover * c.clientWidth * .8 }); return; }
    const b = e.target.closest('.elegir');
    if (b) { pintarElegido(porId.get(Number(b.dataset.id))); if (innerWidth <= 820 || scrollY > 200) scrollTo({ top: 0, behavior: 'smooth' }); return; }
    const m = e.target.closest('[data-fijados]');
    if (m) { const j = porId.get(Number(m.dataset.fijados)); alternar('fijados', j.id); m.outerHTML = botonMarca(j, 'fijados', true); $('.elegido [data-fijados]').focus(); }
  };
}

// ---------- Biblioteca ----------
const filtros = { texto: '', ver: 'curso', orden: 'esfuerzo', minimo: 0 };
const tarjeta = j => `<li class="juego" data-id="${j.id}"><a href="#/juego/${j.id}">${vertical(j)}${barra(j)}<h3>${esc(j.n)}</h3><p>${completado(j) ? `<span class="cien">100 %</span>, ${plural(j.c, 'logro', 'logros')}` : j.u ? `${j.c - j.u === 1 ? 'Falta' : 'Faltan'} ${num(j.c - j.u)} de ${num(j.c)}` : plural(j.c, 'logro', 'logros')}</p></a>${completado(j) ? '' : `<div class="marcas">${botonMarca(j, 'fijados')}${botonMarca(j, 'descartados')}</div>`}</li>`;
function vistaBiblioteca(main, ver) {
  if (VER[ver]) filtros.ver = ver;
  ambientar(porId.get(elegidoId) ?? juegos.filter(VER.curso[1]).sort(ORDENES.reciente[1])[0], 'solo');
  const opciones = (o, sel) => o.map(([v, t]) => `<option value="${v}" ${String(sel) === String(v) ? 'selected' : ''}>${t}</option>`).join('');
  main.innerHTML = `<section class="pagina ancho"><h1>Biblioteca</h1>
    <form class="filtros" role="search"><div class="fichas" role="group" aria-label="Ver"></div>
      <div class="campos"><input type="search" name="texto" aria-label="Buscar un juego" placeholder="Buscar un juego" value="${esc(filtros.texto)}" autocomplete="off">
      <select name="minimo" aria-label="Rareza de lo que falta">${opciones([[0, 'Cualquier rareza'], [1, 'Nada por debajo del 1 %'], [5, 'Nada por debajo del 5 %'], [10, 'Nada por debajo del 10 %']], filtros.minimo)}</select>
      <select name="orden" aria-label="Ordenar por">${opciones(Object.entries(ORDENES).map(([k, [t]]) => [k, t]), filtros.orden)}</select></div></form>
    <div id="resultado"></div></section>`;
  const form = $('form', main), caja = $('#resultado', main);
  const pintarFichas = () => { $('.fichas', main).innerHTML = Object.entries(VER).map(([k, [t, f]]) => `<button type="button" data-ver="${k}" aria-pressed="${filtros.ver === k}">${t} <span>${num(juegos.filter(f).length)}</span></button>`).join(''); };
  const pintar = () => {
    nuevoVigia();
    const t = sinTildes(filtros.texto.trim());
    const lista = juegos.filter(VER[filtros.ver][1]).filter(j => !t || sinTildes(j.n).includes(t))
      .filter(j => !filtros.minimo || completado(j) || (masRaro(j) ?? 0) >= filtros.minimo).sort(ORDENES[filtros.orden][1]);
    const filtrada = t || filtros.minimo;
    caja.innerHTML = lista.length ? `<p class="cuenta" aria-live="polite">${filtrada ? plural(lista.length, 'juego coincide', 'juegos coinciden') : ''}</p><ul class="rejilla-juegos"></ul>`
      : `<p class="vacio">${filtros.ver === 'fijados' && !filtrada ? 'Aún no has fijado ningún juego. Pulsa «Fijar» en la ficha de un juego y aparecerá el primero en Inicio.' : filtros.ver === 'descartados' && !filtrada ? 'No has descartado ningún juego. Descarta los que no quieras completar y dejarán de aparecer en las demás listas.' : 'Ningún juego coincide. Prueba con otro nombre o quita algún filtro.'}</p>`;
    if (lista.length) porTandas($('ul', caja), lista, tarjeta, 60);
  };
  pintarFichas(); pintar();
  form.onsubmit = e => e.preventDefault();
  form.oninput = () => { const d = new FormData(form); Object.assign(filtros, { texto: d.get('texto'), orden: d.get('orden'), minimo: Number(d.get('minimo')) }); pintar(); };
  main.onclick = e => {
    const v = e.target.closest('[data-ver]');
    if (v) { filtros.ver = v.dataset.ver; history.replaceState(null, '', `#/biblioteca/${filtros.ver}`); pintarFichas(); pintar(); $(`[data-ver=${filtros.ver}]`, main).focus(); return; }
    const b = e.target.closest('[data-fijados],[data-descartados]');
    if (!b) return;
    const lista = b.dataset.fijados ? 'fijados' : 'descartados', id = Number(b.dataset[lista]), j = porId.get(id), li = b.closest('.juego');
    alternar(lista, id); pintarFichas();
    if (VER[filtros.ver][1](j)) { $('.marcas', li).innerHTML = botonMarca(j, 'fijados') + botonMarca(j, 'descartados'); $(`[data-${lista}]`, li).focus(); }
    else { const otro = li.nextElementSibling ?? li.previousElementSibling; li.remove(); otro ? $('a', otro).focus({ preventScroll: true }) : pintar(); }
  };
}

// ---------- Ficha de un juego ----------
async function vistaJuego(main, id, vigente) {
  const j = porId.get(id);
  if (!j) { ambientar(null); main.innerHTML = '<section class="pagina ancho"><h1>Ese juego no está en la lista</h1><p class="entrada">Puede que no tenga logros o que aún no se haya sincronizado. <a href="#/biblioteca">Ir a la biblioteca</a></p></section>'; return; }
  const f = await traer(`logros/${id}.json`);
  if (!vigente()) return;
  if (!f) throw new Error('Faltan los logros de este juego');
  const faltan = pendientesDe(f), hechos = f.logros.filter(l => l.t !== null).sort((a, b) => b.t - a.t);
  const casiNadie = faltan.filter(l => l.p === 0).length;
  document.title = `${j.n} | Cazador de logros`;
  ambientar(j, 'corto');
  main.innerHTML = `<article class="ficha ancho"><div class="elegido"><div class="logo"></div>
      <h1>${completado(j) ? 'Completado' : `Te ${faltan.length === 1 ? 'falta' : 'faltan'} ${plural(faltan.length, 'logro', 'logros')}`}<span class="oculto"> en ${esc(j.n)}</span></h1>${marcador(j)}
      <div class="botones">${botonJugar(j, 'fuerte')}<a class="boton ${pc ? '' : 'fuerte'}" href="https://steamcommunity.com/app/${id}/guides/?browsefilter=toprated&amp;requiredtags%5B%5D=Achievements" target="_blank" rel="noopener">Guías de logros</a>
        ${completado(j) ? '' : botonMarca(j, 'fijados', true) + botonMarca(j, 'descartados', true)}
        <a class="boton" href="https://store.steampowered.com/app/${id}/" target="_blank" rel="noopener">Ver en Steam</a></div></div>
    <div class="panel"><div class="fichas" role="group" aria-label="Logros">${faltan.length ? `<button type="button" data-ver="faltan" aria-pressed="true">Pendientes <span>${num(faltan.length)}</span></button>` : ''}${hechos.length ? `<button type="button" data-ver="hechos" aria-pressed="${!faltan.length}">Conseguidos <span>${num(hechos.length)}</span></button>` : ''}</div>
      ${completado(j) ? '' : `<label class="horas"><span>Horas que calculas para el 100 %</span><input type="number" min="0" max="99999" step="1" inputmode="numeric" value="${esc(mio.horas[id] ?? '')}"><span id="quedan"></span></label>`}</div>
    <div id="lista"></div></article>`;
  ponerLogo($('.logo', main), j);
  const pintar = cual => {
    nuevoVigia();
    $$('[data-ver]', main).forEach(b => b.setAttribute('aria-pressed', b.dataset.ver === cual));
    $('#lista').innerHTML = `${cual === 'faltan' && casiNadie ? `<p class="aviso">${casiNadie === 1 ? 'Hay un logro que no tiene casi nadie: puede que sea nuevo o que no se pueda' : `Hay ${num(casiNadie)} logros que no tiene casi nadie: puede que sean nuevos o que no se puedan`} conseguir. Compruébalo en las guías antes de empezar.</p>` : ''}<ul class="logros"></ul>`;
    porTandas($('#lista .logros'), cual === 'faltan' ? faltan : hechos, l => logro(l, { g: id, conFecha: cual === 'hechos' }), 90);
  };
  pintar(faltan.length ? 'faltan' : 'hechos');
  const campo = $('.horas input', main);
  if (campo) {
    const calcular = () => {
      const h = Number(campo.value), q = h - (j.m ?? 0) / 60;
      if (h > 0) mio.horas[id] = h; else delete mio.horas[id];
      guardarMio();
      $('#quedan').textContent = h > 0 ? (q > 0 ? `Te quedarían unas ${num(q)} h` : 'Ya has pasado de esas horas') : '';
    };
    campo.oninput = calcular; calcular();
  }
  main.onclick = e => {
    const v = e.target.closest('[data-ver]');
    if (v) return pintar(v.dataset.ver);
    const b = e.target.closest('button[data-fijados],button[data-descartados]');
    if (!b) return;
    const lista = b.dataset.fijados ? 'fijados' : 'descartados';
    alternar(lista, id);
    for (const l of ['fijados', 'descartados']) $(`button[data-${l}]`, main).outerHTML = botonMarca(j, l, true);
    $(`button[data-${lista}]`, main).focus();
  };
}

// ---------- Progreso ----------
let periodo = 'meses';
function serie() {
  const m = actividad.meses, claves = Object.keys(m);
  if (periodo === 'anos') {
    const a = {};
    for (const k of claves) a[k.slice(0, 4)] = (a[k.slice(0, 4)] ?? 0) + m[k];
    const ini = Number(claves[0].slice(0, 4)), fin = new Date().getFullYear();
    return Array.from({ length: Math.max(1, fin - ini + 1) }, (_, i) => ({ t: String(ini + i), corto: String(ini + i), v: a[ini + i] ?? 0 }));
  }
  const hoy = new Date();
  return Array.from({ length: 24 }, (_, i) => {
    const d = new Date(hoy.getFullYear(), hoy.getMonth() - 23 + i, 1), k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    return { t: d.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' }), corto: d.getMonth() === 0 || i === 0 ? `${d.toLocaleDateString('es-ES', { month: 'short' })} ${d.getFullYear()}` : i % 3 === 0 && d.getMonth() % 3 === 0 ? d.toLocaleDateString('es-ES', { month: 'short' }) : d.getMonth() % 3 === 0 && i < 22 && i > 1 ? d.toLocaleDateString('es-ES', { month: 'short' }) : '', v: m[k] ?? 0 };
  });
}
function grafica(caja) {
  const k = rem(), s = serie(), W = Math.max(280, caja.clientWidth), H = W < 600 ? 220 : Math.max(300, Math.min(W * .22, innerHeight * .5)), iz = 52 * k, ab = 28 * k, ar = 24 * k;
  const max = Math.max(1, ...s.map(d => d.v)), base10 = 10 ** Math.floor(Math.log10(max / 3 || 1));
  const paso = Math.max(1, [1, 2, 5, 10].map(n => n * base10).find(n => max / n <= 4) ?? base10 * 10), tope = Math.ceil(max / paso) * paso;
  const y = v => ar + (H - ar - ab) * (1 - v / tope), an = (W - iz) / s.length, b = Math.max(2, Math.min(64 * k, an * .8)), iMax = s.findIndex(d => d.v === max);
  const salto = Math.ceil(40 * k / an);
  const lineas = Array.from({ length: Math.round(tope / paso) + 1 }, (_, i) => i * paso).map(v => `<line class="rejilla" x1="${iz}" x2="${W}" y1="${y(v)}" y2="${y(v)}"/><text x="${iz - 10 * k}" y="${y(v) + 4 * k}" text-anchor="end">${num(v)}</text>`).join('');
  const barras = s.map((d, i) => {
    const x = iz + i * an + (an - b) / 2, h = y(0) - y(d.v), r = Math.min(4 * k, h, b / 2);
    const et = periodo === 'anos' ? (i % salto === 0 ? d.corto : '') : W < 600 ? (/\d/.test(d.corto) && (i === 0 || i > 3) ? d.corto : '') : d.corto;
    return `<g tabindex="0" role="img" aria-label="${esc(d.t)}: ${plural(d.v, 'logro', 'logros')}" data-i="${i}"><rect class="zona" x="${iz + i * an}" y="${ar}" width="${an}" height="${H - ar - ab}"/>
      ${d.v ? `<path class="columna" d="M${x} ${y(0)}v${-(h - r)}q0 ${-r} ${r} ${-r}h${b - 2 * r}q${r} 0 ${r} ${r}v${h - r}z"/>` : ''}
      ${i === iMax && d.v ? `<text class="valor" x="${x + b / 2}" y="${y(d.v) - 7 * k}" text-anchor="middle">${num(d.v)}</text>` : ''}
      ${et ? `<text x="${i === 0 && periodo === 'meses' ? iz : x + b / 2}" y="${H - 6 * k}" text-anchor="${i === 0 && periodo === 'meses' ? 'start' : 'middle'}">${esc(et)}</text>` : ''}</g>`;
  }).join('');
  caja.innerHTML = `<svg viewBox="0 0 ${W} ${H}" aria-label="Logros conseguidos por ${periodo === 'anos' ? 'año' : 'mes'}">${lineas}${barras}</svg>`;
  const ver = e => {
    const g = e.target.closest('g[data-i]'); if (!g) return ocultarGlobo();
    const d = s[g.dataset.i], r = ($('.columna', g) ?? $('.zona', g)).getBoundingClientRect();
    mostrarGlobo(r.left + r.width / 2, d.v ? r.top : r.bottom - 10, `<b>${plural(d.v, 'logro', 'logros')}</b>${esc(d.t)}`);
  };
  caja.onpointermove = ver; caja.onpointerleave = ocultarGlobo; caja.onfocusin = ver; caja.onfocusout = ocultarGlobo;
  $('#tabla').innerHTML = `<table><thead><tr><th>${periodo === 'anos' ? 'Año' : 'Mes'}</th><th>Logros</th></tr></thead><tbody>${[...s].reverse().map(d => `<tr><td>${esc(d.t)}</td><td>${num(d.v)}</td></tr>`).join('')}</tbody></table>`;
}
let alRedimensionar = null;
function vistaProgreso(main) {
  const ult = juegos.filter(j => completado(j) && j.l).sort((a, b) => b.l - a.l);
  const ref = porId.get(actividad.recientes[0]?.g);
  ambientar(ref ?? null, 'corto');
  if (!Object.keys(actividad.meses).length) { main.innerHTML = '<section class="pagina ancho"><h1>Aún no hay logros con fecha</h1><p class="entrada">Cuando consigas alguno y se sincronice, aparecerá aquí.</p></section>'; return; }
  const ano = String(new Date().getFullYear()), este = Object.entries(actividad.meses).reduce((s, [k, n]) => s + (k.startsWith(ano) ? n : 0), 0);
  const comp = ult.filter(j => new Date(j.l * 1000).getFullYear() === Number(ano)).length;
  main.innerHTML = `<section class="pagina ancho"><h1>${plural(este, 'logro', 'logros')} este año</h1>
    <p class="entrada">${comp ? `Y ${plural(comp, 'juego completado', 'juegos completados')}. ` : ''}Steam guarda la fecha de cada logro, así que aquí está también lo que conseguiste antes de tener esta app.</p>
    <div class="lamina"><div class="fichas" role="group" aria-label="Periodo"><button type="button" data-p="meses">Últimos 24 meses</button><button type="button" data-p="anos">Por años</button></div>
    <div class="grafica"></div><details><summary>Ver los datos en una tabla</summary><div id="tabla"></div></details></div></section>
    ${ult.length ? tira('Últimos juegos completados', ult.slice(0, 24).map(j => `<a class="elegir" href="#/juego/${j.id}" style="text-decoration:none">${vertical(j)}<small>${esc(j.n)}</small><span class="tenue" style="font-size:.84rem">${fecha(j.l)}</span></a>`).join(''), '<a class="enlace" href="#/biblioteca/completados">Verlos todos</a>') : ''}
    <section class="bloque ancho"><h2>Últimos logros</h2><ul class="logros" id="rec"></ul></section>`;
  const caja = $('.grafica', main);
  const pinta = () => { $$('[data-p]', main).forEach(b => b.setAttribute('aria-pressed', b.dataset.p === periodo)); grafica(caja); };
  main.onclick = e => {
    const b = e.target.closest('[data-p]'); if (b) { periodo = b.dataset.p; pinta(); }
    const v = e.target.closest('[data-mover]'); if (v) { const c = $('.carril', v.closest('.tira')); c.scrollBy({ left: v.dataset.mover * c.clientWidth * .8 }); }
  };
  vigilarTiras(main);
  pinta(); alRedimensionar = pinta;
  $('#rec').innerHTML = actividad.recientes.slice(0, 24).map(l => logro(l, { conFecha: true })).join('');
}

// ---------- Vitrina ----------
function vistaRaros(main) {
  const r = actividad.raros, podio = rarosPorJuego().slice(0, 3);
  if (!r.length) { ambientar(null); main.innerHTML = '<section class="pagina ancho"><h1>La vitrina está vacía</h1><p class="entrada">Aquí saldrán los logros que consigas y tenga menos gente.</p></section>'; return; }
  ambientar(porId.get(r[0].g), 'solo');
  main.innerHTML = `<section class="pagina ancho"><h1>Tu vitrina</h1><p class="entrada">Los ${num(r.length)} logros que has conseguido y que menos jugadores de Steam tienen. El porcentaje es sobre todos los que poseen el juego.</p>
    <div class="podio">${podio.map(l => `<a href="#/juego/${l.g}"><img src="${arte(l.g, 'library_hero.jpg')}" alt="">${ico(l.g, l)}<h2>${esc(l.n)}</h2><p>${esc(porId.get(l.g)?.n ?? '')}</p><p class="cifra">${pct(l.p)}</p></a>`).join('')}</div>
    <ul class="logros"></ul></section>`;
  porTandas($('.logros', main), r.filter(l => !podio.some(p => p.g === l.g && p.i === l.i)), l => logro(l, { conFecha: true }), 48);
}

// ---------- Datos, privacidad y condiciones ----------
const enPages = /^([\w-]+)\.github\.io$/.exec(location.hostname);
const repo = enPages ? `https://github.com/${enPages[1]}/${location.pathname.split('/')[1]}` : null;
function vistaDatos(main) {
  if (pc) return vistaDatosPc(main);
  main.innerHTML = `<div class="ancho"><div class="pagina prosa"><h1>Datos, privacidad y condiciones</h1>
    <p>Esta web muestra los juegos y logros de una sola cuenta de Steam, la de ${esc(estado?.nombre ?? 'su dueño')}, que es quien la ha creado y quien pide esos datos. No se consulta la cuenta de nadie más y no hay inicio de sesión.</p>
    <h2>Qué datos de Steam se guardan</h2>
    <ul><li>Los juegos con logros a los que ha jugado: nombre, icono, minutos jugados y última fecha de juego.</li>
    <li>Los logros de esos juegos: nombre, descripción, icono, porcentaje global de jugadores que lo tienen, y si está conseguido y cuándo.</li></ul>
    <p>Los juegos marcados como privados en Steam no se publican. No se guardan contraseñas, amigos, compras ni el identificador numérico de la cuenta.</p>
    <h2>Dónde están y cómo se borran</h2>
    <p>Los datos están en un repositorio público de GitHub y se publican con GitHub Pages. GitHub, Inc. los aloja en Estados Unidos y en los demás países donde tiene centros de datos, según su <a href="https://docs.github.com/site-policy/privacy-policies/github-general-privacy-statement" target="_blank" rel="noopener">declaración de privacidad</a>. Se actualizan solos varias veces al día. Un juego que sale de la biblioteca o que su dueño excluye deja de publicarse en la siguiente sincronización, aunque puede seguir en el historial del repositorio hasta que se borre.</p>
    <h2>Si estás de visita</h2>
    <p>La web no usa cookies ni analítica. Los juegos que fijas o descartas y las horas que apuntas se guardan solo en tu navegador. Las imágenes se cargan desde los servidores de Steam y la página desde GitHub, así que ambos reciben tu dirección IP, como en cualquier web.</p>
    ${mio.fijados.length || mio.descartados.length || Object.keys(mio.horas).length ? '<p><button type="button" class="boton" id="olvidar">Borrar lo guardado en este navegador</button></p>' : ''}
    <h2>Condiciones</h2>
    <p>Los datos proceden de Steam, a través de la Steam Web API, y su uso está sujeto a las <a href="https://steamcommunity.com/dev/apiterms" target="_blank" rel="noopener">condiciones de Valve</a>. Esta web no está afiliada a Valve ni respaldada por ella. Steam y el logotipo de Steam son marcas de Valve Corporation. Los nombres e imágenes de los juegos son de sus propietarios.</p>
    <p>Los datos se ofrecen «tal cual» y «según disponibilidad», sin garantía de ningún tipo, expresa o implícita, incluidas las de comerciabilidad, idoneidad para un fin concreto, exactitud, titularidad, ausencia de infracción y acceso sin interrupciones ni errores. El riesgo de usarlos es de quien los usa. En la medida que permita la ley, ni Valve, ni sus proveedores, ni el autor de esta web responden de daños directos, indirectos, incidentales, especiales, consecuentes o punitivos, aunque se les haya avisado de que podían ocurrir.</p>
    <h2>Cómo se calcula el esfuerzo</h2>
    <p>Cada logro pendiente suma un punto o más, según lo raro que sea dentro de su juego: si lo tiene cuatro veces menos gente que el logro más común, suma dos; si lo tiene cien veces menos, diez. Los juegos con menos puntos salen primero. Es una orientación: no sabe si un logro es largo, depende de tener gente en línea o ya no se puede conseguir.</p>
    ${repo ? `<h2>Código y sincronización</h2><p><a href="${repo}" target="_blank" rel="noopener">Código en GitHub</a>. Si eres el dueño, puedes <a href="${repo}/actions/workflows/sincronizar.yml" target="_blank" rel="noopener">sincronizar ahora</a> con el botón «Run workflow».</p>` : ''}
    </div></div>`;
  const b = $('#olvidar', main);
  if (b) b.onclick = () => { Object.assign(mio, { fijados: [], descartados: [], horas: {} }); try { localStorage.removeItem(CLAVE); } catch { /* sin almacenamiento */ } b.replaceWith('Borrado.'); };
}
function vistaSinDatos(main) {
  if (pc) return vistaAjustes(main);
  main.innerHTML = `<div class="ancho"><div class="pagina prosa"><h1>Falta la primera sincronización</h1><p>La web está publicada, pero aún no ha descargado nada de Steam.</p>
    <ol><li>En tu perfil de Steam, pon «Detalles de los juegos» en <strong>Público</strong> (Editar perfil, Privacidad).</li>
    <li>Consigue tu clave en <a href="https://steamcommunity.com/dev/apikey" target="_blank" rel="noopener">steamcommunity.com/dev/apikey</a>.</li>
    <li>Guárdala en ${repo ? `<a href="${repo}/settings/secrets/actions" target="_blank" rel="noopener">los secretos del repositorio</a>` : 'los secretos del repositorio (Settings, Secrets and variables, Actions)'} con el nombre <code>STEAM_API_KEY</code>.</li>
    <li>${repo ? `Abre <a href="${repo}/actions/workflows/sincronizar.yml" target="_blank" rel="noopener">la tarea de sincronización</a>` : 'Abre la pestaña Actions'} y pulsa «Run workflow».</li></ol></div></div>`;
}

// ---------- Solo en la app de Windows ----------
function vistaDatosPc(main) {
  main.innerHTML = `<div class="ancho"><div class="pagina prosa"><h1>Datos, privacidad y condiciones</h1>
    <p>Esta app consulta en Steam los juegos y logros del perfil que has puesto en <a href="#/ajustes">Ajustes</a>, con tu propia clave y solo para enseñártelos a ti.</p>
    <h2>Qué se guarda y dónde</h2>
    <ul><li>Los juegos con logros a los que has jugado: nombre, icono, minutos jugados y última fecha de juego.</li>
    <li>Los logros de esos juegos: nombre, descripción, icono, porcentaje global de jugadores que lo tienen, y si lo has conseguido y cuándo.</li>
    <li>Tu clave de Steam, cifrada por Windows para tu usuario. Solo se envía a Steam.</li>
    <li>Los juegos que fijas o descartas y las horas que apuntas.</li></ul>
    <p>Todo se queda en este PC. La app no tiene servidor propio, ni analítica, ni cookies. Solo se conecta a Steam, para pedir los datos y las imágenes. Al desinstalarla, los datos se quedan en tu carpeta de usuario; puedes borrar antes la clave en Ajustes.</p>
    <h2>Condiciones</h2>
    <p>Los datos proceden de Steam, a través de la Steam Web API, y su uso está sujeto a las <a href="https://steamcommunity.com/dev/apiterms" target="_blank" rel="noopener">condiciones de Valve</a>. Esta app no está afiliada a Valve ni respaldada por ella. Steam y el logotipo de Steam son marcas de Valve Corporation. Los nombres e imágenes de los juegos son de sus propietarios.</p>
    <p>Los datos se ofrecen «tal cual» y «según disponibilidad», sin garantía de ningún tipo, expresa o implícita, incluidas las de comerciabilidad, idoneidad para un fin concreto, exactitud, titularidad, ausencia de infracción y acceso sin interrupciones ni errores. El riesgo de usarlos es de quien los usa. En la medida que permita la ley, ni Valve, ni sus proveedores, ni el autor de esta app responden de daños directos, indirectos, incidentales, especiales, consecuentes o punitivos, aunque se les haya avisado de que podían ocurrir.</p>
    <h2>Cómo se calcula el esfuerzo</h2>
    <p>Cada logro pendiente suma un punto o más, según lo raro que sea dentro de su juego: si lo tiene cuatro veces menos gente que el logro más común, suma dos; si lo tiene cien veces menos, diez. Los juegos con menos puntos salen primero. Es una orientación: no sabe si un logro es largo, depende de tener gente en línea o ya no se puede conseguir.</p>
  </div></div>`;
}
async function vistaAjustes(main) {
  const donde = location.hash, a = deSerie = await pc.inicio();
  if (location.hash !== donde) return;
  const conectada = a.hayClave;
  if (!/ajustes/.test(location.hash) && a.hayClave) return vistaDescargando(main);
  main.innerHTML = `<div class="ancho"><div class="pagina prosa ajustes"><h1>${a.hayClave ? 'Ajustes' : 'Conecta tu cuenta de Steam'}</h1>
    ${a.hayClave ? '' : `<ol><li>En tu perfil de Steam, pon «Detalles de los juegos» en <strong>Público</strong> (Editar perfil, Privacidad).</li>
      <li>Copia tu clave de <a href="https://steamcommunity.com/dev/apikey" target="_blank" rel="noopener">steamcommunity.com/dev/apikey</a>. Si ya la creaste para la web, sirve la misma.</li>
      <li>Pégala aquí. Se guarda cifrada en este PC y solo se envía a Steam.</li></ol>`}
    <form class="formulario" autocomplete="off">
      <label>Tu perfil de Steam<input name="perfil" value="${esc(a.perfil)}" spellcheck="false" required></label>
      <label>Clave de la Steam Web API<input name="clave" type="password" placeholder="${a.hayClave ? 'Guardada. Escribe otra para cambiarla' : '32 letras y números'}" spellcheck="false" ${a.hayClave ? '' : 'required'}></label>
      <p class="ayuda">El perfil es el final de su dirección: steamcommunity.com/id/<strong>${esc(a.perfil)}</strong>. Si pones otro, se borran los datos de este PC y se descarga su biblioteca desde cero.</p>
      <p class="respuesta" role="alert" hidden></p>
      <div class="botones"><button class="boton fuerte">${a.hayClave ? 'Guardar' : 'Conectar'}</button>${a.hayClave ? '<button type="button" class="boton" id="quitar">Borrar la clave de este PC</button>' : ''}</div>
    </form>
    <h2>Avisos</h2>
    <label class="casilla"><input type="checkbox" id="avisos" ${a.avisos ? 'checked' : ''}><span>Avisarme cuando consiga un logro o complete un juego</span></label>
    <h2>Atajos de teclado</h2>
    <p><kbd>F11</kbd> pantalla completa, <kbd>F5</kbd> actualizar, <kbd>Ctrl</kbd> <kbd>+</kbd> y <kbd>Ctrl</kbd> <kbd>−</kbd> cambiar el tamaño, <kbd>Ctrl</kbd> <kbd>0</kbd> tamaño normal.</p>
    <p class="ayuda">Versión ${esc(a.version)}. Se actualiza con Steam cada 5 minutos mientras está abierta.</p></div></div>`;
  const form = $('form', main), resp = $('.respuesta', main), boton = $('form .fuerte', main);
  const decir = (texto, mal) => { resp.hidden = !texto; resp.textContent = texto; resp.classList.toggle('mal', mal); };
  form.onsubmit = async e => {
    e.preventDefault();
    const texto = boton.textContent; boton.disabled = true; boton.textContent = 'Comprobando'; decir('');
    const r = await pc.conectar(form.clave.value, form.perfil.value).catch(() => ({ error: 'No se ha podido guardar. Prueba otra vez.' }));
    boton.disabled = false; boton.textContent = texto;
    if (r.error) { decir(r.error, true); form[r.campo ?? 'clave'].focus(); return; }
    form.clave.value = ''; deSerie.hayClave = true;
    await cargarDatos();
    if (!conectada || !juegos.length) location.hash = '#/'; else decir(`Guardado. Steam ha encontrado ${plural(r.juegos, 'juego', 'juegos')} en ese perfil.`, false);
  };
  const quitar = $('#quitar', main);
  if (quitar) quitar.onclick = async () => { await pc.borrarClave(); deSerie.hayClave = false; vistaAjustes(main); };
  $('#avisos', main).onchange = e => pc.avisos(e.target.checked);
}
function vistaDescargando(main) {
  main.innerHTML = '<section class="pagina ancho"><h1>Descargando tu biblioteca</h1><p class="entrada">Es solo la primera vez. Con muchos juegos puede tardar media hora; puedes minimizar la app mientras tanto.</p><div class="descarga"><div class="barra"><i style="width:0"></i></div><p></p></div></section>';
  pintarSituacion(deSerie.situacion);
}
function pintarSituacion(s) {
  deSerie.situacion = s;
  const b = $('#actualizar'), d = $('.descarga');
  b.classList.toggle('girando', s.fase === 'sincronizando');
  b.disabled = s.fase === 'sincronizando';
  if (d) {
    $('i', d).style.width = s.total ? `${s.hechos / s.total * 100}%` : '0';
    $('p', d).textContent = s.fase === 'error' ? s.mensaje : s.total ? `${num(s.hechos)} de ${plural(s.total, 'juego revisado', 'juegos revisados')}` : 'Preguntando a Steam';
  }
  pintarSincro();
}
function prepararPc() {
  document.documentElement.classList.add('pc');
  $('#sincro').insertAdjacentHTML('afterend', `<div class="mandos"><button type="button" id="actualizar" aria-label="Actualizar" title="Actualizar (F5)">${ICONO.girar}</button><a href="#/ajustes" data-ruta="ajustes" aria-label="Ajustes" title="Ajustes">${ICONO.ajustes}</a></div>`);
  $('.pie p').innerHTML = $('.pie p').innerHTML.replace('Web personal', 'App personal');
  $('#actualizar').onclick = () => deSerie.hayClave ? pc.actualizar() : (location.hash = '#/ajustes');
  document.addEventListener('click', e => { const b = e.target.closest('[data-jugar]'); if (b) pc.jugar(Number(b.dataset.jugar)); });
  pc.alIr(ruta => { location.hash = ruta; });
  pc.alCambiar(async s => {
    pintarSituacion(s);
    if (s.fase !== 'lista') return;
    const vacia = !juegos.length;
    await cargarDatos().catch(() => {});
    // Se repinta solo si hay logros o juegos nuevos, y nunca mientras se escribe.
    if ((s.cambios || vacia) && !/^(ajustes|datos)/.test(location.hash.replace(/^#\/?/, '')) && !document.activeElement?.matches('main input')) navegar(true);
  });
}

// ---------- Navegación ----------
const scrolls = new Map(); let anterior = null, turno = 0, listo = false;
async function navegar(mismaVista = false) {
  const altura = scrollY;
  const mi = ++turno, ruta = location.hash.replace(/^#\/?/, ''), [zona, arg] = ruta.split('/'), main = $('#contenido');
  if (anterior !== null && !mismaVista) scrolls.set(anterior.split('/')[0], scrollY);
  const primera = anterior === null, volver = anterior?.startsWith('juego') && zona !== 'juego' ? scrolls.get(zona) : 0;
  anterior = ruta;
  ocultarGlobo(); nuevoVigia(); medidor.disconnect(); main.onclick = null; alRedimensionar = null;
  document.title = 'Cazador de logros';
  $$('nav a, .mandos a').forEach(a => a.dataset.ruta === zona ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  try {
    if (zona === 'ajustes' && pc) { ambientar(porId.get(elegidoId) ?? null, 'solo'); await vistaAjustes(main); }
    else if (zona === 'datos') { ambientar(null); vistaDatos(main); }
    else if (!juegos.length) { ambientar(null); await vistaSinDatos(main); }
    else if (zona === 'juego') await vistaJuego(main, Number(arg), () => mi === turno);
    else if (zona === 'biblioteca') vistaBiblioteca(main, arg);
    else if (zona === 'progreso') vistaProgreso(main);
    else if (zona === 'raros') vistaRaros(main);
    else vistaInicio(main);
  } catch {
    if (mi === turno) { ambientar(null); main.innerHTML = '<section class="pagina ancho"><h1>No se ha podido cargar</h1><p class="entrada">Comprueba tu conexión y recarga la página.</p></section>'; }
  }
  if (mi !== turno || primera) return;
  if (mismaVista) { scrollTo({ top: altura, behavior: 'instant' }); return; }
  scrollTo({ top: volver || 0, behavior: 'instant' });
  main.focus({ preventScroll: true });
}
function pintarSincro() {
  const s = $('#sincro'), f = pc ? deSerie.situacion : {};
  if (f.fase === 'sincronizando') { s.classList.remove('vieja'); s.textContent = f.total > 15 ? `Revisando ${num(f.hechos)} de ${num(f.total)} juegos` : 'Actualizando'; s.title = ''; return; }
  if (f.fase === 'sin-clave' || f.tipo === 'clave') { s.classList.add('vieja'); s.innerHTML = `<a href="#/ajustes">${f.tipo ? 'Steam ha rechazado la clave' : 'Falta conectar tu cuenta de Steam'}</a>`; s.title = ''; return; }
  if (f.fase === 'error') { s.classList.add('vieja'); s.textContent = 'No se ha podido actualizar'; s.title = f.mensaje; return; }
  if (!estado?.ultima) { s.textContent = ''; return; }
  s.classList.toggle('vieja', !incrustados && Date.now() / 1000 - estado.ultima > 2 * 86400);
  s.innerHTML = incrustados?.aviso ? esc(incrustados.aviso) : `<span class="largo">Sincronizado con Steam </span>${hace(estado.ultima)}${estado.pendientes ? `, ${plural(estado.pendientes, 'juego', 'juegos')} por revisar` : ''}`;
  s.title = `Última sincronización: ${new Date(estado.ultima * 1000).toLocaleString('es-ES')}`;
}
let espera;
addEventListener('resize', () => { clearTimeout(espera); espera = setTimeout(() => alRedimensionar?.(), 120); });
const alDesplazar = () => { ocultarGlobo(); $('#cabecera').classList.toggle('fija', scrollY > 24); };
addEventListener('scroll', alDesplazar, { passive: true });
addEventListener('hashchange', () => { if (listo && /^#\/|^$|^#$/.test(location.hash)) navegar(); });
addEventListener('storage', e => { if (e.key === CLAVE) try { Object.assign(mio, { fijados: [], descartados: [], horas: {} }, JSON.parse(e.newValue)); } catch { /* ignorar */ } });

async function cargarDatos() {
  const [e, j, a] = await Promise.all([traer('estado.json'), traer('juegos.json'), traer('actividad.json')]);
  estado = e; juegos = j ?? []; actividad = a ?? { meses: {}, recientes: [], raros: [] };
  porId = new Map(juegos.map(x => [x.id, x]));
  pintarSincro();
}
(async () => {
  try {
    if (pc) { prepararPc(); deSerie = await pc.inicio(); pintarSituacion(deSerie.situacion); }
    await cargarDatos(); setInterval(pintarSincro, 60000);
  } catch {
    $('#contenido').innerHTML = '<section class="pagina ancho"><h1>No se han podido cargar los datos</h1><p class="entrada">Comprueba tu conexión y recarga la página.</p></section>';
    return;
  }
  listo = true;
  if (!deSerie.hayClave) location.replace('#/ajustes');
  navegar();
})();
})();
