// Prueba de la app de escritorio de principio a fin, con un Steam simulado.
// Uso: node pruebas/app.mjs [carpeta de capturas]. En Linux, con xvfb-run.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { _electron } from 'playwright-core';
import { steamSimulado } from './steam-simulado.mjs';

const CAPTURAS = process.argv[2] ?? join(tmpdir(), 'capturas'), CLAVE = '0123456789ABCDEF0123456789ABCDEF', WIN = process.platform === 'win32';
mkdirSync(CAPTURAS, { recursive: true });
const datos = join(import.meta.dirname, '..', 'web', 'datos');
const leer = n => JSON.parse(readFileSync(join(datos, n), 'utf8'));

// Steam simulado con tu biblioteca real.
const juegos = leer('juegos.json').filter(j => !j.x).map(j => ({ id: j.id, n: j.n, m: j.m, r: j.r, logros: leer(`logros/${j.id}.json`).logros.map(l => ({ ...l })) }));
for (let i = juegos.length; i < leer('estado.json').biblioteca; i++) juegos.push({ id: 9e6 + i, n: `Sin jugar ${i}`, m: 0, r: 0, logros: null });
let abierto = null, caido = false;
const { pedir, registro } = steamSimulado({ juegos, partida: () => abierto });
const servidor = createServer(async (q, r) => {
  const url = new URL(q.url, 'http://x');
  if (caido) return r.destroy();
  if (url.searchParams.has('key') && url.searchParams.get('key') !== CLAVE) return r.writeHead(403).end('<html>Forbidden</html>');
  const x = await pedir(url); r.writeHead(x.status, { 'content-type': 'application/json' }).end(await x.text());
}).listen(0, '127.0.0.1');
await new Promise(s => servidor.once('listening', s));

const carpeta = mkdtempSync(join(tmpdir(), 'cazador-')), errores = [];
const vigilar = p => { p.on('pageerror', e => errores.push(e.stack ?? e.message)); p.on('console', m => { if (/Content Security|Refused/i.test(m.text())) errores.push(m.text()); }); return p; };
const abrir = async (...args) => {
  const app = await _electron.launch({ args: [...(process.platform === 'linux' ? ['--no-sandbox'] : []), '.', ...args], cwd: join(import.meta.dirname, '..'), env: { ...process.env, CAZADOR_STEAM: `http://127.0.0.1:${servidor.address().port}`, CAZADOR_CARPETA: carpeta } });
  return { app, p: args.includes('--oculta') ? null : vigilar(await app.firstWindow()) };
};
const paso = t => console.log('✓', t);
let p, app;
const foto = n => p.screenshot({ path: join(CAPTURAS, `${n}.png`) });
const ir = async (h, espera = 900) => { await p.evaluate(x => { location.hash = x; }, h); await p.waitForTimeout(espera); };
const hasta = (f, x, ms = 30000) => p.waitForFunction(f, x, { timeout: ms });
const quitarFiesta = async () => { while (await p.locator('.fiesta').count()) { await p.click('.fiesta .boton'); await p.waitForTimeout(700); } };

({ app, p } = await abrir());
await p.waitForSelector('.formulario'); await p.waitForTimeout(1500);
assert.match(await p.innerText('h1'), /Conecta tu cuenta/); assert.match(await p.innerText('#sincro'), /Falta conectar/); assert.equal(await p.inputValue('[name=perfil]'), '');
await foto('01-conectar');
await ir('#/'); assert.match(await p.innerText('h1'), /Conecta tu cuenta/); assert.equal(existsSync(join(carpeta, 'datos')), false);
paso('la primera vez pide perfil y clave, sin enseñar los datos de nadie');

await p.fill('[name=perfil]', 'gildzz');
await p.fill('[name=clave]', 'corta'); await p.click('.formulario .fuerte'); await p.waitForSelector('.respuesta.mal'); assert.match(await p.innerText('.respuesta'), /32/);
await p.fill('[name=clave]', 'F'.repeat(32)); await p.click('.formulario .fuerte'); await hasta(() => /rechazado/.test(document.querySelector('.respuesta').textContent));
await p.fill('[name=clave]', CLAVE); await p.fill('[name=perfil]', 'nadie'); await p.click('.formulario .fuerte'); await hasta(() => /No existe/.test(document.querySelector('.respuesta').textContent));
assert.equal(existsSync(join(carpeta, 'clave.bin')), false); paso('avisa de clave corta, clave rechazada y perfil inexistente, sin guardar nada');
await p.fill('[name=perfil]', 'https://steamcommunity.com/id/gildzz/'); await p.click('.formulario .fuerte');
await p.waitForSelector('.elegir').catch(async e => { await foto('fallo'); throw e; });
await hasta(() => /hace un momento/.test(document.querySelector('#sincro').textContent));
paso(`conecta y sincroniza (${registro.length} llamadas a Steam)`);
assert.equal(await p.locator('.fiesta').count(), 0); await p.waitForTimeout(3500); await foto('02-inicio');

