// Arranque, cabecera y navegación.
import { $, $$, cargarDatos, completado, D, esc, guardarLocal, hace, leerLocal, num, pc, plural } from './nucleo.js?v=dev';
import { ambientar, cargarPropias } from './arte.js?v=dev';
import { avisar, avisoLogro, ICONO, limpiarPagina, ocultarGlobo, vacia } from './piezas.js?v=dev';
import { celebrar, entrada, recordarCaratula, transicion } from './efectos.js?v=dev';
import { juegoElegido, vistaInicio } from './inicio.js?v=dev';
import { vistaBiblioteca } from './biblioteca.js?v=dev';
import { vistaJuego } from './juego.js?v=dev';
import { vistaPlan } from './plan.js?v=dev';
import { vistaProgreso } from './progreso.js?v=dev';
import { vistaResumen } from './resumen.js?v=dev';
import { vistaVitrina } from './vitrina.js?v=dev';
import { vistaAmigos } from './amigos.js?v=dev';
import { vistaTraer } from './compartir.js?v=dev';
import { pintarPartida, vistaPartida } from './partida.js?v=dev';
import { pintarDescarga, pintarVersion, S, vistaAjustes, vistaDatos, vistaSinDatos } from './ajustes.js?v=dev';
import { abrirBuscador } from './buscar.js?v=dev';

const RUTAS = { '': vistaInicio, biblioteca: vistaBiblioteca, juego: vistaJuego, plan: vistaPlan, progreso: vistaProgreso, resumen: vistaResumen, raros: vistaVitrina, amigos: vistaAmigos };
const LIBRES = { ajustes: vistaAjustes, datos: vistaDatos, traer: vistaTraer }; // funcionan aunque aún no haya juegos
if (pc) LIBRES.partida = vistaPartida;
const PADRE = { juego: 'biblioteca', resumen: 'progreso' };

