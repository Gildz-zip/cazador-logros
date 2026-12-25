// Trozos de interfaz que se repiten en varias páginas.
import { $, $$, abandonado, avance, completado, D, enHoras, esc, ETIQUETAS, fecha, horasDe, imposible, jugado, mio, num, pc, pct, plural, quedan } from './nucleo.js?v=dev';
import { iconoJuego, urlIcono, vertical } from './arte.js?v=dev';

const trazo = (d, w = 1.7) => `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const ICONO = {
  inicio: trazo('<path d="M3 9.2L10 3l7 6.2V16a1 1 0 0 1-1 1h-3.6v-4.6H7.6V17H4a1 1 0 0 1-1-1z"/>'),
  biblioteca: trazo('<rect x="3" y="3" width="5.6" height="14" rx="1.2"/><rect x="11.4" y="3" width="5.6" height="6" rx="1.2"/><rect x="11.4" y="11.6" width="5.6" height="5.4" rx="1.2"/>'),
  plan: trazo('<path d="M4 4.500h1M4 10h1M4 15.500h1M8.5 4.500H17M8.5 10H17M8.5 15.500h5"/>', 2),
  progreso: trazo('<path d="M3 14.500l4.5-5 3.5 3L17 5.500M12.6 5.500H17v4.4"/>'),
  vitrina: trazo('<path d="M10 2.500l6.5 3.750v7.500L10 17.500l-6.5-3.750v-7.500z"/><path d="M7 10.200l2.2 2.1 3.9-4.2"/>'),
  amigos: trazo('<circle cx="7.3" cy="7" r="3"/><path d="M2 16.500c.4-3 2.5-4.6 5.3-4.600s4.9 1.6 5.3 4.600M12.8 4.300a3 3 0 0 1 0 5.400M14.6 12.300c1.9.6 3.1 2 3.4 4.2"/>'),
  fijados: trazo('<path d="M10 4v12M4 10h12"/>', 2), enplan: trazo('<path d="M4 10.500l4 4 8-9"/>', 2.2),
  descartados: trazo('<circle cx="10" cy="10" r="7"/><path d="M5.2 5.2l9.6 9.6"/>'),
  jugar: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path d="M6 3.600v12.800a.8.8 0 0 0 1.2.7l10.2-6.400a.8.8 0 0 0 0-1.400L7.2 2.900A.8.8 0 0 0 6 3.600z"/></svg>',
  girar: trazo('<path d="M16.5 10a6.5 6.5 0 1 1-1.9-4.600L16.5 7.200M16.5 3v4.200h-4.2"/>'),
  ajustes: trazo('<path d="M3 6h7M14 6h3M3 14h3M10 14h7"/><circle cx="12" cy="6" r="2"/><circle cx="8" cy="14" r="2"/>'),
  buscar: trazo('<circle cx="8.8" cy="8.8" r="5.3"/><path d="M12.8 12.800L17 17"/>', 2),
  dado: trazo('<rect x="3" y="3" width="14" height="14" rx="3.5"/><path d="M7 7h.01M13 13h.01M10 10h.01M13 7h.01M7 13h.01"/>', 2),
  nota: trazo('<path d="M4 16l.8-3.400L13.2 4.200a1.4 1.4 0 0 1 2 0l.6.6a1.4 1.4 0 0 1 0 2L7.4 15.200z"/>'),
  asa: trazo('<path d="M7.5 5h.01M7.5 10h.01M7.5 15h.01M12.5 5h.01M12.5 10h.01M12.5 15h.01"/>', 2.6),
  cerrar: trazo('<path d="M5 5l10 10M15 5L5 15"/>', 2),
  imagen: trazo('<rect x="3" y="4" width="14" height="12" rx="2"/><circle cx="7.3" cy="8" r="1.2"/><path d="M4 14l4-3.5 3 2.5 2.5-2 3 2.5"/>'),
  fiesta: trazo('<path d="M10 2.500l1.7 4.8 4.8 1.7-4.8 1.700L10 15.500l-1.7-4.800L3.5 9l4.8-1.700zM16 14v3M14.5 15.500h3"/>'),
  arriba: trazo('<path d="M5 12l5-5 5 5"/>', 2), abajo: trazo('<path d="M5 8l5 5 5-5"/>', 2),
  izq: trazo('<path d="M12 4l-6 6 6 6"/>', 2), der: trazo('<path d="M8 4l6 6-6 6"/>', 2),
};
const HEX = 'M16 3.500l10.8 6.250v12.500L16 28.5 5.2 22.250V9.750z';
// Anillo hexagonal de progreso: el emblema de la app hecho medidor.
export const anillo = (p, dentro = '') => `<span class="anillo ${p >= 100 ? 'oro' : ''}"><svg viewBox="0 0 32 32" aria-hidden="true"><path class="via" d="${HEX}"/><path class="lleno" pathLength="100" style="--p:${p}" d="${HEX}"/>${p >= 100 && !dentro ? '<path class="visto" pathLength="100" d="M11 16.300l3.6 3.5 6.6-7"/>' : ''}</svg>${dentro || p < 100 ? `<b>${dentro || `${Math.floor(p)}<small>%</small>`}</b>` : ''}</span>`;

export const botonMarca = (j, lista, conTexto) => {
  const si = mio[lista].includes(j.id), t = lista === 'fijados' ? (si ? 'En el plan' : 'Añadir al plan') : (si ? 'Recuperar' : 'Descartar'), ayuda = lista === 'fijados' && si ? 'Quitar del plan' : t;
  return `<button type="button" data-${lista}="${j.id}" aria-pressed="${si}" title="${ayuda}" ${conTexto ? 'class="boton"' : `aria-label="${ayuda}: ${esc(j.n)}"`}>${lista === 'fijados' && si ? ICONO.enplan : ICONO[lista]}${conTexto ? t : ''}</button>`;
};
export const botonJugar = (j, clase = '') => pc && !j.x ? `<button type="button" class="boton ${clase}" data-jugar="${j.id}">${ICONO.jugar}Jugar</button>` : '';
export const barra = j => `<div class="barra ${completado(j) ? 'oro' : ''}"><i style="width:${avance(j)}%"></i></div>`;
export const rareza = p => p == null ? '' : p < 1 ? 'raro rarisimo' : p < 10 ? 'raro' : '';
export const ico = (id, l, src = l.ico) => `<span class="ico ${rareza(l.p)}"><img src="${esc(urlIcono(id, src))}" alt="" loading="lazy"></span>`;
// «g» es el juego cuando la lista mezcla varios. Con «editable» se le pueden poner notas y etiquetas.
export const logro = (l, { g = l.g, conFecha, editable } = {}) => {
  const j = l.g && D.porId.get(l.g), n = editable ? mio.notas[g]?.[l.i] : null;
  return `<li class="logro ${n?.e.includes('imposible') ? 'imposible' : ''}" ${editable ? `data-logro="${esc(l.i)}"` : ''}>${ico(g, l, l.t === null && l.gris ? l.gris : l.ico)}
    <div><h3>${esc(l.n)}</h3><p>${l.d ? esc(l.d) : l.o ? 'Logro oculto: Steam no publica cómo se consigue.' : ''}${j ? `${l.d ? '<br>' : ''}<a href="#/juego/${j.id}">${esc(j.n)}</a>` : ''}</p>${n ? `${n.e.length ? `<ul class="etiquetas">${n.e.map(e => `<li class="${e}">${ETIQUETAS[e].nombre}</li>`).join('')}</ul>` : ''}${n.t ? `<p class="mia">${esc(n.t)}</p>` : ''}` : ''}</div>
    <div class="rareza ${rareza(l.p)}">${pct(l.p)}${conFecha ? `<small>${fecha(l.t)}</small>` : ''}${editable ? `<button type="button" class="notar" data-notar="${esc(l.i)}" aria-label="Notas y etiquetas de ${esc(l.n)}" title="Notas y etiquetas">${ICONO.nota}</button>` : ''}</div></li>`;
};
export const marcador = j => {
  const q = quedan(j), total = horasDe(j);
  const tiempo = completado(j) || q == null || imposible(j) ? '' : mio.horas[j.id] ? `Te quedan ${enHoras(q)} de las ${num(total)} que calculas` : q < 1 ? 'Te queda menos de una hora, más o menos' : `Te quedan unas ${enHoras(q)}`;
  return `<div class="marcador">${anillo(avance(j))}<p><strong>${num(j.u)} de ${plural(j.c, 'logro', 'logros')}</strong><span>${[j.m != null ? `Llevas ${jugado(j.m).replace(/ jugad.s$/, '')}` : '', tiempo].filter(Boolean).join('. ')}${tiempo || j.m != null ? '.' : ''}</span></p></div>`;
};
export const avisoJuego = j => imposible(j) ? 'Has marcado algún logro como imposible' : j.w ? `Lo tenías completo con ${plural(j.w.c, 'logro', 'logros')} y han añadido ${num(j.c - j.w.c)}` : j.x ? 'Ya no está en tu biblioteca' : '';
export const falta = j => `${j.c - j.u === 1 ? 'Falta' : 'Faltan'} ${num(j.c - j.u)}`;
export const elegir = (j, pie = falta(j)) => `<button type="button" class="elegir" data-id="${j.id}" aria-label="${esc(j.n)}: ${plural(j.c - j.u, 'logro pendiente', 'logros pendientes')}">${vertical(j, 'brillo')}${barra(j)}<small>${pie}</small></button>`;
export const tarjeta = j => `<li class="juego" data-id="${j.id}"><a href="#/juego/${j.id}">${vertical(j, 'brillo')}${barra(j)}<h3>${esc(j.n)}</h3><p>${completado(j) ? `<span class="cien">100 %</span>, ${plural(j.c, 'logro', 'logros')}` : j.u ? `${falta(j)} de ${num(j.c)}` : plural(j.c, 'logro', 'logros')}</p>${j.w ? '<p class="cien">100 % perdido</p>' : imposible(j) ? '<p class="cien">No se puede completar</p>' : abandonado(j) ? `<p>Sin jugar desde ${new Date((j.r ?? j.l) * 1000).getFullYear()}</p>` : ''}</a>${completado(j) ? '' : `<div class="marcas">${botonMarca(j, 'fijados')}${botonMarca(j, 'descartados')}</div>`}</li>`;

// ---------- Tiras horizontales ----------
export const tira = (titulo, cuerpo, { enlace = '', clase = '', nota = '' } = {}) => `<section class="tira"><div class="titulo ancho"><h2>${titulo}</h2>${enlace}<div class="flechas"><button type="button" class="flecha" data-mover="-1" aria-label="Anteriores">${ICONO.izq}</button><button type="button" class="flecha" data-mover="1" aria-label="Siguientes">${ICONO.der}</button></div></div>${nota ? `<p class="ancho tenue">${nota}</p>` : ''}<div class="carril ${clase}">${cuerpo}</div></section>`;
// Flechas: solo si hay algo fuera de la vista, y apagadas al llegar a cada extremo.
const medidor = new ResizeObserver(es => es.forEach(e => ajustarFlechas(e.target)));
function ajustarFlechas(c) {
  const t = c.closest('.tira'), max = c.scrollWidth - c.clientWidth;
  if (!t) return;
  t.classList.toggle('desborda', max > 4);
  $('[data-mover="-1"]', t).disabled = c.scrollLeft < 4;
  $('[data-mover="1"]', t).disabled = c.scrollLeft > max - 4;
}
export const vigilarTiras = main => $$('.carril', main).forEach(c => { medidor.observe(c); c.addEventListener('scroll', () => ajustarFlechas(c), { passive: true }); });
document.addEventListener('click', e => { const v = e.target.closest('[data-mover]'); if (v) { const c = $('.carril', v.closest('.tira')); c.scrollBy({ left: v.dataset.mover * c.clientWidth * .8 }); } });

// ---------- Listas largas: se añaden por tandas al acercarse al final ----------
let vigia = null;
export function porTandas(ul, datos, html, tanda) {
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
export const nuevoVigia = () => { vigia?.disconnect(); vigia = new IntersectionObserver(es => es.forEach(e => e.isIntersecting && e.target.seguir()), { rootMargin: '700px' }); };
export const limpiarPagina = () => { nuevoVigia(); medidor.disconnect(); ocultarGlobo(); };

// ---------- Globo y avisos ----------
const globo = $('#globo');
export function mostrarGlobo(x, y, html) {
  globo.innerHTML = html; globo.hidden = false;
  const r = globo.getBoundingClientRect();
  globo.style.left = `${Math.max(8, Math.min(innerWidth - r.width - 8, x - r.width / 2))}px`;
  globo.style.top = `${y - r.height - 12 < 8 ? y + 18 : y - r.height - 12}px`;
}
export const ocultarGlobo = () => { globo.hidden = true; };
export const globoSobre = (caja, selector, html) => {
  const ver = e => { const g = e.target.closest(selector); if (!g || !caja.contains(g)) return ocultarGlobo(); const r = g.getBoundingClientRect(), h = html(g); h ? mostrarGlobo(r.left + r.width / 2, r.top, h) : ocultarGlobo(); };
  caja.onpointermove = ver; caja.onpointerleave = ocultarGlobo; caja.onfocusin = ver; caja.onfocusout = ocultarGlobo;
};
// Aviso breve abajo. Con «accion», un botón (por ejemplo, Deshacer).
export function avisar(html, { accion, alPulsar, dura = 6000, clase = '' } = {}) {
  const c = $('#avisitos'), a = document.createElement('div');
  a.className = `avisito ${clase}`; a.innerHTML = `<div>${html}</div>${accion ? `<button type="button">${accion}</button>` : ''}`;
  const quitar = () => { a.classList.add('fuera'); setTimeout(() => a.remove(), 300); };
  if (accion) $('button', a).onclick = () => { quitar(); alPulsar(); };
  c.append(a); while (c.children.length > 4) c.firstElementChild.remove();
  setTimeout(quitar, dura);
}
export const avisoLogro = ({ id, juego, logro: l, faltan }) => avisar(`<span class="fila">${ico(id, l)}<span><b>${esc(l.n)}</b><small>${esc(juego)}${faltan ? `: ${faltan === 1 ? 'te queda 1' : `te quedan ${num(faltan)}`}` : ''}</small></span></span>`, { clase: 'dorado', dura: 9000 });

export const opciones = (o, sel) => o.map(([v, t]) => `<option value="${v}" ${String(sel) === String(v) ? 'selected' : ''}>${t}</option>`).join('');
export const vacia = (titulo, texto) => `<section class="pagina ancho"><h1>${titulo}</h1><p class="entrada">${texto}</p></section>`;
export { iconoJuego };
