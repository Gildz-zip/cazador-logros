// Resumen de un año, en actos a pantalla completa.
import { $, D, diaLargo, esc, lotiene, num, pct, plural, quieto } from './nucleo.js?v=dev';
import { ambientar, arte, ponerLogo, ponerTono, tonoDe, vertical } from './arte.js?v=dev';
import { globoSobre, ICONO, ico, mostrarGlobo, ocultarGlobo, vacia } from './piezas.js?v=dev';
import { cifra, vigilar } from './efectos.js?v=dev';
import { calendario, globoDia, irAHoy } from './progreso.js?v=dev';

// Un hexágono por logro, agrupados por juego: caen y se apilan. Los de menos del 10 % van en dorado.
function lluvia(lienzo, e, tonos) {
  const x = lienzo.getContext('2d'), k = Math.min(2, devicePixelRatio || 1), W = lienzo.clientWidth, H = lienzo.clientHeight;
  lienzo.width = W * k; lienzo.height = H * k; x.scale(k, k);
  const bolsa = e.juegos.flatMap(([, n], i) => Array(n).fill(i));
  let lado = Math.sqrt(W * H * .97 / e.total / 2.6), col, fil; // el mayor tamaño con el que caben todos
  for (; ; lado *= .985) { const aw = lado * Math.sqrt(3), ah = lado * 1.5; col = Math.floor((W - aw / 2) / aw); fil = Math.ceil(e.total / col); if (fil * ah + lado * .5 <= H) break; }
  lado = Math.min(lado, 26); const aw = lado * Math.sqrt(3), ah = lado * 1.5; col = Math.floor((W - aw / 2) / aw);
  const margen = (W - col * aw - aw / 2) / 2 + aw / 2;
  const colores = i => !tonos[i] ? `oklch(${i % 2 ? .36 : .44} .03 285)` : `oklch(${i % 2 ? .62 : .75} ${Math.max(.09, tonos[i].c)} ${tonos[i].h})`;
  const piezas = bolsa.map((g, i) => { const f = Math.floor(i / col), c = i % col; return { g, x: margen + c * aw + (f % 2 ? aw / 2 : 0), y: H - lado - f * ah, d: f * 26 + (c * 37 % 29) * 9, color: colores(g) }; });
  const hex = new Path2D(); for (let i = 0; i < 6; i++) hex.lineTo(Math.sin(i * Math.PI / 3) * lado * .9, -Math.cos(i * Math.PI / 3) * lado * .9); hex.closePath();
  const dibujar = t => {
    x.clearRect(0, 0, W, H); let quietas = true;
    for (const p of piezas) {
      const u = Math.min(1, Math.max(0, (t - p.d) / 620)); if (u < 1) quietas = false; if (u <= 0) continue;
      const y = p.y - (1 - u * u) * (H + 60);
      x.setTransform(k, 0, 0, k, p.x * k, y * k); x.fillStyle = p.color; x.fill(hex);
    }
    x.setTransform(k, 0, 0, k, 0, 0); return quietas;
  };
  if (quieto()) dibujar(1e9);
  else { const t0 = performance.now(); const paso = t => { if (lienzo.isConnected && !dibujar(t - t0)) requestAnimationFrame(paso); }; requestAnimationFrame(paso); }
  lienzo.onpointermove = ev => {
    const r = lienzo.getBoundingClientRect(), px = ev.clientX - r.left, py = ev.clientY - r.top, f = Math.round((H - lado - py) / ah), c = Math.round((px - margen - (f % 2 ? aw / 2 : 0)) / aw), g = c >= 0 && c < col && f >= 0 ? bolsa[f * col + c] : undefined;
    if (g === undefined) return ocultarGlobo();
    mostrarGlobo(ev.clientX, ev.clientY - 8, `<b>${plural(e.juegos[g][1], 'logro', 'logros')}</b>${esc(D.porId.get(e.juegos[g][0])?.n)}`);
  };
  lienzo.onpointerleave = ocultarGlobo;
}

