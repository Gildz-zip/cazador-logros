import { $, $$, alternar, completado, D, descartado, esc, fijado, ganancia, imposible, jugado, lotiene, media, mio, num, ORDENES, pendientesDe, plural, pct, puntos, quedan, quieto, rem, traer, unas, VER } from './nucleo.js?v=dev';
import { ambientar, apaisada, arte, ponerLogo, vertical } from './arte.js?v=dev';
import { avisoJuego, botonJugar, botonMarca, elegir, falta, ICONO, ico, marcador, tira, vacia, vigilarTiras } from './piezas.js?v=dev';
import { cifra, vigilar } from './efectos.js?v=dev';
import { sorprender } from './sorpresa.js?v=dev';
import { invitar } from './movil.js?v=dev';

let elegidoId = null, repartida = false;
export const juegoElegido = () => D.porId.get(elegidoId) ?? D.juegos.filter(VER.curso[1]).sort(ORDENES.reciente[1])[0] ?? D.juegos[0] ?? null;

// El más raro de cada juego, para que uno solo no acapare la portada.
export const rarosPorJuego = () => D.actividad.porJuego ?? [];
// En diciembre se enseña el resumen del año; en enero, el del que acaba de terminar.
export const anoDelResumen = () => { const h = new Date(), a = h.getMonth() === 0 ? h.getFullYear() - 1 : h.getFullYear(); return D.est.anos[a]?.total ? a : Object.keys(D.est.anos).pop(); };
export const cartelAnual = a => {
  const e = D.est.anos[a];
  return `<section class="ancho"><a class="anual" href="#/resumen/${a}"><span class="tajos" aria-hidden="true">${e.juegos.slice(0, 6).map(([id]) => `<i><img src="${arte(id, 'library_hero.jpg')}" alt="" loading="lazy"></i>`).join('')}</span>
    <span class="dicho"><b>${a}</b><span>${plural(e.total, 'logro', 'logros')}${e.completados.length ? ` y ${plural(e.completados.length, 'juego completado', 'juegos completados')}` : ''}</span><span class="boton fuerte">Ver el resumen del año</span></span></a></section>`;
};

