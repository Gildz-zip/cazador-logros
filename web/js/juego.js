import { $, $$, alternar, anotar, completado, D, esc, ETIQUETAS, ganancia, guardarMio, horasDe, media, mio, num, pc, pendientesDe, plural, repasarNotas, sinTildes, traer } from './nucleo.js?v=dev';
import { ambientar, crearPropia, ponerLogo, quitarPropia, tienePropia, vertical } from './arte.js?v=dev';
import { avisar, avisoJuego, botonJugar, botonMarca, ICONO, logro, marcador, nuevoVigia, porTandas, vacia } from './piezas.js?v=dev';
import { celebrar } from './efectos.js?v=dev';

// Editor de notas y etiquetas de un logro. Se guarda solo.
export function editorDe(f, i, alCambiar) {
  const n = () => ({ e: [], t: '', ...mio.notas[f.id]?.[i] }), d = document.createElement('div');
  d.className = 'editor';
  d.innerHTML = `<div class="fichas" role="group" aria-label="Etiquetas">${Object.entries(ETIQUETAS).map(([k, e]) => `<button type="button" data-etiqueta="${k}" aria-pressed="${n().e.includes(k)}">${e.nombre}</button>`).join('')}</div>
    <textarea rows="2" maxlength="1000" placeholder="Tu nota: capítulo, qué te falta, enlace a la guía…" aria-label="Nota">${esc(n().t)}</textarea>`;
  d.onclick = e => {
    const b = e.target.closest('[data-etiqueta]'); if (!b) return;
    const k = b.dataset.etiqueta, e0 = n().e, si = !e0.includes(k);
    anotar(f, i, { e: si ? [...e0, k] : e0.filter(x => x !== k) }); b.setAttribute('aria-pressed', si); alCambiar();
  };
  $('textarea', d).oninput = e => { anotar(f, i, { t: e.target.value.trim() }); alCambiar(); };
  return d;
}

