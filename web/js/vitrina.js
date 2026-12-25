import { D, esc, num, pct } from './nucleo.js?v=dev';
import { ambientar, arte } from './arte.js?v=dev';
import { ico, logro, porTandas, vacia } from './piezas.js?v=dev';
import { rarosPorJuego } from './inicio.js?v=dev';

export async function vistaVitrina() {
  return main => {
    const r = D.actividad.raros, podio = rarosPorJuego().slice(0, 3);
    if (!r.length) { ambientar(null); main.innerHTML = vacia('La vitrina está vacía', 'Aquí saldrán los logros que consigas y tenga menos gente.'); return; }
    ambientar(D.porId.get(r[0].g), 'solo');
    main.innerHTML = `<section class="pagina ancho"><h1>Tu vitrina</h1><p class="entrada">Los ${num(r.length)} logros que has conseguido y que menos jugadores de Steam tienen. El porcentaje es sobre todos los que poseen el juego.</p>
      <div class="podio">${podio.map(l => `<a href="#/juego/${l.g}" class="inclina"><img src="${arte(l.g, 'library_hero.jpg')}" alt="" data-paso="logotipo">${ico(l.g, l)}<h2>${esc(l.n)}</h2><p>${esc(D.porId.get(l.g)?.n ?? '')}</p><p class="cifra">${pct(l.p)}</p></a>`).join('')}</div>
      <ul class="logros"></ul></section>`;
    porTandas(main.querySelector('.logros'), r.filter(l => !podio.some(p => p.g === l.g && p.i === l.i)), l => logro(l, { conFecha: true }), 48);
  };
}
