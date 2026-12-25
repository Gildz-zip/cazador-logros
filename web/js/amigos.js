// Comparación con amigos. Cada uno exporta su tarjeta desde su propia app y la pasa si quiere.
import { $, completado, D, esc, fecha, guardarLocal, leerLocal, num, pc, pendientesDe, traer } from './nucleo.js?v=dev';
import { ambientar, vertical } from './arte.js?v=dev';
import { avisar, logro, nuevoVigia, porTandas, vacia } from './piezas.js?v=dev';
import { juegoElegido } from './inicio.js?v=dev';
import { descargar, ENLACE_APP } from './compartir.js?v=dev';
import { AQUI } from './movil.js?v=dev';

const CLAVE = 'cazador-amigos';
export const amigos = () => leerLocal(CLAVE, []);
export const guardarAmigos = l => guardarLocal(CLAVE, l);
const MAX = 3e6;
// Una tarjeta viene de otra persona: se comprueba la forma y se copia solo lo que hace falta.
export function leerTarjeta(texto) {
  if (texto.length > MAX) throw new Error('Ese archivo es demasiado grande para ser una tarjeta.');
  let t; try { t = JSON.parse(texto); } catch { throw new Error('Ese archivo no es una tarjeta de Cazador de logros.'); }
  if (t?.tipo !== 'cazador-de-logros/tarjeta' || !Array.isArray(t.juegos)) throw new Error('Ese archivo no es una tarjeta de Cazador de logros.');
  const n = v => Number.isFinite(v) && v >= 0 ? v : 0;
  return { nombre: String(t.nombre ?? 'Amigo').slice(0, 60), fecha: n(t.fecha), juegos: t.juegos.slice(0, 20000).filter(j => Array.isArray(j) && Number.isSafeInteger(j[0]) && n(j[3]) > 0).map(j => [j[0], String(j[1]).slice(0, 200), Math.min(n(j[2]), n(j[3])), n(j[3]), j[4] == null ? null : n(j[4]), /^[A-Za-z0-9+/=]*$/.test(j[5]) ? j[5] : '']) };
}
const datosDe = t => ({ juegos: t.juegos.length, logros: t.juegos.reduce((s, j) => s + j[2], 0), completos: t.juegos.filter(j => j[2] === j[3]).length, media: t.juegos.reduce((s, j) => s + j[2] / j[3] * 100, 0) / (t.juegos.length || 1) });
const tiene = (b64, i) => { const c = atob(b64).charCodeAt(i >> 3); return Boolean(c & (1 << (i & 7))); };

