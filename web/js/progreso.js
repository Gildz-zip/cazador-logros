import { $, $$, completado, D, diaLargo, esc, fecha, guardarMio, media, METAS, mio, num, plural, rem } from './nucleo.js?v=dev';
import { ambientar, vertical } from './arte.js?v=dev';
import { anillo, globoSobre, ICONO, logro, mostrarGlobo, ocultarGlobo, opciones, tira, vacia, vigilarTiras } from './piezas.js?v=dev';
import { cifra, vigilar } from './efectos.js?v=dev';
import { cartelAnual } from './inicio.js?v=dev';

const DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
const clave = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const nivel = n => n === 0 ? 0 : n < 3 ? 1 : n < 8 ? 2 : n < 20 ? 3 : 4;

// Calendario de un año: una casilla por día, columnas por semana de lunes a domingo.
export function calendario(ano) {
  const ini = new Date(ano, 0, 1), hueco = (ini.getDay() + 6) % 7, hoy = clave(new Date()), celdas = [], meses = [];
  for (let d = new Date(ini), i = hueco; d.getFullYear() === ano; d.setDate(d.getDate() + 1), i++) {
    const k = clave(d), n = D.est.dias[k] ?? 0, col = Math.floor(i / 7);
    if (d.getDate() === 1) meses.push(`<text x="${col * 14 + (i % 7 ? 14 : 0)}" y="9">${d.toLocaleDateString('es-ES', { month: 'short' })}</text>`);
    celdas.push(`<rect x="${col * 14}" y="${16 + i % 7 * 14}" width="11.500" height="11.500" rx="3" class="n${nivel(n)} ${k > hoy ? 'futuro' : ''}" data-dia="${k}" data-n="${n}" style="--i:${col}"/>`);
  }
  return `<svg class="calendario" viewBox="0 0 742 114" role="img" aria-label="Logros por día en ${ano}">${meses.join('')}${celdas.join('')}</svg>`;
}
export const irAHoy = caja => { const f = $('rect.futuro', caja) ?? $$('rect', caja).at(-1); if (caja.scrollWidth > caja.clientWidth) caja.scrollLeft = f.getBoundingClientRect().right - $('svg', caja).getBoundingClientRect().left - caja.clientWidth + 8; };
export const globoDia = r => r.classList.contains('futuro') ? '' : `<b>${Number(r.dataset.n) ? plural(Number(r.dataset.n), 'logro', 'logros') : 'Ningún logro'}</b>${diaLargo(r.dataset.dia)}`;

// Barras pequeñas con una etiqueta debajo de algunas.
const barritas = (valores, etiqueta, ayuda, nombre) => { const max = Math.max(1, ...valores); return `<div class="barritas" role="img" aria-label="${nombre}">${valores.map((v, i) => `<div data-g="${esc(`<b>${plural(v, 'logro', 'logros')}</b>${ayuda(i)}`)}" class="${v === max ? 'max' : ''}"><i style="height:${v / max * 100}%;--i:${i}"></i><span>${etiqueta(i)}</span></div>`).join('')}</div>`; };