const scrolls = new Map(); let anterior = null, turno = 0, listo = false;
function moverPildora() {
  const p = $('.pildora'), a = $('nav a[aria-current]');
  if (!a?.offsetWidth) { p.style.opacity = 0; return; }
  Object.assign(p.style, { opacity: 1, width: `${a.offsetWidth}px`, height: `${a.offsetHeight}px`, transform: `translate(${a.offsetLeft}px, ${a.offsetTop}px)` });
}
async function navegar(mismaVista = false) {
  const altura = scrollY, mi = ++turno, ruta = location.hash.replace(/^#\/?/, ''), [zona, ...args] = ruta.split('/').map(x => { try { return decodeURIComponent(x); } catch { return x; } }), main = $('#contenido');
  const [zonaAntes, idAntes] = (anterior ?? '').split('/'), primera = anterior === null;
  if (!primera && !mismaVista) scrolls.set(zonaAntes, scrollY);
  const volver = zonaAntes === 'juego' && zona !== 'juego' ? scrolls.get(zona) : 0;
  anterior = ruta;
  let pintar;
  try {
    const f = LIBRES[zona] ?? (D.juegos.length ? RUTAS[zona] ?? vistaInicio : vistaSinDatos);
    pintar = await f(...args);
  } catch { pintar = m => { ambientar(null); m.innerHTML = vacia('No se ha podido cargar', 'Comprueba tu conexión y recarga la página.'); }; }
  if (mi !== turno) return;
  await transicion(() => {
    limpiarPagina();
    main.onclick = main.onkeydown = main.alRedimensionar = null;
    document.title = 'Cazador de logros';
    document.documentElement.className = [pc && 'pc', zona && `en-${zona}`].filter(Boolean).join(' ');
    if (LIBRES[zona] && zona !== 'partida') ambientar(D.juegos.length ? juegoElegido() : null, 'solo');
    const activa = PADRE[zona] ?? zona;
    $$('nav a, .mandos a').forEach(a => a.dataset.ruta === activa ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
    pintar(main); moverPildora();
    if (!primera) scrollTo({ top: mismaVista ? altura : volver || 0, behavior: 'instant' });
  }, { sin: primera || mismaVista, volverA: zonaAntes === 'juego' && zona !== 'juego' ? idAntes : null });
  if (mi === turno && !primera && !mismaVista) main.focus({ preventScroll: true });
}

function pintarSincro() {
  const s = $('#sincro'), f = pc ? S.situacion : {}, e = D.estado;
  s.classList.toggle('vieja', false); s.title = '';
  if (f.fase === 'sincronizando') { s.textContent = f.total > 15 ? `Revisando ${num(f.hechos)} de ${num(f.total)} juegos` : 'Actualizando'; return; }
  if (f.fase === 'sin-clave' || f.tipo === 'clave') { s.classList.add('vieja'); s.innerHTML = `<a href="#/ajustes">${f.tipo ? 'Steam ha rechazado la clave' : 'Falta conectar tu cuenta de Steam'}</a>`; return; }
  if (f.fase === 'error') { s.classList.add('vieja'); s.textContent = 'No se ha podido actualizar'; s.title = f.mensaje; return; }
  if (!e?.ultima) { s.textContent = ''; return; }
  s.classList.toggle('vieja', Date.now() / 1000 - e.ultima > 2 * 86400);
  s.innerHTML = `<span class="largo">Sincronizado </span>${hace(e.ultima)}${e.pendientes ? `, ${plural(e.pendientes, 'juego', 'juegos')} por revisar` : ''}`;
  s.title = `Última sincronización con Steam: ${new Date(e.ultima * 1000).toLocaleString('es-ES')}`;
}

// Los juegos completados desde la última visita se celebran una vez. La primera vez solo se apuntan.
function repasarCompletados() {
  if (!D.juegos.length) return;
  const antes = leerLocal('cazador-completados', null), ahora = D.juegos.filter(completado);
  guardarLocal('cazador-completados', ahora.map(j => j.id));
  if (!antes) return;
  const ya = new Set(antes), nuevos = ahora.filter(j => !ya.has(j.id) && j.l > Date.now() / 1000 - 14 * 86400).sort((a, b) => a.l - b.l);
  if (nuevos.length > 3) avisar(`Has completado ${plural(nuevos.length, 'juego', 'juegos')} desde la última vez.`, { accion: 'Verlos', alPulsar: () => { location.hash = '#/biblioteca/completados'; } });
  else nuevos.forEach(celebrar);
}

function prepararPc() {
  document.documentElement.classList.add('pc');
  $('.mandos').insertAdjacentHTML('afterbegin', `<button type="button" id="actualizar" aria-label="Actualizar" title="Actualizar (F5)">${ICONO.girar}</button>`);
  $('.pie p').innerHTML = $('.pie p').innerHTML.replace('Web personal', 'App personal');
  $('#actualizar').onclick = () => S.hayClave ? pc.actualizar() : (location.hash = '#/ajustes');
  document.addEventListener('click', e => { const b = e.target.closest('[data-jugar]'); if (b) pc.jugar(Number(b.dataset.jugar)); });
  pc.alIr(ruta => { location.hash = ruta; });
  pc.alCambiar(async s => {
    S.situacion = s;
    const b = $('#actualizar'); b.classList.toggle('girando', s.fase === 'sincronizando'); b.disabled = s.fase === 'sincronizando';
    pintarDescarga(); pintarSincro();
    if (s.fase !== 'lista') return;
    const vacias = !D.juegos.length;
    await cargarDatos().catch(() => {}); pintarSincro();
    if (!location.hash.startsWith('#/partida')) (s.novedades ?? []).slice(0, 4).forEach(n => avisoLogro(n)); // en modo partida ya salen arriba
    repasarCompletados();
    // Se repinta solo si hay algo nuevo, y nunca mientras se escribe o hay un editor abierto.
    if ((s.cambios || vacias) && !/^(ajustes|datos|traer|resumen)/.test(location.hash.replace(/^#\/?/, '')) && !document.activeElement?.matches('main input, main textarea') && !$('main .editor')) navegar(true);
  });
  pc.alPartida(p => { const cambia = p?.id !== D.partida?.id; D.partida = p; pintarPartida(); if (cambia && location.hash.startsWith('#/partida')) navegar(true); });
  pc.alActualizar(u => { S.act = u; pintarVersion(); if (u.fase === 'lista') avisar(`La versión ${esc(u.version)} está lista.`, { accion: 'Reiniciar y actualizar', alPulsar: () => pc.instalar(), dura: 20000 }); });
}

// ---------- Escuchas generales ----------
let espera;
addEventListener('resize', () => { clearTimeout(espera); espera = setTimeout(() => { moverPildora(); $('#contenido').alRedimensionar?.(); }, 120); });
addEventListener('scroll', () => { ocultarGlobo(); $('#cabecera').classList.toggle('fija', scrollY > 24); }, { passive: true });
addEventListener('hashchange', () => { if (listo && /^#\/|^$|^#$/.test(location.hash)) navegar(); });
document.addEventListener('click', e => {
  if (e.target.closest('[data-buscar]')) return abrirBuscador();
  const a = e.target.closest('a[href^="#/juego/"]'); if (a && !a.closest('dialog')) recordarCaratula($('.caja', a));
});
addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'k' || e.key === '/' && !e.target.closest?.('input, textarea, select, dialog')) { e.preventDefault(); abrirBuscador(); } });
document.fonts?.ready.then(moverPildora);

(async () => {
  $$('[data-icono]').forEach(x => x.insertAdjacentHTML('afterbegin', ICONO[x.dataset.icono]));
  try {
    const datos = (async () => {
      if (pc) { prepararPc(); Object.assign(S, await pc.inicio()); D.partida = S.partida; }
      await Promise.all([cargarDatos(), cargarPropias()]);
    })();
    await entrada(datos);
  } catch {
    $('#entrada')?.remove(); $('#contenido').innerHTML = vacia('No se han podido cargar los datos', 'Comprueba tu conexión y recarga la página.');
    return;
  }
  setInterval(pintarSincro, 60000); pintarSincro(); pintarPartida();
  listo = true;
  if (pc && !S.hayClave && !D.juegos.length) location.replace('#/ajustes');
  await navegar();
  repasarCompletados();
})();
