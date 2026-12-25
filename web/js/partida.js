// Modo partida (solo en la app de Windows): lo que te falta del juego que tienes abierto.
import { $, $$, D, esc, pc, pendientesDe, plural, repasarNotas, traer } from './nucleo.js?v=dev';
import { ambientar, ponerLogo } from './arte.js?v=dev';
import { logro, marcador, nuevoVigia, porTandas, vacia } from './piezas.js?v=dev';
import { editorDe } from './juego.js?v=dev';

let reloj = 0;
const tiempo = s => `${Math.floor(s / 3600)}:${String(Math.floor(s % 3600 / 60)).padStart(2, '0')}`;
export const pintarPartida = () => {
  const c = $('#en-partida'), p = D.partida; if (!c) return;
  c.hidden = !p; if (p) { c.href = '#/partida'; c.innerHTML = `<i></i><span>${esc(D.porId.get(p.id)?.n ?? p.juego ?? 'Jugando')}</span>`; c.title = `Jugando a ${p.juego ?? ''}`; }
};
export async function vistaPartida() {
  clearInterval(reloj);
  const p = D.partida, j = p && D.porId.get(p.id), f = j && await traer(`logros/${j.id}.json`);
  if (f) repasarNotas(f);
  const encima = Boolean((await pc?.inicio())?.encima);
  return main => {
    document.documentElement.classList.toggle('compacta', encima);
    const boton = `<button type="button" class="boton" id="encima" aria-pressed="${encima}">${encima ? 'Ampliar' : 'Ventana pequeña, siempre encima'}</button>`;
    main.onclick = e => { if (e.target.closest('#encima')) pc.encima(!encima).then(() => dispatchEvent(new HashChangeEvent('hashchange'))); };
    if (!f) {
      ambientar(null);
      main.innerHTML = p ? vacia(esc(p.juego ?? 'Estás jugando'), 'Este juego no tiene logros o Steam aún no los ha dado. Si es nuevo, prueba dentro de unos minutos.') : vacia('No tienes ningún juego abierto', 'Abre uno desde Steam y, en un minuto como mucho, saldrán aquí los logros que te faltan. Si en Steam apareces como invisible o desconectado, no se puede saber a qué juegas.');
      $('.pagina', main).insertAdjacentHTML('beforeend', `<div class="botones">${boton}</div>`);
      return;
    }
    ambientar(j, 'corto');
    let faltan = pendientesDe(f); const nuevos = f.logros.filter(l => l.t >= p.desde - 120).sort((a, b) => b.t - a.t);
    main.innerHTML = `<article class="ficha ancho partida"><div class="elegido"><p class="sesion"><i></i>Jugando <time>${tiempo(Date.now() / 1000 - p.desde)}</time></p><div class="logo"></div><h1>${faltan.length ? `Te ${faltan.length === 1 ? 'falta' : 'faltan'} ${plural(faltan.length, 'logro', 'logros')}` : 'Completado'}</h1>${marcador(j)}<div class="botones">${boton}<a class="boton solo-grande" href="#/juego/${j.id}">Abrir la ficha</a></div></div>
      ${nuevos.length ? `<h2>En esta partida</h2><ul class="logros hechos-hoy">${nuevos.map(l => logro(l, { g: j.id })).join('')}</ul>` : ''}
      ${faltan.length ? `<h2>Lo siguiente</h2><p class="tenue solo-grande">Del más común al más raro. Marca con el lápiz los que quieras tener arriba.</p><ul class="logros" id="siguientes"></ul>` : ''}</article>`;
    ponerLogo($('.logo', main), j);
    const pintar = () => { nuevoVigia(); const ul = $('#siguientes', main); if (!ul) return; ul.innerHTML = ''; $('.mas', main)?.remove(); porTandas(ul, faltan, l => logro(l, { g: j.id, editable: true }), 40); };
    pintar();
    const alPulsar = main.onclick;
    main.onclick = e => {
      alPulsar(e);
      const n = e.target.closest('[data-notar]'); if (!n) return;
      const li = n.closest('.logro'), i = n.dataset.notar;
      if ($('.editor', li)) { faltan = pendientesDe(f); pintar(); return; }
      $$('.editor', main).forEach(x => x.remove()); li.classList.add('abierto'); li.append(editorDe(f, i, () => {})); $('.editor button', li).focus({ preventScroll: true });
    };
    reloj = setInterval(() => { const t = $('.sesion time', main); if (!t || !D.partida) return clearInterval(reloj); t.textContent = tiempo(Date.now() / 1000 - D.partida.desde); }, 15000);
  };
}
