// El plan de caza: los juegos fijados, en orden, con las horas que quedan y cuándo acabarías.
import { $, $$, completado, D, enHoras, esc, ganancia, guardarMio, imposible, media, mio, num, ORDENES, plural, quedan, quieto, unas, VER } from './nucleo.js?v=dev';
import { ambientar, vertical } from './arte.js?v=dev';
import { avisar, falta, ICONO } from './piezas.js?v=dev';
import { juegoElegido } from './inicio.js?v=dev';

const enPlan = () => mio.fijados.map(id => D.porId.get(id)).filter(j => j && !completado(j));
const cuando = h => { const d = new Date(Date.now() + h / mio.ritmo * 7 * 86400000), lejos = d - Date.now() > 300 * 86400000; return d.toLocaleDateString('es-ES', { day: 'numeric', month: lejos ? 'short' : 'long', ...(lejos && { year: 'numeric' }) }); };

export async function vistaPlan() {
  return main => {
    ambientar(enPlan()[0] ?? juegoElegido(), 'solo');
    main.innerHTML = `<section class="pagina ancho"><h1>Plan de caza</h1><div id="plan"></div></section>`;
    const caja = $('#plan', main);
    const cuentas = () => {
      const l = enPlan(); let h = 0;
      $$('.paso', caja).forEach((li, i) => { const q = quedan(l[i]); h += q ?? 0; $('.n', li).textContent = i + 1; $('time', li).textContent = q == null || imposible(l[i]) ? 'Sin fecha' : cuando(h); $('[data-mueve="-1"]', li).disabled = i === 0; $('[data-mueve="1"]', li).disabled = i === l.length - 1; });
      const sube = l.reduce((s, j) => s + (j.u && !imposible(j) ? ganancia(j) : 0), 0);
      $('#total', caja).innerHTML = `<p class="cifra">${cuando(h)}</p><p>Es cuando terminarías ${l.length === 1 ? 'el juego' : `los ${num(l.length)} juegos`}, jugando ${plural(mio.ritmo, 'hora', 'horas')} a la semana. ${h < 1 ? 'Queda' : 'Quedan'} ${unas(h)}.</p>${sube > .005 ? `<p>Tu media pasaría del ${num(media(), 2)} al ${num(media() + sube, 2)} %.</p>` : ''}`;
    };
    const guardarOrden = () => { const orden = $$('.paso', caja).map(li => Number(li.dataset.id)); mio.fijados = [...orden, ...mio.fijados.filter(id => !orden.includes(id))]; guardarMio(); cuentas(); };
    // Al cambiar de sitio, cada fila se desliza desde donde estaba.
    const deslizar = cambio => {
      const antes = new Map($$('.paso', caja).map(li => [li, li.getBoundingClientRect().top]));
      cambio();
      if (!quieto()) for (const [li, y] of antes) { const d = y - li.getBoundingClientRect().top; if (d && li.isConnected) li.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' }); }
    };
    const pintar = () => {
      const l = enPlan();
      if (!l.length) {
        const cerca = D.juegos.filter(j => VER.curso[1](j) && !imposible(j)).sort(ORDENES.esfuerzo[1]).slice(0, 5);
        caja.innerHTML = `<p class="entrada">Pon en fila los juegos que quieres terminar y verás cuántas horas te quedan y cuándo acabarías. Añádelos con el botón + de cualquier carátula.</p>${cerca.length ? `<div class="sugeridos">${cerca.map(j => vertical(j)).join('')}</div><button type="button" class="boton fuerte" id="empezar">Empezar con ${cerca.length === 1 ? 'el más fácil' : `los ${cerca.length} más fáciles`}</button>` : ''}`;
        const b = $('#empezar', caja); if (b) b.onclick = () => { mio.fijados.push(...cerca.map(j => j.id)); guardarMio(); pintar(); };
        return;
      }
      caja.innerHTML = `<div class="planes"><ol class="pasos">${l.map(j => `<li class="paso" data-id="${j.id}" draggable="true"><span class="asa" aria-hidden="true">${ICONO.asa}</span><span class="n"></span><a href="#/juego/${j.id}" class="mini" draggable="false">${vertical(j)}</a>
          <div class="que"><h2><a href="#/juego/${j.id}" draggable="false">${esc(j.n)}</a></h2><p>${falta(j)} de ${num(j.c)}${quedan(j) != null && !imposible(j) ? `, ${(mio.horas[j.id] ? enHoras : unas)(quedan(j))}` : ''}${imposible(j) ? '. No se puede completar' : ''}</p></div>
          <p class="fin"><small>Terminado el</small><time></time></p>
          <div class="mandos-paso"><button type="button" data-mueve="-1" aria-label="Subir ${esc(j.n)}">${ICONO.arriba}</button><button type="button" data-mueve="1" aria-label="Bajar ${esc(j.n)}">${ICONO.abajo}</button><button type="button" data-quita aria-label="Quitar ${esc(j.n)} del plan">${ICONO.cerrar}</button></div></li>`).join('')}</ol>
        <aside class="lamina"><div id="total" aria-live="polite"></div><label class="ritmo"><span>Horas que juegas a la semana</span><input type="range" min="1" max="40" value="${mio.ritmo}"><output>${mio.ritmo}</output></label><p class="tenue">Las horas son aproximadas. En la ficha de cada juego puedes poner las tuyas.</p></aside></div>`;
      const r = $('.ritmo input', caja); r.oninput = () => { mio.ritmo = Number(r.value); $('output', caja).value = r.value; guardarMio(); cuentas(); };
      cuentas();
    };
    pintar();
    let llevada = null;
    caja.ondragstart = e => { llevada = e.target.closest('.paso'); if (llevada) { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', ''); setTimeout(() => llevada?.classList.add('llevada')); } };
    caja.ondragover = e => {
      if (!llevada) return; e.preventDefault();
      const s = e.target.closest('.paso'); if (!s || s === llevada || s.getAnimations().length) return;
      const r = s.getBoundingClientRect(), abajo = e.clientY > r.top + r.height / 2, sitio = abajo ? s.nextSibling : s;
      if (sitio !== llevada && sitio !== llevada.nextSibling) deslizar(() => s.parentElement.insertBefore(llevada, sitio));
    };
    caja.ondragend = () => { llevada?.classList.remove('llevada'); llevada = null; guardarOrden(); };
    caja.ondrop = e => e.preventDefault();
    main.onclick = e => {
      const li = e.target.closest('.paso'), m = e.target.closest('[data-mueve]');
      if (m) { const arriba = m.dataset.mueve === '-1', otra = arriba ? li.previousElementSibling : li.nextElementSibling; if (!otra) return; deslizar(() => li.parentElement.insertBefore(li, arriba ? otra : otra.nextElementSibling)); guardarOrden(); (m.disabled ? $('[data-mueve]:not(:disabled)', li) : m)?.focus(); return; }
      if (e.target.closest('[data-quita]')) {
        const id = Number(li.dataset.id), antes = [...mio.fijados];
        mio.fijados = mio.fijados.filter(x => x !== id); guardarMio(); pintar();
        avisar(`${esc(D.porId.get(id).n)} ya no está en el plan.`, { accion: 'Deshacer', alPulsar: () => { mio.fijados = antes; guardarMio(); if (caja.isConnected) pintar(); } });
      }
    };
  };
}