async function pintarElegido(j, animar) {
  const cambia = elegidoId !== j.id;
  elegidoId = j.id;
  const caja = $('.elegido'), faltan = j.c - j.u, viva = D.partida?.id === j.id;
  ambientar(j);
  $('.logo', caja) || (caja.innerHTML = '<div class="logo"></div><h1></h1><div class="hueco"></div><ul class="medallas"></ul><div class="botones"></div>');
  ponerLogo($('.logo', caja), j);
  $('h1', caja).innerHTML = completado(j) ? 'Completado' : `Te ${faltan === 1 ? 'falta' : 'faltan'} ${plural(faltan, 'logro', 'logros')}<span class="oculto"> para completar ${esc(j.n)}</span>`;
  $('.hueco', caja).innerHTML = `${marcador(j)}${avisoJuego(j) ? `<p class="ojo">${avisoJuego(j)}.</p>` : ''}`;
  $('.botones', caja).innerHTML = `${viva ? '<a class="boton fuerte" href="#/partida">Modo partida</a>' : ''}<a class="boton ${viva ? '' : 'fuerte'}" href="#/juego/${j.id}">Ver ${faltan === 1 ? 'el juego' : 'los logros'}</a>${viva ? '' : botonJugar(j)}${completado(j) ? '' : botonMarca(j, 'fijados', true)}<button type="button" class="boton" data-sorpresa>${ICONO.dado}Sorpréndeme</button>`;
  $$('.elegir').forEach(b => b.setAttribute('aria-pressed', Number(b.dataset.id) === j.id));
  if (animar && cambia && !quieto()) $$('.logo, h1, .hueco, .botones', caja).forEach((x, i) => x.animate([{ opacity: 0, transform: 'translateX(1.6rem)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: i * 45, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' }));
  const f = await traer(`logros/${j.id}.json`).catch(() => null);
  if (elegidoId !== j.id || !caja.isConnected) return;
  const p = f ? pendientesDe(f) : [];
  $('.medallas', caja).innerHTML = p.slice(0, 3).map(l => `<li>${ico(j.id, l)}<div><h3>${esc(l.n)}</h3><p>Lo tiene ${lotiene(l.p)}</p></div></li>`).join('') + (p.length > 3 ? `<li class="tenue">y ${num(p.length - 3)} más</li>` : '');
  if (animar && !quieto()) $$('.medallas li', caja).forEach((x, i) => x.animate([{ opacity: 0, transform: 'translateY(.8rem)' }, { opacity: 1, transform: 'none' }], { duration: 380, delay: 60 + i * 60, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' }));
}

export async function vistaInicio() {
  return main => {
    const { juegos, actividad } = D;
    const curso = juegos.filter(j => VER.curso[1](j) && !imposible(j)).sort(ORDENES.esfuerzo[1]);
    const plan = mio.fijados.map(id => D.porId.get(id)).filter(j => j && !completado(j));
    const abierto = D.porId.get(D.partida?.id);
    const lista = [...new Set([...(abierto ? [abierto] : []), ...plan, ...curso])].slice(0, 24);
    const hechos = juegos.filter(completado).sort((a, b) => (b.l ?? 0) - (a.l ?? 0));
    const seguir = curso.filter(j => j.r).sort(ORDENES.reciente[1]).slice(0, 12);
    const suben = [...curso].sort(ORDENES.media[1]).slice(0, 20), perdidos = juegos.filter(j => j.w && !descartado(j));
    const mes = new Date().getMonth(), ano = anoDelResumen();
    // Losas suficientes para llenar el mural en cualquier pantalla.
    const r = rem() * 16, movil = innerWidth <= 820, cuantos = movil ? 40 : Math.ceil(innerWidth * .8 / (7.75 * r) + 1) * Math.ceil(33.75 * 1.7 / 11.25 + 1);
    main.innerHTML = `${lista.length ? '<section class="elegido ancho" aria-label="Juego elegido" aria-live="polite"></section>' : vacia('No te queda nada pendiente', 'Todos tus juegos empezados están completados o descartados.')}
      ${lista.length ? tira(plan.length ? 'Tu plan y los más fáciles' : 'Los más fáciles de terminar', lista.map(j => elegir(j, plan.includes(j) ? `${falta(j)}, en el plan` : falta(j))).join(''), { enlace: plan.length ? '<a class="enlace" href="#/plan">Ver el plan</a>' : '<a class="enlace" href="#/biblioteca">Ver la biblioteca</a>', clase: repartida ? '' : 'repartir' }) : ''}
      ${perdidos.length ? `<div class="ancho"><a class="cinta" href="#/biblioteca/perdidos"><b>Has perdido el 100 % en ${plural(perdidos.length, 'juego', 'juegos')}.</b> <span>${perdidos.slice(0, 3).map(j => esc(j.n)).join(', ')}${perdidos.length > 3 ? ' y más' : ''}: han añadido logros nuevos.</span></a></div>` : ''}
      ${seguir.length ? tira('Sigue por donde lo dejaste', seguir.map(j => `<a class="apaisada" href="#/juego/${j.id}">${apaisada(j)}<h3>${esc(j.n)}</h3><p>${falta(j)}${quedan(j) != null ? `, ${unas(quedan(j))}` : ''}${j.m != null ? `. ${jugado(j.m)}` : ''}</p></a>`).join('')) : ''}
      ${(mes === 11 || mes === 0) && ano ? cartelAnual(ano) : ''}
      ${suben.length > 3 ? tira('Lo que más sube tu media', suben.map(j => `<a class="elegir" href="#/juego/${j.id}">${vertical(j, 'brillo')}<small class="sube">${puntos(ganancia(j))}</small><span class="tenue">${falta(j)}</span></a>`).join(''), { enlace: '<a class="enlace" href="#/biblioteca/curso/media">Verlos todos</a>', nota: `Puntos que ganarías al completar cada uno, ordenados por lo que suben a cambio del esfuerzo. Ahora tienes un ${num(media(), 2)} %.` }) : ''}
      ${actividad.raros.length ? tira('Tus logros más raros', rarosPorJuego().slice(0, 30).map(l => `<a href="#/juego/${l.g}" title="${esc(D.porId.get(l.g)?.n)}">${ico(l.g, l)}<h3>${esc(l.n)}</h3><p>${pct(l.p)}</p></a>`).join(''), { enlace: '<a class="enlace" href="#/raros">Ver la vitrina</a>', clase: 'estante' }) : ''}
      ${hechos.length ? `<section class="mural"><div class="losas" aria-hidden="true">${Array.from({ length: cuantos }, (_, i) => vertical(hechos[i % hechos.length])).join('')}</div>
        <div class="dicho ancho"><p class="cifra">${cifra(hechos.length)}</p><h2>${hechos.length === 1 ? 'juego completado' : 'juegos completados'}</h2><p>Llevas ${plural(juegos.reduce((s, j) => s + j.u, 0), 'logro', 'logros')} y una media del ${num(media(), 2)} % en los ${num(D.empezados)} juegos que has empezado.</p><a class="boton" href="#/biblioteca/completados">Ver los completados</a></div></section>` : ''}`;
    repartida = true;
    if (lista.length) {
      // Se abre con el que estás jugando ahora; si no, con el primero del plan o el último jugado de los que te quedan cerca.
      pintarElegido(abierto ?? lista.find(j => j.id === elegidoId) ?? plan[0] ?? [...lista].sort(ORDENES.reciente[1])[0]);
      const b = $('.elegir[aria-pressed=true]', main), c = b?.parentElement;
      if (b && b.offsetLeft > c.clientWidth - 200) c.scrollTo({ left: b.offsetLeft - 200, behavior: 'instant' });
    } else ambientar(null);
    invitar(main); vigilarTiras(main); vigilar(main);
    $$('.carril', main).forEach(c => c.onkeydown = e => {
      const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key], hijo = d && document.activeElement.closest('.carril > *');
      const s = hijo && (d > 0 ? hijo.nextElementSibling : hijo.previousElementSibling);
      if (s) { e.preventDefault(); s.focus({ preventScroll: true }); s.scrollIntoView({ block: 'nearest', inline: 'nearest' }); if (s.matches('button.elegir')) pintarElegido(D.porId.get(Number(s.dataset.id)), true); }
    });
    main.onclick = e => {
      if (e.target.closest('[data-sorpresa]')) return sorprender();
      const b = e.target.closest('button.elegir');
      if (b) { pintarElegido(D.porId.get(Number(b.dataset.id)), true); if (innerWidth <= 820 || scrollY > 200) scrollTo({ top: 0, behavior: 'smooth' }); return; }
      const m = e.target.closest('[data-fijados]');
      if (m) { const j = D.porId.get(Number(m.dataset.fijados)); alternar('fijados', j.id); m.outerHTML = botonMarca(j, 'fijados', true); $('.elegido [data-fijados]').focus(); }
    };
  };
}
