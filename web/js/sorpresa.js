// «Sorpréndeme»: una tira de carátulas que gira y se para en un juego.
import { $, $$, D, esc, esfuerzo, imposible, num, plural, puedeSeguir, quedan, quieto, unas } from './nucleo.js?v=dev';
import { ponerTono, tonoDe, vertical } from './arte.js?v=dev';
import { botonJugar, falta, ICONO } from './piezas.js?v=dev';

const TIPOS = {
  curso: ['De los empezados', j => j.u > 0],
  tarde: ['Para una tarde', j => (quedan(j) ?? 99) <= 5],
  finde: ['Para un fin de semana', j => { const q = quedan(j) ?? 99; return q > 5 && q <= 16; }],
  nuevo: ['Sin empezar', j => j.u === 0],
};
let tipo = 'curso';
const alAzar = l => l[Math.floor(Math.random() * l.length)];
// Los que menos cuestan salen más, pero cualquiera puede tocar.
function sortear(lista) {
  const pesos = lista.map(j => 1 / Math.sqrt(esfuerzo(j) + 4)); let r = Math.random() * pesos.reduce((a, b) => a + b, 0);
  return lista.find((_, i) => (r -= pesos[i]) <= 0) ?? lista.at(-1);
}
export function sorprender(entre) {
  const d = document.createElement('dialog'), aptos = (entre ?? D.juegos).filter(j => puedeSeguir(j) && !imposible(j));
  d.className = 'sorpresa'; d.setAttribute('aria-label', 'Sorpréndeme');
  d.innerHTML = `<button type="button" class="cerrar" aria-label="Cerrar">${ICONO.cerrar}</button>
    ${entre ? `<p class="tenue">Entre los ${num(aptos.length)} juegos de tu búsqueda</p>` : `<div class="fichas" role="group" aria-label="Qué te apetece">${Object.entries(TIPOS).map(([k, [t]]) => `<button type="button" data-tipo="${k}">${t}</button>`).join('')}</div>`}
    <div class="ruleta"><div class="cinta-r"></div></div><div class="premio" aria-live="polite"></div>`;
  document.body.append(d); d.showModal();
  let turno = 0, ultimo = null;
  async function girar() {
    const mi = ++turno, lista = entre ? aptos : aptos.filter(TIPOS[tipo][1]), cinta = $('.cinta-r', d), premio = $('.premio', d);
    $$('[data-tipo]', d).forEach(b => b.setAttribute('aria-pressed', b.dataset.tipo === tipo));
    if (!lista.length) { cinta.replaceChildren(); premio.innerHTML = '<p>No hay ningún juego así. Prueba con otro grupo.</p>'; return; }
    let j = sortear(lista); if (lista.length > 1) while (j === ultimo) j = sortear(lista);
    ultimo = j;
    const N = 32, serie = Array.from({ length: N + 5 }, (_, i) => i === N ? j : alAzar(lista));
    premio.innerHTML = '';
    cinta.innerHTML = serie.map((x, i) => vertical(x, i === N ? 'tocado' : '').replace('loading="lazy"', '')).join('');
    const paso = cinta.children[1].offsetLeft - cinta.children[0].offsetLeft, mitad = cinta.parentElement.clientWidth / 2, ancho = cinta.children[0].offsetWidth;
    const fin = -(N * paso + ancho / 2 - mitad);
    if (!quieto()) {
      const a = cinta.animate([{ transform: `translateX(${mitad - ancho / 2}px)` }, { transform: `translateX(${fin}px)` }], { duration: 3600, easing: 'cubic-bezier(.12,.72,.12,1)', fill: 'forwards' });
      await a.finished.catch(() => {});
      if (mi !== turno || !d.open) return;
      a.cancel();
    }
    cinta.style.transform = `translateX(${fin}px)`; cinta.classList.add('parada');
    tonoDe(j).then(t => { if (mi === turno && d.open) ponerTono(t); });
    const q = quedan(j);
    premio.innerHTML = `<h2>${esc(j.n)}</h2><p>${j.u ? `${falta(j)} de ${plural(j.c, 'logro', 'logros')}` : plural(j.c, 'logro', 'logros')}${q != null ? `, ${unas(q)}` : ''}</p>
      <div class="botones"><a class="boton fuerte" href="#/juego/${j.id}">Ver los logros</a>${botonJugar(j)}<button type="button" class="boton" data-otra>${ICONO.dado}Otra vez</button></div>`;
    $('a', premio).focus({ preventScroll: true });
  }
  const lanzar = () => { const c = $('.cinta-r', d); c.classList.remove('parada'); c.style.transform = ''; girar(); };
  d.onclick = e => {
    const b = e.target.closest('[data-tipo]');
    if (b) { tipo = b.dataset.tipo; lanzar(); }
    else if (e.target.closest('[data-otra]')) lanzar();
    else if (e.target.closest('.cerrar, a')) d.close();
  };
  d.onclose = () => { turno++; d.remove(); };
  lanzar();
}