for (const f of readdirSync(carpeta, { recursive: true })) if (/\.(json|bin)$/.test(f) && !f.startsWith('datos')) assert.ok(process.platform === 'linux' && f === 'clave.bin' || !readFileSync(join(carpeta, f)).includes(CLAVE), f);
assert.equal(await p.evaluate(async () => JSON.stringify(await window.escritorio.inicio()).includes('0123456789')), false);
assert.equal(await p.evaluate(() => typeof window.require + typeof window.process), 'undefinedundefined');
paso('la clave no queda legible en los archivos ni llega a la interfaz');

// ---------- Partida: abre un juego y consigue logros ----------
await app.evaluate(({ Notification }) => { globalThis.avisos = []; const m = Notification.prototype.show; Notification.prototype.show = function () { globalThis.avisos.push([this.title, this.body]); return m.call(this); }; });
const id = Number(await p.getAttribute('.elegir[aria-pressed=true]', 'data-id')), juego = juegos.find(j => j.id === id), pendientes = juego.logros.filter(l => l.t === null), quedan = pendientes.length - 1;
assert.ok(quedan > 0, 'el juego elegido necesita al menos dos logros pendientes');
const titular = n => `Te falta${n === 1 ? '' : 'n'} ${n} `;
abierto = id; await p.waitForSelector('#en-partida:not([hidden])', { timeout: 15000 }); assert.equal(await p.innerText('#en-partida'), juego.n);
await p.click('#en-partida'); await p.waitForSelector('.partida'); assert.ok((await p.innerText('.partida h1')).startsWith(titular(quedan + 1).trim())); await p.waitForTimeout(1800); await foto('03-partida');
await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].minimize());
pendientes[0].t = Math.floor(Date.now() / 1000);
await hasta(t => document.querySelector('.partida h1')?.textContent.startsWith(t), titular(quedan).trim(), 60000);
await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].restore());
assert.match(await p.innerText('.hechos-hoy'), new RegExp(pendientes[0].n.slice(0, 12).replace(/[^\p{L}\d ]/gu, '.'), 'u'));
await p.waitForTimeout(6000); let avisos = await app.evaluate(() => globalThis.avisos); console.log('  aviso:', JSON.stringify(avisos));
if (WIN) assert.deepEqual(avisos, [[pendientes[0].n, `${juego.n}: te ${quedan === 1 ? 'queda 1 logro' : `quedan ${quedan} logros`}`]]);
paso(`detecta la partida de ${juego.n} y el logro aparece solo, con aviso`);

const antes = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].getBounds());
await p.click('#encima'); await p.waitForTimeout(1500);
let v = await app.evaluate(({ BrowserWindow }) => { const w = BrowserWindow.getAllWindows()[0]; return [w.isAlwaysOnTop(), w.getBounds().width]; }); assert.deepEqual([v[0], v[1] < 500], [true, true]); assert.equal(await p.evaluate(() => document.documentElement.classList.contains('compacta')), true); await foto('04-partida-encima');
await p.click('#encima'); await p.waitForTimeout(1200); v = await app.evaluate(({ BrowserWindow }) => { const w = BrowserWindow.getAllWindows()[0]; return [w.isAlwaysOnTop(), w.getBounds().width]; }); assert.equal(v[0], false); assert.ok(Math.abs(v[1] - antes.width) < 20);
paso('ventana pequeña siempre encima, y vuelta al tamaño normal');

for (const l of pendientes) l.t ??= Math.floor(Date.now() / 1000);
await p.waitForSelector('.fiesta', { timeout: 60000 }); await p.waitForTimeout(1300); await foto('05-completado'); assert.match(await p.innerText('.fiesta'), /Completado/); await quitarFiesta();
abierto = null; await p.waitForSelector('#en-partida[hidden]', { state: 'attached', timeout: 15000 }); paso('al completar el juego lo celebra, y al cerrarlo termina la partida');

// Un juego completado recibe logros nuevos.
await hasta(() => /hace un momento/.test(document.querySelector('#sincro').textContent)); await ir('#/');
const lleno = juegos.find(j => j.id !== id && j.logros?.length > 5 && j.logros.every(l => l.t !== null));
lleno.logros.push({ i: 'NUEVO_1', n: 'Logro del DLC', d: 'Nuevo', o: 0, p: 3, t: null }); lleno.m += 5; lleno.r = Math.floor(Date.now() / 1000);
await p.click('#actualizar'); await p.waitForSelector('.cinta', { timeout: 60000 }); assert.match(await p.innerText('.cinta'), /100 % en 1 juego/);
await ir('#/biblioteca/perdidos'); assert.equal(await p.locator('.juego').count(), 1); paso(`avisa de que ${lleno.n} ha perdido el 100 %`);

