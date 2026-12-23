'use strict';
(() => {
// ---------- Utilidades ----------
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const num = (n, d = 0) => n.toLocaleString('es-ES', { maximumFractionDigits: d, useGrouping: 'always' });
const pct = p => p == null ? 'Sin dato' : p === 0 ? '< 0,1 %' : `${num(p, 1)} %`;
const parte = p => p === 0 ? 'menos del 0,1 %' : `el ${pct(p)}`; // «lo tiene el 12 % de los jugadores»
const plural = (n, uno, varios) => `${num(n)} ${n === 1 ? uno : varios}`;
const horas = m => m == null ? '' : m < 60 ? `${m} min` : `${num(Math.round(m / 60))} h`;
const jugado = m => `${horas(m)} ${m < 60 ? 'jugados' : 'jugadas'}`;
const fecha = t => t ? new Date(t * 1000).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Sin fecha';
const completado = j => j.u === j.c;
const avance = j => { const p = j.u / j.c * 100; return completado(j) ? 100 : Math.min(99.9, Math.floor(p * 10) / 10); };
const masRaro = j => { const v = j.p.filter(p => p != null); return v.length ? v[v.length - 1] : null; };
const sinTildes = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function hace(t) {
  const m = Math.max(0, Math.round((Date.now() / 1000 - t) / 60));
  if (m < 2) return 'hace un momento';
  if (m < 60) return `hace ${m} minutos`;
  const h = Math.round(m / 60);
  if (h < 48) return `hace ${plural(h, 'hora', 'horas')}`;
  return `hace ${Math.round(h / 24)} días`;
}

// ---------- Datos ----------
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
function alternar(lista, id) {
  const otra = lista === 'fijados' ? 'descartados' : 'fijados';
  const esta = mio[lista].includes(id);
  mio[lista] = esta ? mio[lista].filter(x => x !== id) : [...mio[lista], id];
  if (!esta) mio[otra] = mio[otra].filter(x => x !== id);
  guardarMio();
  return !esta;
}

// ---------- Imágenes ----------
const IMG = 'https://cdn.akamai.steamstatic.com/steamcommunity/public/images/apps/';
const urlIcono = (id, s) => !s ? '' : /^https:/.test(s) ? s : `${IMG}${id}/${s}`;
const iniciales = n => n.replace(/[^\p{L}\p{N} ]/gu, '').split(' ').filter(Boolean).slice(0, 3).map(p => p[0]).join('').toUpperCase();
const portada = (j, enlace = true) => {
  const img = `<img src="https://cdn.akamai.steamstatic.com/steam/apps/${j.id}/header.jpg" alt="" loading="lazy" data-ico="${esc(j.ico ? `${IMG}${j.id}/${j.ico}.jpg` : '')}" data-ini="${esc(iniciales(j.n))}">`;
  return enlace ? `<a class="portada" href="#/juego/${j.id}" tabindex="-1" aria-hidden="true">${img}</a>` : `<div class="portada">${img}</div>`;
};
// Portada que no existe: icono del juego; si tampoco, iniciales.
document.addEventListener('error', e => {
  const i = e.target;
  if (i.tagName !== 'IMG') return;
  if (i.dataset.ico) { i.src = i.dataset.ico; i.dataset.ico = ''; i.className = 'icono'; }
  else if (i.dataset.ini) i.replaceWith(i.dataset.ini);
  else i.style.visibility = 'hidden';
}, true);

// ---------- Regla de rareza ----------
// Escala logarítmica: 100 % a la izquierda, 0,1 % a la derecha. Más a la derecha, más raro.
const posicion = p => Math.min(1, Math.max(0, (2 - Math.log10(Math.max(p, 0.1))) / 3));
const MARCAS = [100, 50, 10, 1, 0.1];
const eje = () => `<div class="eje" aria-hidden="true">${MARCAS.map(p => `<span style="left:${posicion(p) * 100}%">${pct(p)}</span>`).join('')}</div>`;
const mezcla = x => { const a = [168, 150, 82], b = [255, 206, 92]; return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * x)).join()})`; };
const dibujos = new WeakMap();
const observador = new ResizeObserver(es => es.forEach(e => pintar(e.target)));
function pintar(cv) {
  const d = dibujos.get(cv), w = cv.clientWidth, h = cv.clientHeight, k = devicePixelRatio || 1;
  if (!d || !w) return;
  cv.width = w * k; cv.height = h * k;
  const c = cv.getContext('2d'); c.scale(k, k);
  const util = w - 3, x = p => 1.5 + posicion(p) * util;
  c.fillStyle = 'rgba(169,193,182,.24)';
  for (const p of MARCAS) c.fillRect(Math.round(x(p)) - .5, 0, 1, h);
  const alto = h / d.length;
  d.forEach((carril, i) => {
    const y = i * alto + 4, a = alto - 8;
    c.fillRect(0, i * alto + alto / 2 - .5, w, 1);
    for (const p of carril.valores) {
      if (p == null) continue;
      c.fillStyle = carril.mate ? 'rgba(169,193,182,.7)' : mezcla(posicion(p));
      c.beginPath(); c.roundRect(x(p) - 1.5, y, 3, a, 1.5); c.fill();
    }
    c.fillStyle = 'rgba(169,193,182,.24)';
  });
}
function regla(cv, carriles) { dibujos.set(cv, carriles); observador.observe(cv); }
function textoRegla(j) {
  if (completado(j)) return 'Completado';
  const r = masRaro(j);
  return `${plural(j.c - j.u, 'logro pendiente', 'logros pendientes')}${r == null ? '' : `; el más raro lo tiene ${parte(r)} de los jugadores`}`;
}

// ---------- Piezas ----------
const ICONOS = {
  fijar: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M7 2.5h6l-.8 5.2 3 3.3H4.8l3-3.3zM10 11v6.5"/></svg>',
  descartar: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="M5.2 5.2l9.6 9.6"/></svg>',
};
const botonMarca = (j, lista, txt) => {
  const si = mio[lista].includes(j.id);
  const t = lista === 'fijados' ? (si ? 'Quitar de fijados' : 'Fijar') : (si ? 'Recuperar' : 'Descartar');
  return `<button type="button" data-${lista}="${j.id}" aria-pressed="${si}" title="${t}" ${txt ? 'class="boton"' : `aria-label="${t}: ${esc(j.n)}"`}>${txt ? t : ICONOS[lista === 'fijados' ? 'fijar' : 'descartar']}</button>`;
};
const subtitulo = j => [horas(j.m) && jugado(j.m), mio.horas[j.id] && !completado(j) && `unas ${num(Math.max(0, mio.horas[j.id] - (j.m ?? 0) / 60))} h por delante`].filter(Boolean).join(', ');
const fila = j => `<li class="fila" data-id="${j.id}">${portada(j)}
  <div><h3 class="nombre"><a href="#/juego/${j.id}">${esc(j.n)}</a></h3><p class="sub">${subtitulo(j)}</p></div>
  <canvas class="regla" role="img" aria-label="${esc(textoRegla(j))}"></canvas>
  <div class="faltan">${completado(j) ? `<b>100 %</b><span>${plural(j.c, 'logro', 'logros')}</span>` : `<b>${num(j.c - j.u)}</b><span>de ${num(j.c)} (${num(avance(j), 1)} %)</span>`}</div>
  <div class="marcas">${completado(j) ? '' : botonMarca(j, 'fijados') + botonMarca(j, 'descartados')}</div></li>`;
const logro = (l, { g, conFecha, ancla } = {}) => {
  const id = g ?? l.g, j = porId.get(l.g);
  return `<li class="logro" ${ancla ? `id="l-${esc(l.i)}" tabindex="-1"` : ''}><img class="ico" src="${esc(urlIcono(id, l.t === null && l.gris ? l.gris : l.ico))}" alt="" loading="lazy">
  <div><h3>${esc(l.n)}</h3><p class="sub">${l.d ? esc(l.d) : l.o ? 'Logro oculto: Steam no publica cómo se consigue.' : ''}${j ? `${l.d ? '<br>' : ''}<a href="#/juego/${j.id}">${esc(j.n)}</a>` : ''}</p></div>
  <div class="rareza"><span class="${l.p != null && l.p < 10 ? 'raro' : ''}">${pct(l.p)}</span>${conFecha ? `<small>${fecha(l.t)}</small>` : ''}</div></li>`;
};
// Añade elementos por tandas para que las listas largas no bloqueen el navegador.
function porTandas(ul, datos, html, tanda, alPintar) {
  let n = 0;
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'boton mas';
  const seguir = () => {
    const trozo = datos.slice(n, n + tanda), desde = ul.children.length;
    ul.insertAdjacentHTML('beforeend', trozo.map(html).join(''));
    if (alPintar) [...ul.children].slice(desde).forEach((li, i) => alPintar(li, trozo[i]));
    n += trozo.length;
    if (n >= datos.length) b.remove(); else b.textContent = `Mostrar ${num(Math.min(tanda, datos.length - n))} más`;
  };
  b.onclick = seguir;
  ul.after(b); seguir();
  return { hasta(i) { while (n <= i && n < datos.length) seguir(); } };
}
const globo = $('#globo');
function mostrarGlobo(x, y, html) {
  globo.innerHTML = html; globo.hidden = false;
  const r = globo.getBoundingClientRect();
  globo.style.left = `${Math.max(8, Math.min(innerWidth - r.width - 8, x - r.width / 2))}px`;
  globo.style.top = `${y - r.height - 12 < 8 ? y + 18 : y - r.height - 12}px`;
}
const ocultarGlobo = () => { globo.hidden = true; };

// ---------- Objetivos ----------
const filtros = { texto: '', ver: 'curso', orden: 'recomendados', minimo: 0 };
const ORDENES = {
  recomendados: ['Menos esfuerzo', (a, b) => a.e - b.e],
  pendientes: ['Menos logros pendientes', (a, b) => (a.c - a.u) - (b.c - b.u) || a.e - b.e],
  avance: ['Más cerca del 100 %', (a, b) => b.u / b.c - a.u / a.c || a.e - b.e],
  reciente: ['Jugado hace menos', (a, b) => (b.r ?? b.l ?? 0) - (a.r ?? a.l ?? 0)],
  horas: ['Más horas jugadas', (a, b) => (b.m ?? 0) - (a.m ?? 0)],
  nombre: ['Nombre', (a, b) => a.n.localeCompare(b.n, 'es')],
};
const VER = {
  curso: ['En curso', j => j.u > 0 && !completado(j) && !mio.descartados.includes(j.id)],
  sinempezar: ['Sin empezar', j => j.u === 0 && !mio.descartados.includes(j.id)],
  fijados: ['Fijados', j => mio.fijados.includes(j.id)],
  completados: ['Completados', completado],
  descartados: ['Descartados', j => mio.descartados.includes(j.id)],
  todos: ['Todos', () => true],
};
let propuesta = 0;
const candidatos = () => {
  const c = juegos.filter(j => VER.curso[1](j) || (mio.fijados.includes(j.id) && !completado(j))).sort(ORDENES.recomendados[1]);
  return [...c.filter(j => mio.fijados.includes(j.id)), ...c.filter(j => !mio.fijados.includes(j.id))];
};

async function pintarObjetivo(caja) {
  const lista = candidatos();
  if (!lista.length) { caja.innerHTML = '<h1>No te queda nada pendiente</h1><p class="detalle">Todos tus juegos empezados están completados o descartados.</p>'; return; }
  const j = lista[propuesta % lista.length], faltan = j.c - j.u, raro = masRaro(j);
  const porque = mio.fijados.includes(j.id) ? 'Lo tienes fijado.' : 'Es uno de los juegos en curso que menos esfuerzo te piden.';
  caja.innerHTML = `<h1>Te ${faltan === 1 ? 'falta' : 'faltan'} ${plural(faltan, 'logro', 'logros')} para completar <a href="#/juego/${j.id}">${esc(j.n)}</a></h1>
    <p class="detalle">${porque} ${raro == null ? '' : faltan === 1 ? `Lo tiene ${parte(raro)} de los jugadores.` : `El más raro lo tiene ${parte(raro)} de los jugadores.`}${j.m != null ? ` Llevas ${horas(j.m)}.` : ''}</p>
    <canvas class="regla" role="img" aria-label="${esc(textoRegla(j))}"></canvas>${eje()}
    <ul class="muestra"></ul>
    <div class="acciones"><a class="boton principal" href="#/juego/${j.id}">Ver el juego</a>${botonMarca(j, 'fijados', true)}<button type="button" class="boton" id="otra">Proponer otro</button></div>`;
  regla($('canvas', caja), [{ valores: j.p }]);
  $('#otra', caja).onclick = () => { propuesta = (propuesta + 1) % lista.length; pintarObjetivo(caja).then(() => $('#otra', caja)?.focus()); };
  const ficha = await traer(`logros/${j.id}.json`).catch(() => null);
  const ul = $('.muestra', caja);
  if (ficha && ul && location.hash.replace(/^#\/?/, '') === '') ul.innerHTML = pendientesDe(ficha).slice(0, 6).map(l => logro(l, { g: j.id })).join('');
}
const pendientesDe = f => f.logros.filter(l => l.t === null).sort((a, b) => (b.p ?? -1) - (a.p ?? -1));

function vistaObjetivos(main) {
  const empezados = juegos.filter(j => j.u > 0);
  const media = empezados.reduce((s, j) => s + j.u / j.c * 100, 0) / (empezados.length || 1);
  const opcion = (v, t, sel) => `<option value="${v}" ${String(sel) === String(v) ? 'selected' : ''}>${t}</option>`;
  main.innerHTML = `<section class="objetivo" aria-label="Siguiente objetivo"></section>
    <p class="resumen"><strong>${plural(juegos.filter(completado).length, 'juego completado', 'juegos completados')}</strong> de ${num(empezados.length)} empezados, <strong>${plural(juegos.reduce((s, j) => s + j.u, 0), 'logro', 'logros')}</strong> y una media del <strong>${num(media, 1)} %</strong> por juego.</p>
    <form class="filtros" role="search">
      <label class="buscar">Buscar<input type="search" name="texto" value="${esc(filtros.texto)}" placeholder="Nombre del juego" autocomplete="off"></label>
      <label>Ver<select name="ver">${Object.entries(VER).map(([k, [t]]) => opcion(k, t, filtros.ver)).join('')}</select></label>
      <label>Ordenar por<select name="orden">${Object.entries(ORDENES).map(([k, [t]]) => opcion(k, t, filtros.orden)).join('')}</select></label>
      <label>El más raro que falta<select name="minimo">${[[0, 'Cualquiera'], [1, 'Lo tiene el 1 % o más'], [5, 'Lo tiene el 5 % o más'], [10, 'Lo tiene el 10 % o más']].map(([v, t]) => opcion(v, t, filtros.minimo)).join('')}</select></label>
    </form>
    <div class="escala">${eje()}<span class="cuenta">Pendientes</span></div>
    <div id="resultado"></div>`;
  pintarObjetivo($('.objetivo', main));
  const caja = $('#resultado', main);
  const pintarLista = () => {
    const t = sinTildes(filtros.texto.trim());
    const lista = juegos.filter(VER[filtros.ver][1]).filter(j => !t || sinTildes(j.n).includes(t))
      .filter(j => !filtros.minimo || completado(j) || (masRaro(j) ?? 0) >= filtros.minimo).sort(ORDENES[filtros.orden][1]);
    caja.innerHTML = lista.length ? '<ol class="lista"></ol>' : `<p class="vacio">${filtros.ver === 'fijados' && !t ? 'Aún no has fijado ningún juego. Pulsa «Fijar» en la ficha de un juego sin completar para tenerlo a mano aquí.' : filtros.ver === 'descartados' && !t ? 'No has descartado ningún juego. Descarta los que no quieras completar y dejarán de aparecer en las demás listas.' : 'Ningún juego coincide. Prueba con otro nombre o quita algún filtro.'}</p>`;
    if (lista.length) porTandas($('ol', caja), lista, fila, 40, (li, j) => regla($('canvas', li), [{ valores: j.p }]));
  };
  pintarLista();
  const form = $('form', main);
  form.onsubmit = e => e.preventDefault();
  form.oninput = () => {
    const d = new FormData(form);
    Object.assign(filtros, { texto: d.get('texto'), ver: d.get('ver'), orden: d.get('orden'), minimo: Number(d.get('minimo')) });
    pintarLista();
  };
  main.onclick = e => {
    const b = e.target.closest('[data-fijados],[data-descartados]');
    if (!b) return;
    const lista = b.dataset.fijados ? 'fijados' : 'descartados', id = Number(b.dataset[lista]);
    alternar(lista, id);
    const li = b.closest('.fila'), j = porId.get(id);
    propuesta = 0;
    if (li && VER[filtros.ver][1](j)) {
      $('.marcas', li).innerHTML = botonMarca(j, 'fijados') + botonMarca(j, 'descartados');
      $(`[data-${lista}]`, li).focus();
    } else if (li) { const otro = li.nextElementSibling ?? li.previousElementSibling; li.remove(); $('.nombre a', otro ?? main)?.focus({ preventScroll: true }); }
    else pintarLista();
    pintarObjetivo($('.objetivo', main)).then(() => { if (!li) $('.objetivo [data-fijados]', main)?.focus(); });
  };
}

// ---------- Ficha de un juego ----------
async function vistaJuego(main, id, vigente) {
  const j = porId.get(id);
  if (!j) { main.innerHTML = '<div class="seccion"><h1>Ese juego no está en la lista</h1><p class="detalle">Puede que no tenga logros o que aún no se haya sincronizado. <a href="#/">Volver a los objetivos</a></p></div>'; return; }
  const f = await traer(`logros/${id}.json`);
  if (!vigente()) return;
  if (!f) throw new Error('Faltan los logros de este juego');
  const faltan = pendientesDe(f), hechos = f.logros.filter(l => l.t !== null).sort((a, b) => b.t - a.t);
  const casiNadie = faltan.filter(l => l.p === 0).length;
  document.title = `${j.n} | Cazador de logros`;
  main.innerHTML = `<article class="ficha">
    <div class="titulo">${portada(j, false)}<div><h1>${esc(j.n)}</h1>
      <p class="detalle">${num(j.u)} de ${plural(j.c, 'logro', 'logros')} (${num(avance(j), 1)} %)${j.m != null ? `, ${jugado(j.m)}` : ''}${j.l ? `. Último logro: ${fecha(j.l)}` : ''}${completado(j) ? '. Completado.' : ''}</p>
      <div class="acciones">${completado(j) ? '' : botonMarca(j, 'fijados', true) + botonMarca(j, 'descartados', true)}
        <a class="boton" href="https://steamcommunity.com/app/${id}/guides/?browsefilter=toprated&amp;requiredtags%5B%5D=Achievements" target="_blank" rel="noopener">Guías de logros</a>
        <a class="boton" href="https://store.steampowered.com/app/${id}/" target="_blank" rel="noopener">Página en Steam</a></div></div></div>
    <div class="reglagrande carriles"><div class="rotulos" aria-hidden="true"><span>Pendientes</span><span>Conseguidos</span></div>
      <canvas class="regla" role="img" aria-label="${esc(textoRegla(j))}"></canvas>${eje()}</div>
    <p class="pie-regla">Cada marca es un logro, colocado según el porcentaje de jugadores de Steam que lo tiene. Cuanto más a la derecha, más raro.</p>
    ${completado(j) ? '' : `<label class="horas">Horas totales que calculas para el 100 % <input type="number" min="0" max="99999" step="1" inputmode="numeric" value="${esc(mio.horas[id] ?? '')}"><span id="quedan"></span></label>`}
    ${faltan.length ? `<section class="bloque"><h2>Pendientes, del más común al más raro</h2>${casiNadie ? `<p class="sub">${casiNadie === 1 ? 'Hay un logro' : `Hay ${num(casiNadie)} logros`} que no tiene casi nadie: puede que ${casiNadie === 1 ? 'sea nuevo o que no se pueda' : 'sean nuevos o que no se puedan'} conseguir. Compruébalo en las guías antes de empezar.</p>` : ''}<ul class="logros" id="pend"></ul></section>` : ''}
    ${hechos.length ? '<section class="bloque"><h2>Conseguidos</h2><ul class="logros" id="hechos"></ul></section>' : ''}</article>`;

  const cv = $('canvas', main), carriles = [faltan, hechos];
  regla(cv, [{ valores: faltan.map(l => l.p) }, { valores: hechos.map(l => l.p), mate: true }]);
  const tandas = [];
  if (faltan.length) tandas[0] = porTandas($('#pend'), faltan, l => logro(l, { g: id, ancla: true }), 100);
  if (hechos.length) tandas[1] = porTandas($('#hechos'), hechos, l => logro(l, { g: id, conFecha: true, ancla: true }), 100);
  const cercano = e => {
    const r = cv.getBoundingClientRect(), k = e.clientY - r.top < r.height / 2 ? 0 : 1, x = (e.clientX - r.left - 1.5) / (r.width - 3);
    let mejor = -1, d = 14 / r.width;
    carriles[k].forEach((l, i) => { if (l.p == null) return; const q = Math.abs(posicion(l.p) - x); if (q < d) { d = q; mejor = i; } });
    return mejor < 0 ? null : { k, i: mejor, l: carriles[k][mejor], x: r.left + 1.5 + posicion(carriles[k][mejor].p) * (r.width - 3), y: r.top + k * r.height / 2 };
  };
  cv.onpointermove = e => { const c = cercano(e); c ? mostrarGlobo(c.x, c.y, `<b>${esc(c.l.n)}</b>${pct(c.l.p)}${c.k ? `, ${fecha(c.l.t)}` : ''}`) : ocultarGlobo(); };
  cv.onpointerleave = ocultarGlobo;
  cv.onclick = e => {
    const c = cercano(e); if (!c) return;
    ocultarGlobo(); tandas[c.k].hasta(c.i);
    document.querySelectorAll('.senalado').forEach(x => x.classList.remove('senalado'));
    const li = $(c.k ? '#hechos' : '#pend').children[c.i];
    li.classList.add('senalado'); li.scrollIntoView({ block: 'center' }); li.focus({ preventScroll: true });
  };
  const campo = $('.horas input', main);
  if (campo) {
    const calcular = () => {
      const h = Number(campo.value);
      if (h > 0) mio.horas[id] = h; else delete mio.horas[id];
      guardarMio();
      const q = h - (j.m ?? 0) / 60;
      $('#quedan').textContent = h > 0 ? (q > 0 ? `Te quedarían unas ${num(q)} h.` : 'Ya has pasado de esas horas.') : '';
    };
    campo.oninput = calcular; calcular();
  }
  main.onclick = e => {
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
  const s = serie(), W = Math.max(320, caja.clientWidth), H = W < 600 ? 220 : 300, iz = 52, ab = 28, ar = 24;
  const max = Math.max(1, ...s.map(d => d.v)), base10 = 10 ** Math.floor(Math.log10(max / 3 || 1));
  const paso = Math.max(1, [1, 2, 5, 10].map(k => k * base10).find(k => max / k <= 4) ?? base10 * 10), tope = Math.ceil(max / paso) * paso;
  const y = v => ar + (H - ar - ab) * (1 - v / tope), an = (W - iz) / s.length, b = Math.min(38, an - 2), iMax = s.findIndex(d => d.v === max);
  const salto = Math.ceil(40 / an);
  const lineas = Array.from({ length: Math.round(tope / paso) + 1 }, (_, i) => i * paso).map(v => `<line class="rejilla" x1="${iz}" x2="${W}" y1="${y(v)}" y2="${y(v)}"/><text x="${iz - 10}" y="${y(v) + 4}" text-anchor="end">${num(v)}</text>`).join('');
  const barras = s.map((d, i) => {
    const x = iz + i * an + (an - b) / 2, h = y(0) - y(d.v), r = Math.min(4, h, b / 2);
    const et = periodo === 'anos' ? (i % salto === 0 ? d.corto : '') : W < 600 ? (/\d/.test(d.corto) && (i === 0 || i > 3) ? d.corto : '') : d.corto;
    return `<g tabindex="0" role="img" aria-label="${esc(d.t)}: ${plural(d.v, 'logro', 'logros')}" data-i="${i}"><rect class="zona" x="${iz + i * an}" y="${ar}" width="${an}" height="${H - ar - ab}"/>
      ${d.v ? `<path class="barra" d="M${x} ${y(0)}v${-(h - r)}q0 ${-r} ${r} ${-r}h${b - 2 * r}q${r} 0 ${r} ${r}v${h - r}z"/>` : ''}
      ${i === iMax && d.v ? `<text class="valor" x="${x + b / 2}" y="${y(d.v) - 7}" text-anchor="middle">${num(d.v)}</text>` : ''}
      ${et ? `<text x="${i === 0 && periodo === 'meses' ? iz : x + b / 2}" y="${H - 6}" text-anchor="${i === 0 && periodo === 'meses' ? 'start' : 'middle'}">${esc(et)}</text>` : ''}</g>`;
  }).join('');
  caja.innerHTML = `<svg viewBox="0 0 ${W} ${H}" aria-label="Logros conseguidos por ${periodo === 'anos' ? 'año' : 'mes'}">${lineas}${barras}</svg>`;
  const ver = e => {
    const g = e.target.closest('g[data-i]'); if (!g) return ocultarGlobo();
    const d = s[g.dataset.i], r = ($('.barra', g) ?? $('.zona', g)).getBoundingClientRect();
    mostrarGlobo(r.left + r.width / 2, d.v ? r.top : r.bottom - 10, `<b>${plural(d.v, 'logro', 'logros')}</b>${esc(d.t)}`);
  };
  caja.onpointermove = ver; caja.onpointerleave = ocultarGlobo; caja.onfocusin = ver; caja.onfocusout = ocultarGlobo;
  $('#tabla').innerHTML = `<table><thead><tr><th>${periodo === 'anos' ? 'Año' : 'Mes'}</th><th>Logros</th></tr></thead><tbody>${[...s].reverse().map(d => `<tr><td>${esc(d.t)}</td><td>${num(d.v)}</td></tr>`).join('')}</tbody></table>`;
}
let alRedimensionar = null;
function vistaProgreso(main) {
  if (!Object.keys(actividad.meses).length) { main.innerHTML = '<div class="seccion"><h1>Aún no hay logros con fecha</h1><p class="detalle">Cuando consigas alguno y se sincronice, aparecerá aquí.</p></div>'; return; }
  const ult = juegos.filter(j => completado(j) && j.l).sort((a, b) => b.l - a.l);
  main.innerHTML = `<div class="seccion"><h1>Logros conseguidos</h1>
    <p class="detalle">Steam guarda la fecha de cada logro, así que la gráfica incluye también lo que conseguiste antes de tener esta web.</p>
    <div class="opciones" role="group" aria-label="Periodo"><button type="button" class="boton" data-p="meses">Últimos 24 meses</button><button type="button" class="boton" data-p="anos">Por años</button></div>
    <div class="grafica"></div><details><summary>Ver los datos en una tabla</summary><div id="tabla"></div></details>
    <div class="columnas"><section class="bloque"><h2>Últimos logros</h2><ul class="logros" id="rec"></ul></section>
    <section class="bloque"><h2>Últimos juegos completados</h2><ul class="logros" id="comp"></ul></section></div></div>`;
  const caja = $('.grafica', main);
  const pinta = () => { main.querySelectorAll('[data-p]').forEach(b => b.setAttribute('aria-pressed', b.dataset.p === periodo)); grafica(caja); };
  $('.opciones', main).onclick = e => { const b = e.target.closest('[data-p]'); if (b) { periodo = b.dataset.p; pinta(); } };
  pinta(); alRedimensionar = pinta;
  porTandas($('#rec'), actividad.recientes, l => logro(l, { conFecha: true }), 15);
  if (ult.length) porTandas($('#comp'), ult, j => `<li class="logro"><img class="ico" src="${esc(j.ico ? `${IMG}${j.id}/${j.ico}.jpg` : '')}" alt="" loading="lazy"><div><h3><a href="#/juego/${j.id}">${esc(j.n)}</a></h3><p class="sub">${plural(j.c, 'logro', 'logros')}${j.m != null ? `, ${horas(j.m)}` : ''}</p></div><div class="rareza"><small>${fecha(j.l)}</small></div></li>`, 15);
  else $('#comp').outerHTML = '<p class="vacio">Todavía no has completado ningún juego.</p>';
}

function vistaRaros(main) {
  main.innerHTML = `<div class="seccion"><h1>Tus logros más raros</h1><p class="detalle">Los ${num(actividad.raros.length)} que menos jugadores de Steam tienen. El porcentaje es sobre todos los que poseen el juego.</p><ul class="logros"></ul></div>`;
  porTandas($('.logros', main), actividad.raros, l => logro(l, { conFecha: true }), 50);
}

// ---------- Datos, privacidad y condiciones ----------
const enPages = /^([\w-]+)\.github\.io$/.exec(location.hostname);
const repo = enPages ? `https://github.com/${enPages[1]}/${location.pathname.split('/')[1]}` : null;
function vistaDatos(main) {
  main.innerHTML = `<div class="prosa"><h1>Datos, privacidad y condiciones</h1>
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
    </div>`;
  const b = $('#olvidar', main);
  if (b) b.onclick = () => { Object.assign(mio, { fijados: [], descartados: [], horas: {} }); try { localStorage.removeItem(CLAVE); } catch { /* sin almacenamiento */ } b.replaceWith('Borrado.'); };
}
function vistaSinDatos(main) {
  main.innerHTML = `<div class="prosa"><h1>Falta la primera sincronización</h1><p>La web está publicada, pero aún no ha descargado nada de Steam.</p>
    <ol><li>En tu perfil de Steam, pon «Detalles de los juegos» en <strong>Público</strong> (Editar perfil, Privacidad).</li>
    <li>Consigue tu clave en <a href="https://steamcommunity.com/dev/apikey" target="_blank" rel="noopener">steamcommunity.com/dev/apikey</a>.</li>
    <li>Guárdala en ${repo ? `<a href="${repo}/settings/secrets/actions" target="_blank" rel="noopener">los secretos del repositorio</a>` : 'los secretos del repositorio (Settings, Secrets and variables, Actions)'} con el nombre <code>STEAM_API_KEY</code>.</li>
    <li>${repo ? `Abre <a href="${repo}/actions/workflows/sincronizar.yml" target="_blank" rel="noopener">la tarea de sincronización</a>` : 'Abre la pestaña Actions'} y pulsa «Run workflow».</li></ol></div>`;
}

