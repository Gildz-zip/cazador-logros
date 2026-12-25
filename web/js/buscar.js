// Búsqueda rápida (Ctrl+K): juegos, logros y secciones.
import { $, $$, avance, D, esc, num, pct, sinTildes, traerBuscador } from './nucleo.js?v=dev';
import { iconoJuego } from './arte.js?v=dev';
import { ICONO } from './piezas.js?v=dev';

const SECCIONES = [['Inicio', '#/'], ['Biblioteca', '#/biblioteca'], ['Plan de caza', '#/plan'], ['Progreso', '#/progreso'], ['Resumen del año', '#/resumen'], ['Vitrina', '#/raros'], ['Amigos', '#/amigos'], ['Ajustes', '#/ajustes'], ['Datos y privacidad', '#/datos']];
let plano = null, de = null; // logros en una sola lista, con el texto ya preparado
async function preparar() {
  const b = await traerBuscador();
  if (de !== b) { de = b; plano = b.flatMap(([id, l]) => l.map(([n, d, p, u]) => ({ id, n, d, p, u, t: sinTildes(`${n} ${d}`), tn: sinTildes(n) }))); }
  return plano;
}
const marcar = (texto, q) => { const i = sinTildes(texto).indexOf(q); return i < 0 || sinTildes(texto).length !== texto.length ? esc(texto) : `${esc(texto.slice(0, i))}<mark>${esc(texto.slice(i, i + q.length))}</mark>${esc(texto.slice(i + q.length))}`; };
const puntos = (t, q) => t === q ? 3 : t.startsWith(q) ? 2 : new RegExp(`\\b${q.replace(/[^\p{L}\d ]/gu, '\\$&')}`, 'u').test(t) ? 1 : 0;

export function abrirBuscador() {
  if ($('dialog[open]')) return;
  const d = document.createElement('dialog');
  d.className = 'buscador'; d.setAttribute('aria-label', 'Buscar');
  d.innerHTML = `<label class="caja-b">${ICONO.buscar}<input type="search" placeholder="Busca un juego, un logro o lo que hay que hacer" aria-label="Buscar" autocomplete="off" spellcheck="false" role="combobox" aria-expanded="true" aria-controls="res"><kbd>Esc</kbd></label><button type="button" class="cancelar">Cancelar</button><div class="res" id="res" role="listbox"></div>`;
  document.body.append(d); d.showModal();
  const campo = $('input', d), res = $('.res', d); let sel = 0, turno = 0, espera;
  const fila = (h, img, t, s, dcha = '') => `<a href="${h}" role="option" tabindex="-1">${img}<span><b>${t}</b><small>${s}</small></span>${dcha ? `<em>${dcha}</em>` : ''}</a>`;
  const icono = j => `<img src="${esc(iconoJuego(j))}" alt="" loading="lazy">`;
  const elegir = i => { const a = $$('a', res); if (!a.length) return; sel = (i + a.length) % a.length; a.forEach((x, k) => x.setAttribute('aria-selected', k === sel)); a[sel].scrollIntoView({ block: 'nearest' }); };
  async function buscar() {
    const mi = ++turno, q = sinTildes(campo.value.trim());
    const juegos = q ? D.juegos.map(j => [j, sinTildes(j.n)]).filter(([, t]) => t.includes(q)).sort((a, b) => puntos(b[1], q) - puntos(a[1], q) || (b[0].r ?? 0) - (a[0].r ?? 0)).slice(0, 7).map(x => x[0]) : [...D.juegos].sort((a, b) => (b.r ?? 0) - (a.r ?? 0)).slice(0, 6);
    const secciones = SECCIONES.filter(([n]) => !q || sinTildes(n).includes(q));
    const pintar = logros => {
      res.innerHTML = `${juegos.length ? `<h2>${q ? 'Juegos' : 'Últimos jugados'}</h2>${juegos.map(j => fila(`#/juego/${j.id}`, icono(j), marcar(j.n, q || ' '), `${num(j.u)} de ${num(j.c)} logros`, `${num(avance(j), 0)} %`)).join('')}` : ''}
        ${secciones.length && (q || !juegos.length) ? `<h2>Secciones</h2>${secciones.map(([n, h]) => fila(h, '<i></i>', esc(n), '')).join('')}` : ''}
        ${logros ? logros.length ? `<h2>Logros</h2>${logros.map(l => { const j = D.porId.get(l.id); return j ? fila(`#/juego/${l.id}/${encodeURIComponent(l.n)}`, icono(j), marcar(l.n, q), `${l.d ? `${marcar(l.d, q)}. ` : ''}${esc(j.n)}`, l.u ? 'Conseguido' : pct(l.p)) : ''; }).join('')}` : '' : q.length > 1 ? '<p class="tenue">Buscando en todos los logros…</p>' : ''}`;
      if (!$('a', res) && logros) res.innerHTML = '<p class="tenue">Nada coincide con esa búsqueda.</p>';
      elegir(0);
    };
    if (q.length < 2) return pintar([]);
    if (!plano) pintar(null);
    const todos = await preparar().catch(() => []); if (mi !== turno) return;
    const palabras = q.split(/\s+/);
    pintar(todos.filter(l => palabras.every(p => l.t.includes(p))).sort((a, b) => puntos(b.tn, q) - puntos(a.tn, q) || a.u - b.u || (b.p ?? 0) - (a.p ?? 0)).slice(0, 40));
  }
  campo.oninput = () => { clearTimeout(espera); espera = setTimeout(buscar, 70); };
  d.onkeydown = e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); elegir(sel + (e.key === 'ArrowDown' ? 1 : -1)); }
    else if (e.key === 'Escape') { e.preventDefault(); d.close(); } // si no, la primera pulsación solo borra el texto
    else if (e.key === 'Enter') { e.preventDefault(); $$('a', res)[sel]?.click(); }
  };
  d.onclick = e => { if (e.target === d || e.target.closest('a, .cancelar')) d.close(); };
  d.onclose = () => d.remove();
  buscar(); preparar().catch(() => {});
}