// Reloj de 24 horas: una barra por hora, con las 0:00 arriba.
function reloj(h) {
  const max = Math.max(...h), arco = 2 * Math.PI / 24, p = (r, a) => `${(100 + Math.sin(a) * r).toFixed(1)} ${(100 - Math.cos(a) * r).toFixed(1)}`;
  return `<svg class="reloj" viewBox="0 0 200 200" role="img" aria-label="Logros por hora del día">${h.map((v, i) => { const a = i * arco + .025, b = (i + 1) * arco - .025, r = 34 + v / max * 48; return `<path class="${v === max ? 'max' : ''}" style="--i:${i}" data-h="${i}" d="M${p(32, a)}L${p(r, a)}A${r} ${r} 0 0 1 ${p(r, b)}L${p(32, b)}A32 32 0 0 0 ${p(32, a)}Z"/>`; }).join('')}
    ${[0, 6, 12, 18].map(i => { const a = i * arco; return `<text x="${100 + Math.sin(a) * 93}" y="${100 - Math.cos(a) * 93 + 3}" text-anchor="middle">${i}</text>`; }).join('')}</svg>`;
}
const diferencia = (a, b, uno, varios) => a === b ? `los mismos que en` : `${plural(Math.abs(a - b), uno, varios)} ${a > b ? 'más' : 'menos'} que en`;