// ---------- Todas las secciones ----------
await ir(`#/juego/${lleno.id}`, 3000); assert.equal(await p.locator('[data-jugar]').count(), 1); assert.match(await p.innerText('.ojo'), /han añadido 1/); await foto('06-juego');
await p.click('.botones [data-fijados]');
for (const [n, h] of [['07-biblioteca', '#/biblioteca'], ['08-plan', '#/plan'], ['09-progreso', '#/progreso'], ['10-vitrina', '#/raros'], ['11-amigos', '#/amigos'], ['12-resumen', '#/resumen'], ['13-ajustes', '#/ajustes'], ['14-datos', '#/datos']]) { await ir(h, 2600); await foto(n); }
assert.match(await p.innerText('main'), /en este PC/); paso('todas las secciones abren');
await p.keyboard.press('Control+k'); await p.fill('.buscador input', 'logro del dlc'); await hasta(() => /Logro del DLC/.test(document.querySelector('.res').textContent)); await foto('15-buscador'); await p.keyboard.press('Escape'); paso('el buscador encuentra el logro nuevo');

// ---------- Ajustes ----------
await ir('#/ajustes'); await p.uncheck('#avisos'); await p.waitForTimeout(200); assert.equal(JSON.parse(readFileSync(join(carpeta, 'ajustes.json'), 'utf8')).avisos, false); await p.check('#avisos');
const destino = join(carpeta, 'libro.xlsx');
await app.evaluate(({ session }, d) => { session.defaultSession.on('will-download', (_, i) => { i.setSavePath(d); globalThis.bajada = new Promise(s => i.once('done', (_, e) => s(e))); }); }, destino);
await p.click('#excel'); await hasta(() => document.querySelector('#excel').textContent === 'Exportar a Excel'); await p.waitForTimeout(500);
assert.equal(await app.evaluate(() => globalThis.bajada), 'completed'); assert.equal(readFileSync(destino).subarray(0, 2).toString(), 'PK'); paso('guarda los ajustes y exporta a Excel');
if (WIN) { const n = readdirSync(join(carpeta, 'imagenes', 'arte')).filter(x => /jpg$|png$/.test(x)).length; assert.ok(n > 20, `imágenes: ${n}`); assert.ok(!/^0 MB/.test(await p.innerText('#ocupan'))); paso(`${n} imágenes guardadas en el PC`); }

// ---------- Segundo plano y enlaces ----------
const enlace = await p.evaluate(async () => { const m = await import('/js/compartir.js?v=dev'); return m.enlaceMio('cazador://'); });
await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close()); await new Promise(r => setTimeout(r, 1500));
assert.equal(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length), 0);
const otra = app.waitForEvent('window'); await app.evaluate(({ app: a }, e) => { a.emit('second-instance', {}, ['x.exe', e]); }, enlace); p = vigilar(await otra);
await p.waitForSelector('[data-como]', { timeout: 15000 }); assert.match(await p.innerText('main'), /1 juego en el plan/); await foto('16-traer'); paso('al cerrar sigue en segundo plano, y un enlace de la web la abre de nuevo');

caido = true; await p.click('#actualizar'); await hasta(() => /No se ha podido/.test(document.querySelector('#sincro').textContent), null, 60000); caido = false;
paso('sin conexión, avisa y conserva los datos');
await app.evaluate(({ app: a }) => a.quit()).catch(() => {}); await new Promise(r => setTimeout(r, 1500));
({ app, p } = await abrir('--oculta')); await new Promise(r => setTimeout(r, 3000)); assert.equal(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length), 0);
await app.evaluate(({ app: a }) => a.quit()).catch(() => {}); await new Promise(r => setTimeout(r, 1500)); paso('con Windows arranca oculta');

// Datos de la versión 1.0: sin estadísticas ni buscador.
for (const n of ['estadisticas.json', 'buscador.json', 'tarjeta.json']) rmSync(join(carpeta, 'datos', n));
({ app, p } = await abrir()); await p.waitForSelector('.elegir'); await p.waitForTimeout(1500); assert.equal(JSON.parse(await p.evaluate(() => localStorage.getItem('cazador-logros'))).fijados.length, 1); await ir('#/progreso', 1500); assert.ok(await p.locator('.calendario').count());
paso('al volver a abrir recuerda la clave, los datos y el plan, y completa los datos de una versión anterior');

// Otra persona con su perfil: ni rastro de los datos anteriores ni de los juegos devueltos del dueño.
registro.length = 0; await ir('#/ajustes'); await p.fill('[name=perfil]', 'amiga'); await p.click('.formulario .fuerte'); await hasta(() => /Guardado|Descargando|Revisando/.test(document.body.textContent)); await p.waitForTimeout(1500);
const extra = new Set(JSON.parse(readFileSync(join(import.meta.dirname, '..', 'config.json'), 'utf8')).juegosExtra);
assert.ok(!registro.some(r => r.ruta.endsWith('GetPlayerAchievements') && extra.has(r.app))); assert.equal(JSON.parse(readFileSync(join(carpeta, 'ajustes.json'), 'utf8')).nombre, 'Jugador de prueba');
paso('con otro perfil empieza de cero, con su nombre de Steam');
await ir('#/ajustes'); await p.click('#quitar'); await hasta(() => /Conecta tu cuenta/.test(document.querySelector('h1').textContent));
assert.equal(existsSync(join(carpeta, 'clave.bin')), false); paso('borra la clave cuando se lo pides');
assert.deepEqual(errores, []);
await app.evaluate(({ app: a }) => a.exit()).catch(() => {}); servidor.close(); console.log('Todo correcto. Capturas en', CAPTURAS); process.exit(0);