export async function vistaJuego(arg, buscado) {
  const id = Number(arg), j = D.porId.get(id);
  if (!j) return main => { ambientar(null); main.innerHTML = vacia('Ese juego no está en la lista', 'Puede que no tenga logros o que aún no se haya sincronizado. <a href="#/biblioteca">Ir a la biblioteca</a>'); };
  const f = await traer(`logros/${id}.json`);
  if (!f) throw new Error('Faltan los logros de este juego');
  repasarNotas(f);
  return main => {
    let faltan = pendientesDe(f);
    const hechos = f.logros.filter(l => l.t !== null).sort((a, b) => b.t - a.t), casiNadie = faltan.filter(l => l.p === 0).length;
    document.title = `${j.n} | Cazador de logros`;
    ambientar(j, 'corto');
    main.innerHTML = `<article class="ficha ancho"><div class="frente"><div class="portada">${vertical(j, 'inclina')}
        <div class="cambiar"><button type="button" id="otra">${ICONO.imagen}${tienePropia(id) ? 'Cambiar' : 'Poner otra carátula'}</button>${tienePropia(id) ? '<button type="button" id="original">Usar la de Steam</button>' : ''}<input type="file" accept="image/*" hidden></div></div>
      <div class="elegido"><div class="logo"></div>
      <h1>${completado(j) ? 'Completado' : `Te ${faltan.length === 1 ? 'falta' : 'faltan'} ${plural(faltan.length, 'logro', 'logros')}`}<span class="oculto"> en ${esc(j.n)}</span></h1><div class="hueco"></div>
      <div class="botones">${botonJugar(j, 'fuerte')}<a class="boton ${pc && !j.x ? '' : 'fuerte'}" href="https://steamcommunity.com/app/${id}/guides/?browsefilter=toprated&amp;requiredtags%5B%5D=Achievements" target="_blank" rel="noopener">Guías de logros</a>
        ${completado(j) ? `<button type="button" class="boton" id="celebrar">${ICONO.fiesta}Celebrarlo</button>` : botonMarca(j, 'fijados', true) + botonMarca(j, 'descartados', true)}
        <a class="boton" href="https://store.steampowered.com/app/${id}/" target="_blank" rel="noopener">Ver en Steam</a></div></div></div>
      <div class="panel"><div class="fichas" role="group" aria-label="Logros">${faltan.length ? `<button type="button" data-ver="faltan">Pendientes <span>${num(faltan.length)}</span></button>` : ''}${hechos.length ? `<button type="button" data-ver="hechos">Conseguidos <span>${num(hechos.length)}</span></button>` : ''}</div>
        ${f.logros.length > 25 || buscado ? '<input type="search" id="filtrar" placeholder="Buscar un logro" aria-label="Buscar un logro de este juego" autocomplete="off">' : ''}
        ${completado(j) ? '' : `<label class="horas"><span>Horas para el 100 %</span><input type="number" min="0" max="99999" step="1" inputmode="numeric" placeholder="${j.h ? `≈ ${num(j.h, j.h < 10 ? 1 : 0)}` : ''}" value="${esc(mio.horas[id] ?? '')}"><span id="quedan"></span></label>`}</div>
      <div id="lista"></div></article>`;
    ponerLogo($('.logo', main), j);
    const pintarFrente = () => { $('.hueco', main).innerHTML = `${marcador(j)}${avisoJuego(j) ? `<p class="ojo">${avisoJuego(j)}.</p>` : completado(j) || !j.u || j.x ? '' : `<p class="ojo suave">Al completarlo, tu media subiría ${num(ganancia(j), 2)} puntos, hasta el ${num(media() + ganancia(j), 2)} %.</p>`}`; };
    pintarFrente();
    let texto = buscado ? sinTildes(buscado) : '', cual = faltan.length ? 'faltan' : 'hechos';
    if (texto && !faltan.some(l => sinTildes(l.n).includes(texto)) && hechos.length) cual = 'hechos';
    const pintar = () => {
      nuevoVigia();
      $$('[data-ver]', main).forEach(b => b.setAttribute('aria-pressed', b.dataset.ver === cual));
      const lista = (cual === 'faltan' ? faltan : hechos).filter(l => !texto || sinTildes(`${l.n} ${l.d} ${mio.notas[id]?.[l.i]?.t ?? ''}`).includes(texto));
      $('#lista', main).innerHTML = `${cual === 'faltan' && casiNadie ? `<p class="aviso">${casiNadie === 1 ? 'Hay un logro que no tiene casi nadie: puede que sea nuevo o que no se pueda' : `Hay ${num(casiNadie)} logros que no tiene casi nadie: puede que sean nuevos o que no se puedan`} conseguir. Compruébalo en las guías antes de empezar y, si es así, márcalo con el lápiz.</p>` : ''}${lista.length ? '' : '<p class="vacio">Ningún logro coincide.</p>'}<ul class="logros"></ul>`;
      porTandas($('.logros', main), lista, l => logro(l, { g: id, conFecha: cual === 'hechos', editable: cual === 'faltan' }), 90);
    };
    pintar();
    const campo = $('.horas input', main);
    if (campo) {
      const calcular = () => {
        const h = Number(campo.value);
        if (h > 0) mio.horas[id] = h; else delete mio.horas[id];
        guardarMio(); pintarFrente();
        $('#quedan', main).innerHTML = h > 0 ? (h * 60 < (j.m ?? 0) ? 'Ya has pasado de esas horas' : '') : j.hk ? `Media de ${num(j.hk)} jugadores en <a href="https://www.igdb.com/" target="_blank" rel="noopener">IGDB</a>` : horasDe(j) ? 'Calculadas con tus juegos completados. Escribe las tuyas si lo sabes mejor' : '';
      };
      campo.oninput = calcular; calcular();
    }
    const filtrar = $('#filtrar', main);
    if (filtrar && buscado) filtrar.value = buscado;
    if (filtrar) filtrar.oninput = () => { texto = sinTildes(filtrar.value.trim()); pintar(); };
    const archivo = $('.cambiar input', main), repintarPortada = () => { const c = $('.portada .caja', main); c.outerHTML = vertical(j, 'inclina'); $('#otra', main).lastChild.textContent = tienePropia(id) ? 'Cambiar' : 'Poner otra carátula'; $('#original', main)?.remove(); ambientar(j, 'corto'); };
    archivo.onchange = async () => { if (!archivo.files[0]) return; try { await crearPropia(id, archivo.files[0]); repintarPortada(); avisar('Carátula guardada. Se verá en toda la app.'); } catch { avisar('No se ha podido abrir esa imagen. Prueba con un JPG o un PNG.'); } archivo.value = ''; };
    main.onclick = async e => {
      const v = e.target.closest('[data-ver]');
      if (v) { cual = v.dataset.ver; return pintar(); }
      if (e.target.closest('#otra')) return archivo.click();
      if (e.target.closest('#original')) { await quitarPropia(id); return repintarPortada(); }
      if (e.target.closest('#celebrar')) return celebrar(j);
      const n = e.target.closest('[data-notar]');
      if (n) {
        const li = n.closest('.logro'), l = faltan.find(x => x.i === n.dataset.notar), abierto = $('.editor', li);
        $$('.editor', main).forEach(x => { const suya = x.closest('.logro'), s = faltan.find(y => y.i === suya.dataset.logro); suya.outerHTML = logro(s, { g: id, editable: true }); });
        if (abierto) { $(`[data-notar="${CSS.escape(l.i)}"]`, main).focus(); return; }
        const actual = $(`[data-logro="${CSS.escape(l.i)}"]`, main);
        actual.classList.add('abierto'); actual.append(editorDe(f, l.i, () => { pintarFrente(); faltan = pendientesDe(f); }));
        $('.editor button', actual).focus({ preventScroll: true });
        return;
      }
      const b = e.target.closest('button[data-fijados],button[data-descartados]');
      if (!b) return;
      const lista = b.dataset.fijados ? 'fijados' : 'descartados';
      alternar(lista, id);
      for (const l of ['fijados', 'descartados']) $(`button[data-${l}]`, main).outerHTML = botonMarca(j, l, true);
      $(`button[data-${lista}]`, main).focus();
    };
    main.onkeydown = e => { if (e.key === 'Escape' && $('.editor', main)) { const i = $('.editor', main).closest('.logro').dataset.logro; $(`[data-notar="${CSS.escape(i)}"]`, main).click(); } };
  };
}