// ---------- Logros por mes o por año ----------
let periodo = 'meses';
function serie() {
  const m = D.actividad.meses, claves = Object.keys(m);
  if (periodo === 'anos') {
    const a = {};
    for (const k of claves) a[k.slice(0, 4)] = (a[k.slice(0, 4)] ?? 0) + m[k];
    const ini = Number(claves[0].slice(0, 4)), fin = new Date().getFullYear();
    return Array.from({ length: Math.max(1, fin - ini + 1) }, (_, i) => ({ t: String(ini + i), corto: String(ini + i), v: a[ini + i] ?? 0 }));
  }
  const hoy = new Date();
  return Array.from({ length: 24 }, (_, i) => {
    const d = new Date(hoy.getFullYear(), hoy.getMonth() - 23 + i, 1), mes = d.toLocaleDateString('es-ES', { month: 'short' });
    return { t: d.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' }), corto: d.getMonth() === 0 || i === 0 ? `${mes} ${d.getFullYear()}` : d.getMonth() % 3 === 0 && i > 1 && i < 22 ? mes : '', v: m[clave(d).slice(0, 7)] ?? 0 };
  });
}
const redondo = (max, partes = 4) => { const b = 10 ** Math.floor(Math.log10(max / 3 || 1)); return [1, 2, 5, 10].map(n => n * b).find(n => max / n <= partes) ?? b * 10; };
function grafica(caja) {
  const k = rem(), s = serie(), W = Math.max(280, caja.clientWidth), H = W < 600 ? 220 : Math.max(300, Math.min(W * .22, innerHeight * .5)), iz = 52 * k, ab = 28 * k, ar = 24 * k;
  const max = Math.max(1, ...s.map(d => d.v)), paso = Math.max(1, redondo(max)), tope = Math.ceil(max / paso) * paso;
  const y = v => ar + (H - ar - ab) * (1 - v / tope), an = (W - iz) / s.length, b = Math.max(2, Math.min(64 * k, an * .8)), iMax = s.findIndex(d => d.v === max), salto = Math.ceil(40 * k / an);
  const lineas = Array.from({ length: Math.round(tope / paso) + 1 }, (_, i) => i * paso).map(v => `<line class="rejilla" x1="${iz}" x2="${W}" y1="${y(v)}" y2="${y(v)}"/><text x="${iz - 10 * k}" y="${y(v) + 4 * k}" text-anchor="end">${num(v)}</text>`).join('');
  const barras = s.map((d, i) => {
    const x = iz + i * an + (an - b) / 2, h = y(0) - y(d.v), r = Math.min(4 * k, h, b / 2), primero = i === 0 && periodo === 'meses';
    const et = periodo === 'anos' ? (i % salto === 0 ? d.corto : '') : W < 600 ? (/\d/.test(d.corto) && (i === 0 || i > 3) ? d.corto : '') : d.corto;
    return `<g tabindex="0" role="img" aria-label="${esc(d.t)}: ${plural(d.v, 'logro', 'logros')}" data-i="${i}"><rect class="zona" x="${iz + i * an}" y="${ar}" width="${an}" height="${H - ar - ab}"/>
      ${d.v ? `<path class="columna" style="--i:${i}" d="M${x} ${y(0)}v${-(h - r)}q0 ${-r} ${r} ${-r}h${b - 2 * r}q${r} 0 ${r} ${r}v${h - r}z"/>` : ''}
      ${i === iMax && d.v ? `<text class="valor" x="${x + b / 2}" y="${y(d.v) - 7 * k}" text-anchor="middle">${num(d.v)}</text>` : ''}
      ${et ? `<text x="${primero ? iz : x + b / 2}" y="${H - 6 * k}" text-anchor="${primero ? 'start' : 'middle'}">${esc(et)}</text>` : ''}</g>`;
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

// ---------- Evolución: media, completados y logros mes a mes ----------
let medida = 'media', tramo = 'dos';
const formato = { media: v => `${num(v, 1)} %`, completados: v => num(v), logros: v => num(v) };
function puntos() {
  const e = D.est.evolucion, col = METAS[medida].columna, todos = [];
  if (!e.length) return [];
  // Los meses sin logros repiten el valor anterior.
  let i = 0, ult = e[0]; const hoy = new Date(), d = new Date(Number(e[0][0].slice(0, 4)), Number(e[0][0].slice(5)) - 1, 1);
  for (; d <= hoy; d.setMonth(d.getMonth() + 1)) { const k = clave(d).slice(0, 7); if (e[i]?.[0] === k) ult = e[i++]; todos.push({ k, t: d.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' }), ano: d.getFullYear(), mes: d.getMonth(), v: ult[col] }); }
  return tramo === 'dos' ? todos.slice(-25) : todos;
}
function evolucion(caja) {
  const p = puntos(), k = rem(), W = Math.max(280, caja.clientWidth), H = W < 600 ? 230 : Math.max(280, Math.min(W * .26, innerHeight * .46)), iz = 58 * k, de = 18 * k, ab = 28 * k, ar = 30 * k;
  if (p.length < 2) { caja.innerHTML = '<p class="tenue">Hacen falta logros de al menos dos meses.</p>'; return; }
  const meta = mio.metas.find(m => m.tipo === medida)?.valor, vs = p.map(d => d.v), lo0 = Math.min(...vs), hi0 = Math.max(...vs, meta && meta < Math.max(...vs) + (Math.max(...vs) - lo0) * .8 ? meta : 0);
  const paso = redondo(Math.max(hi0 - lo0, medida === 'media' ? 1 : 4)), lo = Math.floor(lo0 / paso) * paso, hi = Math.ceil(hi0 / paso) * paso || paso;
  const x = i => iz + i * (W - iz - de) / (p.length - 1), y = v => ar + (H - ar - ab) * (1 - (v - lo) / (hi - lo));
  const linea = p.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(d.v).toFixed(1)}`).join(''), fin = p.length - 1;
  const guias = Array.from({ length: Math.round((hi - lo) / paso) + 1 }, (_, i) => lo + i * paso).map(v => `<line class="rejilla" x1="${iz}" x2="${W}" y1="${y(v)}" y2="${y(v)}"/><text x="${iz - 10 * k}" y="${y(v) + 4 * k}" text-anchor="end">${formato[medida](v)}</text>`).join('');
  const cada = tramo === 'dos' ? null : Math.max(1, Math.ceil(12 * 52 * k / ((W - iz - de) / (p.length - 1)) / 144)), marcas = p.map((d, i) => (d.mes === 0 && (!cada || d.ano % cada === 0) || tramo === 'dos' && d.mes === 6) && x(i) < W - 60 * k && x(i) > iz + 4 ? `<text x="${x(i)}" y="${H - 6 * k}" text-anchor="middle">${d.mes === 0 ? d.ano : 'jul'}</text>` : '').join('');
  caja.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${METAS[medida].nombre}: de ${formato[medida](p[0].v)} en ${p[0].t} a ${formato[medida](p[fin].v)} ahora"><defs><linearGradient id="relleno" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="var(--acento)" stop-opacity=".34"/><stop offset="1" stop-color="var(--acento)" stop-opacity="0"/></linearGradient></defs>
    ${guias}${marcas}${meta && meta <= hi && meta >= lo ? `<line class="meta" x1="${iz}" x2="${W}" y1="${y(meta)}" y2="${y(meta)}"/><text x="${iz + 8 * k}" y="${y(meta) - 7 * k}">Tu meta: ${formato[medida](meta)}</text>` : ''}
    <path class="area" fill="url(#relleno)" d="${linea}L${x(fin)} ${y(lo)}L${x(0)} ${y(lo)}Z"/><path class="linea" pathLength="100" d="${linea}"/><circle class="punta" cx="${x(fin)}" cy="${y(p[fin].v)}" r="${5 * k}"/><text class="valor" x="${W - 2 * k}" y="${y(p[fin].v) - 13 * k}" text-anchor="end">${formato[medida](p[fin].v)}</text>
    <g class="cursor" hidden><line y1="${ar}" y2="${H - ab}"/><circle r="${5 * k}"/></g></svg>`;
  const cur = $('.cursor', caja), svg = $('svg', caja);
  caja.onpointermove = e => {
    const r = svg.getBoundingClientRect(), i = Math.max(0, Math.min(fin, Math.round(((e.clientX - r.left) * W / r.width - iz) / (W - iz - de) * fin))), d = p[i];
    cur.removeAttribute('hidden'); $('line', cur).setAttribute('x1', x(i)); $('line', cur).setAttribute('x2', x(i)); $('circle', cur).setAttribute('cx', x(i)); $('circle', cur).setAttribute('cy', y(d.v));
    mostrarGlobo(r.left + x(i) * r.width / W, r.top + y(d.v) * r.height / H, `<b>${formato[medida](d.v)}</b>${d.t}`);
  };
  caja.onpointerleave = () => { cur.setAttribute('hidden', ''); ocultarGlobo(); };
}

// ---------- Metas ----------
const actual = t => t === 'media' ? media() : t === 'completados' ? D.juegos.filter(completado).length : D.juegos.reduce((s, j) => s + j.u, 0);
// Al ritmo de los últimos 12 meses.
function llegada(m) {
  const e = D.est.evolucion, col = METAS[m.tipo].columna, hace = new Date(); hace.setFullYear(hace.getFullYear() - 1);
  const antes = e.filter(x => x[0] <= clave(hace).slice(0, 7)).pop()?.[col] ?? 0, ahora = actual(m.tipo), ritmo = (ahora - antes) / 12;
  if (ahora >= m.valor) return 'Conseguida.';
  if (ritmo <= 0) return 'En el último año no has avanzado hacia ella.';
  const meses = (m.valor - ahora) / ritmo;
  if (meses > 240) return 'A tu ritmo tardarías más de 20 años.';
  const d = new Date(); d.setMonth(d.getMonth() + Math.ceil(meses));
  return `A tu ritmo del último año, en ${d.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' })}.`;
}
const propuesta = t => { const v = actual(t); return t === 'media' ? Math.min(100, Math.floor(v / 5) * 5 + 5) : t === 'completados' ? Math.floor(v / 50) * 50 + 50 : Math.floor(v / 5000) * 5000 + 5000; };
const pintarMetas = caja => {
  const libres = Object.keys(METAS).filter(t => !mio.metas.some(m => m.tipo === t));
  caja.innerHTML = `${mio.metas.length ? `<ul class="metas">${mio.metas.map((m, i) => { const v = actual(m.tipo); return `<li class="lamina">${anillo(Math.min(100, v / m.valor * 100))}<div><h3>${METAS[m.tipo].texto(m.valor)}</h3><p>Vas por ${formato[m.tipo](Math.floor(v * 100) / 100)}. ${llegada(m)}</p></div><button type="button" class="flecha" data-borrar="${i}" aria-label="Quitar la meta">${ICONO.cerrar}</button></li>`; }).join('')}</ul>` : '<p class="tenue">Ponte una meta y verás cuándo la alcanzarías a tu ritmo.</p>'}
    ${libres.length ? `<form class="campos nueva-meta"><select name="tipo" aria-label="Qué quieres alcanzar">${opciones(libres.map(t => [t, METAS[t].nombre]))}</select><input name="valor" type="number" min="1" step="any" aria-label="Hasta cuánto" value="${propuesta(libres[0])}" required><button class="boton">Añadir meta</button></form>` : ''}`;
  const f = $('form', caja);
  if (f) { f.tipo.onchange = () => { f.valor.value = propuesta(f.tipo.value); }; f.onsubmit = e => { e.preventDefault(); const v = Number(f.valor.value); if (!(v > 0) || (f.tipo.value === 'media' && v > 100)) { f.valor.setCustomValidity('Escribe un número entre 1 y 100.'); f.reportValidity(); f.valor.oninput = () => f.valor.setCustomValidity(''); return; } mio.metas.push({ tipo: f.tipo.value, valor: v }); guardarMio(); pintarMetas(caja); }; }
  $$('[data-borrar]', caja).forEach(b => b.onclick = () => { mio.metas.splice(Number(b.dataset.borrar), 1); guardarMio(); pintarMetas(caja); });
};

const textoRacha = r => r?.n ? `${plural(r.n, 'día', 'días')}` : '0 días';
export async function vistaProgreso() {
  return main => {
    const { actividad, juegos, est } = D, ult = juegos.filter(j => completado(j) && j.l).sort((a, b) => b.l - a.l);
    ambientar(D.porId.get(actividad.recientes[0]?.g) ?? null, 'corto');
    const anos = Object.keys(est.anos).map(Number).sort((a, b) => b - a);
    if (!Object.keys(actividad.meses).length || !anos.length) { main.innerHTML = vacia('Aún no hay logros con fecha', 'Cuando consigas alguno y se sincronice, aparecerá aquí.'); return; }
    const hoy = new Date().getFullYear(), este = est.anos[hoy], ultima = est.rachas.ultima, ayer = new Date(Date.now() - 86400000), viva = ultima && ultima.hasta >= clave(ayer);
    let ano = anos[0];
    main.innerHTML = `<section class="pagina ancho"><h1>${cifra(este?.total ?? 0)} ${este?.total === 1 ? 'logro' : 'logros'} este año</h1>
      <p class="entrada">${este?.completados.length ? `Y ${plural(este.completados.length, 'juego completado', 'juegos completados')}. ` : ''}Steam guarda la fecha de cada logro, así que aquí está también lo que conseguiste antes de tener esta app.</p>
      <div class="lamina al-ver" id="cal"><div class="cabeza"><h2>Tu calendario</h2><select aria-label="Año">${opciones(anos.map(a => [a, a]), ano)}</select></div><div class="cal"></div>
        <p class="leyenda">Menos <i class="n0"></i><i class="n1"></i><i class="n2"></i><i class="n3"></i><i class="n4"></i> Más</p><p id="deldia"></p>
        <div class="dos"><div><h3>A qué hora</h3><div id="horas"></div></div><div><h3>Qué día de la semana</h3><div id="semana"></div></div></div></div></section>
      <section class="bloque ancho rachas"><div class="lamina"><p class="cifra">${textoRacha(viva ? ultima : null)}</p><p>${viva ? `seguidos con algún logro, desde el ${diaLargo(ultima.desde)}` : 'seguidos con algún logro ahora mismo'}</p></div><div class="lamina"><p class="cifra oro">${textoRacha(est.rachas.mejor)}</p><p>es tu mejor racha${est.rachas.mejor.n ? `, hasta el ${diaLargo(est.rachas.mejor.hasta)} de ${est.rachas.mejor.hasta.slice(0, 4)}` : ''}</p></div></section>
      <section class="bloque ancho"><h2>Cómo has evolucionado</h2><div class="lamina al-ver" id="evo"><div class="cabeza"><div class="fichas" role="group" aria-label="Qué ver">${Object.entries(METAS).map(([k, m]) => `<button type="button" data-m="${k}">${m.nombre}</button>`).join('')}</div><div class="fichas" role="group" aria-label="Desde cuándo"><button type="button" data-t="dos">Dos años</button><button type="button" data-t="todo">Desde el principio</button></div></div><div class="grafica"></div><p class="tenue nota">Calculado con las fechas de tus logros y con los logros que tiene hoy cada juego.</p></div></section>
      <section class="bloque ancho"><h2>Tus metas</h2><div id="metas"></div></section>
      <section class="bloque ancho"><h2>Logros por mes</h2><div class="lamina al-ver"><div class="fichas" role="group" aria-label="Periodo"><button type="button" data-p="meses">Últimos 24 meses</button><button type="button" data-p="anos">Por años</button></div>
      <div class="grafica" id="meses"></div><details><summary>Ver los datos en una tabla</summary><div id="tabla"></div></details></div></section>
      <div class="hueco-cartel">${cartelAnual(anos[0])}<p class="ancho otros-anos">Otros años: ${anos.slice(1).map(a => `<a href="#/resumen/${a}">${a}</a>`).join(' ')}</p></div>
      ${ult.length ? tira('Últimos juegos completados', ult.slice(0, 24).map(j => `<a class="elegir" href="#/juego/${j.id}">${vertical(j, 'brillo')}<small>${esc(j.n)}</small><span class="tenue">${fecha(j.l)}</span></a>`).join(''), { enlace: '<a class="enlace" href="#/biblioteca/completados">Verlos todos</a>' }) : ''}
      <section class="bloque ancho"><h2>Últimos logros</h2><ul class="logros">${actividad.recientes.slice(0, 24).map(l => logro(l, { conFecha: true })).join('')}</ul></section>`;
    const deAno = () => {
      const a = est.anos[ano];
      $('.cal', main).innerHTML = calendario(ano); irAHoy($('.cal', main));
      $('#deldia', main).innerHTML = `${ano}: ${plural(a.total, 'logro', 'logros')} en ${plural(a.diasActivos, 'día', 'días')}. Tu mejor día fue el ${diaLargo(a.mejorDia[0])}, con ${num(a.mejorDia[1])}.`;
      $('#horas', main).innerHTML = barritas(a.horas, i => i % 6 === 0 ? `${i}:00` : '', i => `De ${i}:00 a ${(i + 1) % 24}:00`, 'Logros por hora del día');
      $('#semana', main).innerHTML = barritas(a.semana, i => DIAS[i][0].toUpperCase(), i => `Los ${DIAS[i]}${/s$/.test(DIAS[i]) ? '' : 's'}`, 'Logros por día de la semana');
    };
    const pintarEvo = () => { $$('[data-m]', main).forEach(b => b.setAttribute('aria-pressed', b.dataset.m === medida)); $$('[data-t]', main).forEach(b => b.setAttribute('aria-pressed', b.dataset.t === tramo)); evolucion($('#evo .grafica', main)); };
    const pintarMeses = () => { $$('[data-p]', main).forEach(b => b.setAttribute('aria-pressed', b.dataset.p === periodo)); grafica($('#meses', main)); };
    deAno(); pintarEvo(); pintarMeses(); pintarMetas($('#metas', main));
    main.alRedimensionar = () => { pintarEvo(); pintarMeses(); };
    $('#cal select', main).onchange = e => { ano = Number(e.target.value); deAno(); };
    globoSobre($('.cal', main), 'rect', globoDia);
    for (const c of ['#horas', '#semana']) globoSobre($(c, main), '[data-g]', x => x.dataset.g);
    main.onclick = e => {
      const p = e.target.closest('[data-p]'), m = e.target.closest('[data-m]'), t = e.target.closest('[data-t]');
      if (p) { periodo = p.dataset.p; pintarMeses(); } else if (m) { medida = m.dataset.m; pintarEvo(); } else if (t) { tramo = t.dataset.t; pintarEvo(); }
    };
    vigilarTiras(main); vigilar(main);
  };
}