const FILTROS = {
  todos: ['En común', () => true],
  gano: ['Vas por delante', (j, a) => j.u / j.c > a[2] / a[3]],
  pierdo: ['Te gana', (j, a) => j.u / j.c < a[2] / a[3]],
  ninguno: ['Sin completar por ninguno', (j, a) => !completado(j) && a[2] < a[3]],
};
export async function vistaAmigos(arg, juego) {
  const lista = amigos(), t = lista[Number(arg)];
  if (t && juego) return vistaDuelo(t, Number(arg), Number(juego));
  return main => {
    ambientar(juegoElegido(), 'solo');
    main.innerHTML = `<section class="pagina ancho"><h1>${t ? `Tú y ${esc(t.nombre)}` : 'Amigos'}</h1>${t ? '' : `<p class="entrada">Compara tus logros con los de quien quiera. Cada persona saca su tarjeta desde su propia app, con su propia cuenta, y te la manda. Nadie consulta la cuenta de nadie.</p>`}
      ${lista.length ? `<div class="fichas amigos">${lista.map((a, i) => `<a href="#/amigos/${i}" ${i === Number(arg) && t ? 'aria-current="true"' : ''}>${esc(a.nombre)}</a>`).join('')}</div>` : ''}
      <div id="duelo"></div>
      <div class="botones pie-amigos"><button type="button" class="boton ${lista.length ? '' : 'fuerte'}" id="anadir">Añadir la tarjeta de un amigo</button><button type="button" class="boton" id="mia">Guardar mi tarjeta</button>${pc ? '<button type="button" class="boton" id="invitar">Copiar el enlace para que se instale la app</button>' : ''}${t ? '<button type="button" class="boton" id="quitar">Quitar esta tarjeta</button>' : ''}<input type="file" accept=".json,application/json" hidden></div>
      <p class="tenue nota">La tarjeta lleva tu nombre, tus juegos con logros, las horas y qué logros tienes. No lleva tu clave ni el número de tu cuenta. Las que añades se quedan ${AQUI}.</p></section>`;
    const f = $('input[type=file]', main);
    $('#anadir', main).onclick = () => f.click();
    f.onchange = async () => {
      if (!f.files[0]) return;
      try {
        const nueva = leerTarjeta(await f.files[0].text()), l = amigos(), i = l.findIndex(a => a.nombre === nueva.nombre);
        if (i >= 0) l[i] = nueva; else l.push(nueva);
        if (!guardarAmigos(l)) throw new Error('No queda sitio para guardar otra tarjeta. Quita alguna antes.');
        avisar(i >= 0 ? `Tarjeta de ${esc(nueva.nombre)} actualizada.` : `Ya puedes compararte con ${esc(nueva.nombre)}.`);
        const destino = `#/amigos/${i >= 0 ? i : l.length - 1}`; if (location.hash === destino) dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = destino;
      } catch (e) { avisar(esc(e.message)); }
      f.value = '';
    };
    $('#mia', main).onclick = async () => { const m = await traer('tarjeta.json').catch(() => null); if (!m) return avisar('Tu tarjeta se crea en la próxima sincronización.'); descargar(`Tarjeta de ${m.nombre}.json`.replace(/[^\p{L}\d ._-]/gu, ''), JSON.stringify(m), 'application/json'); };
    const inv = $('#invitar', main); if (inv) inv.onclick = async () => { await navigator.clipboard.writeText(ENLACE_APP).catch(() => {}); avisar('Enlace copiado.'); };
    const q = $('#quitar', main); if (q) q.onclick = () => { const l = amigos(), [fuera] = l.splice(Number(arg), 1); guardarAmigos(l); location.hash = '#/amigos'; avisar(`Tarjeta de ${esc(fuera.nombre)} quitada.`, { accion: 'Deshacer', alPulsar: () => { guardarAmigos([...amigos(), fuera]); dispatchEvent(new HashChangeEvent('hashchange')); } }); };
    if (!t) return;
    const yo = datosDe({ juegos: D.juegos.filter(j => j.u).map(j => [j.id, j.n, j.u, j.c]) }), el = datosDe(t), suyos = new Map(t.juegos.map(j => [j[0], j]));
    const comunes = D.juegos.filter(j => j.u && suyos.has(j.id)).sort((a, b) => Math.abs(b.u / b.c - suyos.get(b.id)[2] / suyos.get(b.id)[3]) - Math.abs(a.u / a.c - suyos.get(a.id)[2] / suyos.get(a.id)[3]));
    const fila = (n, a, b, d = 0, u = '') => `<tr><td class="${a > b ? 'gana' : ''}">${num(a, d)}${u}</td><th scope="row">${n}</th><td class="${b > a ? 'gana' : ''}">${num(b, d)}${u}</td></tr>`;
    $('#duelo', main).innerHTML = `<table class="marcador-duelo"><thead><tr><th>Tú</th><td></td><th>${esc(t.nombre)}</th></tr></thead><tbody>${fila('juegos completados', yo.completos, el.completos)}${fila('logros', yo.logros, el.logros)}${fila('media', yo.media, el.media, 2, ' %')}${fila('juegos empezados', yo.juegos, el.juegos)}</tbody></table>
      <p class="tenue">Su tarjeta es del ${fecha(t.fecha)}.</p>
      <div class="fichas" id="f"></div><ul class="duelos"></ul>`;
    let ver = 'todos';
    const pintar = () => {
      nuevoVigia();
      $('#f', main).innerHTML = Object.entries(FILTROS).map(([k, [n, f2]]) => `<button type="button" data-f="${k}" aria-pressed="${k === ver}">${n} <span>${num(comunes.filter(j => f2(j, suyos.get(j.id))).length)}</span></button>`).join('');
      const ul = $('.duelos', main), l = comunes.filter(j => FILTROS[ver][1](j, suyos.get(j.id))); ul.innerHTML = ''; $('.mas', main)?.remove();
      porTandas(ul, l, j => { const a = suyos.get(j.id), p = j.u / j.c * 100, q = a[2] / a[3] * 100; return `<li><a href="#/amigos/${arg}/${j.id}">${vertical(j)}<div><h3>${esc(j.n)}</h3><div class="pulso"><i style="width:${p / 2}%" class="${p >= 100 ? 'oro' : ''}"></i><i style="width:${q / 2}%" class="${q >= 100 ? 'oro' : ''}"></i></div><p><span>${num(j.u)} de ${num(j.c)}</span><span>${num(a[2])} de ${num(a[3])}</span></p></div></a></li>`; }, 60);
      if (!l.length) ul.innerHTML = '<li class="vacio">Ningún juego en este grupo.</li>';
    };
    pintar();
    main.onclick = e => { const b = e.target.closest('[data-f]'); if (b) { ver = b.dataset.f; pintar(); } };
  };
}
// Un juego en común, logro a logro.
async function vistaDuelo(t, n, id) {
  const j = D.porId.get(id), a = t.juegos.find(x => x[0] === id), f = j && a && await traer(`logros/${id}.json`);
  if (!f) return main => { ambientar(null); main.innerHTML = vacia('No tenéis ese juego en común', `<a href="#/amigos/${n}">Volver a la comparación</a>`); };
  return main => {
    ambientar(j, 'corto');
    const orden = f.logros.map(l => l.i).sort((x, y) => x < y ? -1 : 1), casa = a[3] === f.logros.length && a[5], suyo = l => casa && tiene(a[5], orden.indexOf(l.i));
    const mios = pendientesDe(f), grupos = [[`Los tiene ${esc(t.nombre)} y a ti te faltan`, mios.filter(suyo)], [`Los tienes tú y no ${esc(t.nombre)}`, f.logros.filter(l => l.t !== null && !suyo(l)).sort((x, y) => (x.p ?? 0) - (y.p ?? 0))], ['No los tiene ninguno de los dos', mios.filter(l => !suyo(l))]];
    main.innerHTML = `<section class="pagina ancho duelo-juego"><a class="enlace" href="#/amigos/${n}">Tú y ${esc(t.nombre)}</a><h1>${esc(j.n)}</h1><p class="entrada">Tú tienes ${num(j.u)} de ${num(j.c)} y ${esc(t.nombre)}, ${num(a[2])} de ${num(a[3])}. <a href="#/juego/${id}">Abrir la ficha</a></p>
      ${casa ? grupos.filter(g => g[1].length).map(([tit, l]) => `<h2>${tit} <span class="tenue">${num(l.length)}</span></h2><ul class="logros">${l.slice(0, 150).map(x => logro(x, { g: id })).join('')}</ul>`).join('') || `<p class="vacio">Los dos lo tenéis completo.</p>` : '<p class="vacio">El juego ha cambiado de logros desde que sacó su tarjeta. Pídele una nueva para compararlo logro a logro.</p>'}</section>`;
  };
}
