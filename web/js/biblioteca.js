import { $, $$, alternar, completado, D, esc, ganancia, imposible, masRaro, media, num, ORDENES, plural, quedan, sinTildes, unas, VER } from './nucleo.js?v=dev';
import { ambientar } from './arte.js?v=dev';
import { botonMarca, ICONO, nuevoVigia, opciones, porTandas, tarjeta } from './piezas.js?v=dev';
import { juegoElegido } from './inicio.js?v=dev';
import { sorprender } from './sorpresa.js?v=dev';

const DE_SERIE = { texto: '', orden: 'esfuerzo', minimo: '0', jugadas: '', quedan: '', logros: '' };
const filtros = { ver: 'curso', ...DE_SERIE };
const entre = (v, r) => { const [a, b] = r.split('-').map(Number); return v != null && v >= a && v < (b || Infinity); };
const MAS = {
  minimo: ['Rareza de lo que falta', [[0, 'Cualquier rareza'], [1, 'Nada por debajo del 1 %'], [5, 'Nada por debajo del 5 %'], [10, 'Nada por debajo del 10 %']], (j, v) => v === '0' || completado(j) || (masRaro(j) ?? 0) >= Number(v)],
  quedan: ['Horas que quedan', [['', 'Horas que quedan'], ['0-2', 'Menos de 2 h'], ['0-5', 'Menos de 5 h'], ['0-15', 'Menos de 15 h'], ['15-50', 'De 15 a 50 h'], ['50-', 'Más de 50 h']], (j, v) => !v || entre(quedan(j), v)],
  jugadas: ['Horas jugadas', [['', 'Horas jugadas'], ['0-2', 'Menos de 2 h'], ['2-10', 'De 2 a 10 h'], ['10-50', 'De 10 a 50 h'], ['50-', 'Más de 50 h']], (j, v) => !v || entre((j.m ?? 0) / 60, v)],
  logros: ['Número de logros', [['', 'Número de logros'], ['1-21', 'Hasta 20'], ['21-51', 'De 21 a 50'], ['51-101', 'De 51 a 100'], ['101-', 'Más de 100']], (j, v) => !v || entre(j.c, v)],
};
const VACIAS = {
  plan: 'Aún no has añadido ningún juego al plan. Pulsa el botón + de una carátula y aparecerá aquí, en Inicio y en Plan.',
  descartados: 'No has descartado ningún juego. Descarta los que no quieras completar y dejarán de aparecer en las demás listas.',
  perdidos: 'Ningún juego completado ha recibido logros nuevos desde que la app lo vigila.',
  abandonados: 'No tienes juegos empezados que lleven más de un año sin abrirse.',
};