// ---------- Navegación ----------
const scrolls = new Map(); let anterior = null, turno = 0;
async function navegar() {
  const mi = ++turno, ruta = location.hash.replace(/^#\/?/, ''), [zona, arg] = ruta.split('/'), main = $('#contenido');
  if (anterior !== null) scrolls.set(anterior, scrollY);
  const primera = anterior === null, volver = anterior !== null && zona === '' ? scrolls.get('') : 0;
  anterior = ruta;
  ocultarGlobo(); observador.disconnect(); main.onclick = null; alRedimensionar = null;
  document.title = 'Cazador de logros';
  document.querySelectorAll('nav a').forEach(a => a.dataset.ruta === zona ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  try {
    if (zona === 'datos') vistaDatos(main);
    else if (!juegos.length) vistaSinDatos(main);
    else if (zona === 'juego') await vistaJuego(main, Number(arg), () => mi === turno);
    else if (zona === 'progreso') vistaProgreso(main);
    else if (zona === 'raros') vistaRaros(main);
    else vistaObjetivos(main);
  } catch {
    if (mi === turno) main.innerHTML = '<div class="seccion"><h1>No se ha podido cargar</h1><p class="detalle">Comprueba tu conexión y recarga la página.</p></div>';
  }
  if (mi !== turno || primera) return;
  scrollTo({ top: volver || 0, behavior: 'instant' });
  main.focus({ preventScroll: true });
}
function pintarSincro() {
  const s = $('#sincro');
  if (!estado?.ultima) return;
  const vieja = !incrustados && Date.now() / 1000 - estado.ultima > 2 * 86400;
  s.classList.toggle('vieja', vieja);
  s.textContent = incrustados?.aviso ?? `Sincronizado con Steam ${hace(estado.ultima)}${estado.pendientes ? `, ${plural(estado.pendientes, 'juego', 'juegos')} por revisar` : ''}`;
  s.title = new Date(estado.ultima * 1000).toLocaleString('es-ES');
}
let espera;
addEventListener('resize', () => { clearTimeout(espera); espera = setTimeout(() => alRedimensionar?.(), 120); });
addEventListener('scroll', ocultarGlobo, { passive: true });
addEventListener('hashchange', () => { if (/^#\/|^$|^#$/.test(location.hash)) navegar(); });
addEventListener('storage', e => { if (e.key === CLAVE) try { Object.assign(mio, { fijados: [], descartados: [], horas: {} }, JSON.parse(e.newValue)); } catch { /* ignorar */ } });

(async () => {
  try {
    const [e, j, a] = await Promise.all([traer('estado.json'), traer('juegos.json'), traer('actividad.json')]);
    estado = e; juegos = j ?? []; actividad = a ?? { meses: {}, recientes: [], raros: [] };
    porId = new Map(juegos.map(x => [x.id, x]));
    pintarSincro(); setInterval(pintarSincro, 60000);
  } catch {
    $('#contenido').innerHTML = '<div class="seccion"><h1>No se han podido cargar los datos</h1><p class="detalle">Comprueba tu conexión y recarga la página.</p></div>';
    return;
  }
  navegar();
})();
})();