export async function vistaResumen(arg) {
  const anos = Object.keys(D.est.anos).map(Number).sort((a, b) => b - a), ano = D.est.anos[arg] ? Number(arg) : anos[0], e = D.est.anos[ano];
  if (!e) return main => { ambientar(null); main.innerHTML = vacia('Aún no hay ningún año que resumir', 'Cuando consigas logros y se sincronicen, aquí tendrás tu resumen.'); };
  const prev = D.est.anos[ano - 1], top = D.porId.get(e.juegos[0][0]), raro = e.raros[0], ev = D.est.evolucion;
  const mediaEn = a => ev.filter(x => x[0] <= `${a}-12`).pop()?.[1] ?? null, m1 = mediaEn(ano), m0 = mediaEn(ano - 1), hora = e.horas.indexOf(Math.max(...e.horas));
  const enCurso = ano === new Date().getFullYear() && new Date().getMonth() < 11;
  // Color de los juegos con más logros; los que tarden en cargar se quedan en gris.
  const limite = new Promise(r => setTimeout(r, 4000, null)), color = Promise.all(e.juegos.slice(0, 26).map(([id]) => Promise.race([tonoDe(D.porId.get(id)), limite])));
  return main => {
    document.title = `Tu ${ano} | Cazador de logros`;
    ambientar(top, 'solo');
    const nombre = id => esc(D.porId.get(id)?.n ?? '');
    main.innerHTML = `<article class="anuario">
      <section class="acto apertura al-ver"><div class="tajos" aria-hidden="true">${e.juegos.slice(0, innerWidth > 820 ? 7 : 4).map(([id], i) => `<i style="--i:${i}"><img src="${arte(id, 'library_hero.jpg')}" alt="" data-paso="logotipo"></i>`).join('')}</div><h1><span>${ano}</span></h1><p>Tu año cazando logros${enCurso ? ', hasta hoy' : ''}</p><button type="button" class="flecha bajar" aria-label="Bajar">${ICONO.abajo}</button></section>
      <section class="acto pila al-ver" data-i="0"><div class="ancho"><h2>${cifra(e.total)} ${e.total === 1 ? 'logro' : 'logros'}</h2><p>En ${plural(e.jugados, 'juego', 'juegos')} y ${plural(e.diasActivos, 'día distinto', 'días distintos')}. Cada hexágono es uno.</p></div><canvas aria-hidden="true"></canvas></section>
      <section class="acto rey al-ver"><img class="lamina-fondo" src="${arte(top.id, 'library_hero.jpg')}" alt="" data-paso="logotipo"><div class="ancho"><p>El juego que más logros te ha dado</p><div class="logo"></div><h2>${cifra(e.juegos[0][1])} ${e.juegos[0][1] === 1 ? 'logro' : 'logros'}</h2>
        ${e.juegos.length > 1 ? `<ol class="corte">${e.juegos.slice(1, 6).map(([id, n], i) => `<li style="--i:${i}"><a href="#/juego/${id}">${vertical(D.porId.get(id), 'brillo')}<b>${num(n)}</b><span>${nombre(id)}</span></a></li>`).join('')}</ol>` : ''}</div></section>
      ${e.completados.length ? `<section class="acto muro al-ver"><div class="ancho"><h2>${cifra(e.completados.length)} ${e.completados.length === 1 ? 'juego completado' : 'juegos completados'}</h2><p>En el orden en que los acabaste.</p><ol class="hechos">${e.completados.map(([id, t], i) => `<li style="--i:${i}"><a href="#/juego/${id}" title="${nombre(id)}">${vertical(D.porId.get(id), 'brillo')}<small>${new Date(t * 1000).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })}</small></a></li>`).join('')}</ol></div></section>` : ''}
      ${raro ? `<section class="acto joya al-ver"><div class="ancho"><div class="foco"><div class="rayos"></div>${ico(raro.g, raro)}</div><p>Tu logro más raro</p><h2>${esc(raro.n)}</h2><p>${nombre(raro.g)}. Solo lo tiene ${lotiene(raro.p)} de los jugadores.</p>
        <ul class="otros">${e.raros.slice(1, 5).map(l => `<li><a href="#/juego/${l.g}">${ico(l.g, l)}<span><b>${esc(l.n)}</b><small>${pct(l.p)}, ${nombre(l.g)}</small></span></a></li>`).join('')}</ul></div></section>` : ''}
      <section class="acto ritmo-ano al-ver"><div class="ancho"><h2>Lo tuyo son las ${hora}:00</h2><div class="dos"><div>${reloj(e.horas)}</div><div class="datos-ano"><p><b>${num(e.mejorDia[1])}</b> logros en tu mejor día, el ${diaLargo(e.mejorDia[0])}</p><p><b>${num(e.racha.n)}</b> ${e.racha.n === 1 ? 'día' : 'días'} es tu racha más larga del año${e.racha.n > 1 ? `, del ${diaLargo(e.racha.desde)} al ${diaLargo(e.racha.hasta)}` : ''}</p><p><b>${num(e.nuevos)}</b> ${e.nuevos === 1 ? 'juego estrenado' : 'juegos estrenados'}</p></div></div><div class="cal">${calendario(ano)}</div></div></section>
      <section class="acto cierre al-ver"><div class="ancho"><h2>Así acaba tu ${ano}</h2><ul class="balance">
        <li><b>${cifra(e.total)}</b><span>logros${prev ? `, ${diferencia(e.total, prev.total, 'logro', 'logros').replace(/ logros?/, '')} ${ano - 1}` : ''}</span></li>
        <li><b>${cifra(e.completados.length)}</b><span>juegos completados${prev ? `, ${diferencia(e.completados.length, prev.completados.length, 'juego', 'juegos').replace(/ juegos?/, '')} ${ano - 1}` : ''}</span></li>
        <li><b>${cifra(e.dorados)}</b><span>logros que tiene menos del 10 % de la gente</span></li>
        ${m1 != null ? `<li><b>${cifra(m1, 2)} %</b><span>de media${m0 != null ? `. Empezaste el año en el ${num(m0, 2)} %` : ''}</span></li>` : ''}</ul>
        <p class="otros-anos">Otros años: ${anos.filter(a => a !== ano).map(a => `<a href="#/resumen/${a}">${a}</a>`).join(' ')}</p></div></section></article>`;
    ponerLogo($('.rey .logo', main), top);
    const c = $('canvas', main); const llover = () => color.then(t => { if (c.isConnected) lluvia(c, e, t); }); $('.pila', main).alVer = llover;
    main.alRedimensionar = () => { if ($('.pila', main).classList.contains('visto')) llover(); };
    // El color de la app acompaña a cada acto.
    if (raro) $('.joya', main).alVer = () => ponerTono({ h: 85, c: .1 });
    $('.rey', main).alVer = () => tonoDe(top).then(ponerTono);
    globoSobre($('.ritmo-ano .cal', main), 'rect', globoDia);
    globoSobre($('.reloj', main), '[data-h]', x => `<b>${plural(e.horas[x.dataset.h], 'logro', 'logros')}</b>De ${x.dataset.h}:00 a ${(Number(x.dataset.h) + 1) % 24}:00`);
    $('.bajar', main).onclick = () => $('.pila', main).scrollIntoView({ behavior: quieto() ? 'auto' : 'smooth' });
    vigilar(main); irAHoy($('.ritmo-ano .cal', main));
  };
}