export async function vistaBiblioteca(ver, orden) {
  if (VER[ver]) filtros.ver = ver;
  if (ORDENES[orden]) filtros.orden = orden;
  return main => {
    ambientar(juegoElegido(), 'solo');
    main.innerHTML = `<section class="pagina ancho"><h1>Biblioteca</h1>
      <form class="filtros" role="search"><div class="fichas" role="group" aria-label="Ver"></div>
        <div class="campos"><input type="search" name="texto" aria-label="Buscar un juego" placeholder="Buscar un juego" autocomplete="off">
        <select name="orden" aria-label="Ordenar por">${opciones(Object.entries(ORDENES).map(([k, [t]]) => [k, t]), filtros.orden)}</select>
        <button type="button" class="boton" id="mas-filtros" aria-expanded="false">Más filtros</button>
        ${Object.entries(MAS).map(([k, [t, o]]) => `<select name="${k}" aria-label="${t}">${opciones(o, filtros[k])}</select>`).join('')}
        <button type="button" class="boton" id="limpiar" hidden>Quitar filtros</button></div></form>
      <div id="resultado"></div></section>`;
    const form = $('form', main), caja = $('#resultado', main); let lista = [];
    form.texto.value = filtros.texto; form.classList.toggle('abierto', Object.keys(MAS).some(k => filtros[k] !== DE_SERIE[k]));
    const pintarFichas = () => { $('.fichas', main).innerHTML = Object.entries(VER).map(([k, [t, f]]) => [k, t, D.juegos.filter(f).length]).filter(([k, , n]) => n || ['curso', 'plan', 'completados', 'todos'].includes(k) || k === filtros.ver).map(([k, t, n]) => `<button type="button" data-ver="${k}" aria-pressed="${filtros.ver === k}">${t} <span>${num(n)}</span></button>`).join(''); };
    const pintar = () => {
      nuevoVigia();
      const t = sinTildes(filtros.texto.trim()), filtrada = Boolean(t) || Object.keys(MAS).some(k => filtros[k] !== DE_SERIE[k]);
      lista = D.juegos.filter(VER[filtros.ver][1]).filter(j => (!t || sinTildes(j.n).includes(t)) && Object.entries(MAS).every(([k, [, , f]]) => f(j, filtros[k]))).sort(ORDENES[filtros.orden][1]);
      $('#limpiar', main).hidden = !filtrada;
      const abiertos = lista.filter(j => !completado(j) && !imposible(j) && !j.x), suma = abiertos.reduce((s, j) => s + (quedan(j) ?? 0), 0), sube = abiertos.reduce((s, j) => s + (j.u ? ganancia(j) : 0), 0);
      caja.innerHTML = lista.length ? `<div class="cuenta"><p aria-live="polite">${plural(lista.length, 'juego', 'juegos')}${abiertos.length > 1 && abiertos.length <= 60 ? `. Completarlos te llevaría ${unas(suma)}${sube > .005 ? ` y tu media pasaría del ${num(media(), 1)} al ${num(Math.min(100, media() + sube), 1)} %` : ''}` : ''}.</p>${abiertos.length > 1 ? `<button type="button" class="boton" data-sorpresa>${ICONO.dado}Elegir uno al azar</button>` : ''}</div><ul class="rejilla-juegos"></ul>`
        : `<p class="vacio">${!filtrada && VACIAS[filtros.ver] || 'Ningún juego coincide. Prueba con otro nombre o quita algún filtro.'}</p>`;
      if (lista.length) porTandas($('ul', caja), lista, tarjeta, 60);
    };
    pintarFichas(); pintar();
    form.onsubmit = e => e.preventDefault();
    form.oninput = () => { Object.assign(filtros, Object.fromEntries(new FormData(form))); pintar(); };
    main.onclick = e => {
      const v = e.target.closest('[data-ver]');
      if (v) { filtros.ver = v.dataset.ver; history.replaceState(history.state, '', `#/biblioteca/${filtros.ver}`); pintarFichas(); pintar(); $(`[data-ver=${filtros.ver}]`, main).focus(); return; }
      const mf = e.target.closest('#mas-filtros');
      if (mf) { mf.setAttribute('aria-expanded', form.classList.toggle('abierto')); return; }
      if (e.target.closest('#limpiar')) { Object.assign(filtros, DE_SERIE, { orden: filtros.orden }); form.texto.value = ''; for (const k of Object.keys(MAS)) form[k].value = filtros[k]; pintar(); form.texto.focus(); return; }
      if (e.target.closest('[data-sorpresa]')) return sorprender(lista);
      const b = e.target.closest('[data-fijados],[data-descartados]');
      if (!b) return;
      const cual = b.dataset.fijados ? 'fijados' : 'descartados', id = Number(b.dataset[cual]), j = D.porId.get(id), li = b.closest('.juego');
      alternar(cual, id); pintarFichas();
      if (VER[filtros.ver][1](j)) { $('.marcas', li).innerHTML = botonMarca(j, 'fijados') + botonMarca(j, 'descartados'); $(`[data-${cual}]`, li).focus(); }
      else { const otro = li.nextElementSibling ?? li.previousElementSibling; li.remove(); otro ? $('a', otro).focus({ preventScroll: true }) : pintar(); }
    };
  };
}
