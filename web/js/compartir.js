// Llevar lo tuyo de la app a la web (o al revés), copia de seguridad y descargas.
import { $, D, esc, guardarLocal, hayMio, leerLocal, mio, num, pc, plural, ponerMio } from './nucleo.js?v=dev';
import { ambientar, guardarPropia, todasLasPropias } from './arte.js?v=dev';
import { avisar, vacia } from './piezas.js?v=dev';
import { juegoElegido } from './inicio.js?v=dev';

export const WEB = pc ? 'https://gildz-zip.github.io/cazador-logros/' : `${location.origin}${location.pathname.replace(/index\.html$/, '')}`;
export const ENLACE_APP = `${WEB}descarga/Cazador-de-logros-Instalador.exe`;
export function descargar(nombre, contenido, tipo) {
  const u = URL.createObjectURL(contenido instanceof Blob ? contenido : new Blob([contenido], { type: tipo }));
  Object.assign(document.createElement('a'), { href: u, download: nombre }).click();
  setTimeout(() => URL.revokeObjectURL(u), 60000);
}
const pasar = async (datos, flujo) => new Uint8Array(await new Response(new Blob([datos]).stream().pipeThrough(flujo)).arrayBuffer());
export async function codificar(o) {
  const b = await pasar(new TextEncoder().encode(JSON.stringify(o)), new CompressionStream('deflate-raw')); let s = '';
  for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export async function decodificar(t) {
  if (t.length > 2e6) throw new Error('demasiado grande');
  const s = atob(t.replace(/-/g, '+').replace(/_/g, '/')), b = Uint8Array.from(s, c => c.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(await pasar(b, new DecompressionStream('deflate-raw'))));
}
export const enlaceMio = async (base = `${WEB}#/`) => `${base}traer/${await codificar({ v: 1, m: mio })}`;

const contenido = m => [
  m.fijados?.length && plural(m.fijados.length, 'juego en el plan', 'juegos en el plan'), m.descartados?.length && plural(m.descartados.length, 'juego descartado', 'juegos descartados'),
  Object.keys(m.notas ?? {}).length && plural(Object.values(m.notas).reduce((s, x) => s + Object.keys(x ?? {}).length, 0), 'logro con notas o etiquetas', 'logros con notas o etiquetas'),
  Object.keys(m.horas ?? {}).length && `${plural(Object.keys(m.horas).length, 'juego', 'juegos')} con tus horas`, m.metas?.length && plural(m.metas.length, 'meta', 'metas'),
].filter(Boolean);
function juntar(a, b) {
  const fijados = [...new Set([...a.fijados, ...(b.fijados ?? [])])], notas = structuredClone(a.notas);
  for (const [id, x] of Object.entries(b.notas ?? {})) notas[id] = { ...notas[id], ...x };
  return { ...a, fijados, descartados: [...new Set([...a.descartados, ...(b.descartados ?? [])])].filter(id => !fijados.includes(id)), horas: { ...a.horas, ...b.horas }, notas,
    extra: { ...a.extra, ...b.extra }, imposibles: { ...a.imposibles, ...b.imposibles }, metas: [...a.metas, ...(b.metas ?? []).filter(m => !a.metas.some(x => x.tipo === m?.tipo))], ritmo: b.ritmo ?? a.ritmo };
}
// Llega con un enlace o un QR: se enseña lo que trae y se pregunta antes de tocar nada.
export async function vistaTraer(texto) {
  let m = null; try { m = (await decodificar(texto)).m; } catch { /* enlace cortado */ }
  history.replaceState(null, '', '#/traer');
  return main => {
    ambientar(juegoElegido(), 'solo');
    const que = m ? contenido(m) : [];
    if (!que.length) { main.innerHTML = vacia('Ese enlace no trae nada', 'Puede que se haya cortado al copiarlo. Vuelve a copiarlo entero desde Ajustes.'); return; }
    main.innerHTML = `<div class="ancho"><div class="pagina prosa"><h1>Traer lo tuyo</h1><p>Este enlace trae:</p><ul>${que.map(t => `<li>${t}</li>`).join('')}</ul>
      <div class="botones">${hayMio() ? '<button type="button" class="boton fuerte" data-como="juntar">Juntarlo con lo que hay aquí</button><button type="button" class="boton" data-como="sustituir">Sustituir lo que hay aquí</button>' : '<button type="button" class="boton fuerte" data-como="sustituir">Guardarlo aquí</button>'}<a class="boton" href="#/">Dejarlo como está</a></div></div></div>`;
    main.onclick = e => { const b = e.target.closest('[data-como]'); if (!b) return; ponerMio(b.dataset.como === 'juntar' ? juntar(mio, m) : m); avisar('Guardado.'); location.hash = mio.fijados.length ? '#/plan' : '#/'; };
  };
}

// ---------- Copia de seguridad ----------
const hoy = () => new Date().toLocaleDateString('sv-SE');
export function guardarCopia() {
  descargar(`Copia de Cazador de logros ${hoy()}.json`, JSON.stringify({ tipo: 'cazador-de-logros/copia', v: 1, fecha: Math.floor(Date.now() / 1000), mio, amigos: leerLocal('cazador-amigos', []), caratulas: todasLasPropias() }), 'application/json');
}
export async function restaurarCopia(archivo) {
  let c; try { c = JSON.parse(await archivo.text()); } catch { /* se avisa abajo */ }
  if (c?.tipo !== 'cazador-de-logros/copia') throw new Error('Ese archivo no es una copia de Cazador de logros.');
  ponerMio(c.mio);
  if (Array.isArray(c.amigos)) { const { leerTarjeta } = await import('./amigos.js?v=dev'); guardarLocal('cazador-amigos', c.amigos.map(a => { try { return leerTarjeta(JSON.stringify({ ...a, tipo: 'cazador-de-logros/tarjeta' })); } catch { return null; } }).filter(Boolean)); }
  for (const [id, url] of Object.entries(c.caratulas ?? {})) if (/^\d+$/.test(id)) await guardarPropia(Number(id), String(url));
}

// ---------- Bloque de Ajustes ----------
export const htmlCompartir = () => `<h2>Llevarlo a otro sitio</h2>
  <p>Tu plan, tus notas, tus horas y tus metas se quedan ${pc ? 'en este PC' : 'en este navegador'}. Con este enlace los llevas ${pc ? 'a la web o al móvil' : 'a la app de Windows o al móvil'} cuando quieras. Lo que lleva va dentro del propio enlace: no pasa por ningún servidor, y quien lo tenga puede verlo.</p>
  <div class="botones"><button type="button" class="boton" id="copiar-enlace">Copiar el enlace</button><button type="button" class="boton" id="ver-qr">Ver el código QR</button>${pc ? '' : '<button type="button" class="boton" id="a-la-app">Abrirlo en la app de Windows</button>'}</div><div id="qr" hidden></div>
  <h2>Copia de seguridad</h2>
  <p>Guarda en un archivo tu plan, notas, horas, metas, carátulas propias y tarjetas de amigos.</p>
  <div class="botones"><button type="button" class="boton" id="copia">Guardar una copia</button><button type="button" class="boton" id="restaurar">Recuperar una copia</button><input type="file" accept=".json,application/json" hidden></div>
  <h2>Excel</h2>
  <p>Tus ${num(D.juegos.length)} juegos y ${num(D.juegos.reduce((s, j) => s + j.c, 0))} logros en una hoja de cálculo, con filtros.</p>
  <div class="botones"><button type="button" class="boton" id="excel">Exportar a Excel</button></div>`;
export function activarCompartir(main) {
  $('#copiar-enlace', main).onclick = async () => { if (!hayMio()) return avisar('Aún no hay nada que llevar: no tienes plan, notas, horas ni metas.'); try { await navigator.clipboard.writeText(await enlaceMio()); avisar('Enlace copiado. Ábrelo donde quieras tenerlo.'); } catch { avisar('No se ha podido copiar el enlace.'); } };
  $('#ver-qr', main).onclick = async () => {
    const c = $('#qr', main); if (!c.hidden) { c.hidden = true; return; }
    if (!hayMio()) return avisar('Aún no hay nada que llevar: no tienes plan, notas, horas ni metas.');
    const { default: qrcode } = await import('./qrcode.js?v=dev'), t = await enlaceMio();
    if (t.length > 2300) return avisar('Tienes demasiadas notas para un código QR. Usa el enlace o la copia de seguridad.');
    const q = qrcode(0, 'L'); q.addData(t, 'Byte'); q.make();
    c.innerHTML = `${q.createSvgTag({ cellSize: 4, margin: 12, scalable: true })}<p>Escanéalo con la cámara del móvil.</p>`; c.hidden = false;
  };
  const app = $('#a-la-app', main); if (app) app.onclick = async () => { const t = await enlaceMio('cazador://'); if (t.length > 1900) return avisar('Hay demasiadas notas para abrirlo así. Usa la copia de seguridad.'); location.href = t; };
  const f = $('#restaurar', main).nextElementSibling;
  $('#copia', main).onclick = guardarCopia; $('#restaurar', main).onclick = () => f.click();
  f.onchange = async () => { if (f.files[0]) try { await restaurarCopia(f.files[0]); avisar('Copia recuperada.'); } catch (e) { avisar(esc(e.message)); } f.value = ''; };
  $('#excel', main).onclick = async e => { const b = e.currentTarget; b.disabled = true; b.textContent = 'Preparando'; try { const { exportar } = await import('./excel.js?v=dev'); descargar(`Logros de Steam ${hoy()}.xlsx`, await exportar()); } catch { avisar('No se ha podido crear el archivo. Prueba otra vez.'); } b.disabled = false; b.textContent = 'Exportar a Excel'; };
}
