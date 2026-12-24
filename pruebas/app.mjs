// Prueba de la app de escritorio de principio a fin, con un Steam simulado.
// Uso: node pruebas/app.mjs [carpeta de capturas]. En Linux, con xvfb-run.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { _electron } from 'playwright-core';
import { steamSimulado } from './steam-simulado.mjs';

const CAPTURAS = process.argv[2] ?? join(tmpdir(), 'capturas'), CLAVE = '0123456789ABCDEF0123456789ABCDEF';
mkdirSync(CAPTURAS, { recursive: true });
const datos = join(import.meta.dirname, '..', 'web', 'datos');
const leer = n => JSON.parse(readFileSync(join(datos, n), 'utf8'));

// Steam simulado con tu biblioteca real.
const juegos = leer('juegos.json').map(j => ({ id: j.id, n: j.n, m: j.m, r: j.r, logros: leer(`logros/${j.id}.json`).logros.map(l => ({ ...l })) }));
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

const carpeta = mkdtempSync(join(tmpdir(), 'cazador-'));
const abrir = async () => {
  const app = await _electron.launch({ args: [...(process.platform === 'linux' ? ['--no-sandbox'] : []), '.'], cwd: join(import.meta.dirname, '..'), env: { ...process.env, CAZADOR_STEAM: `http://127.0.0.1:${servidor.address().port}`, CAZADOR_CARPETA: carpeta } });
  const p = await app.firstWindow(); const errores = [];
  p.on('pageerror', e => errores.push(e.message));
  p.on('console', m => { if (/Content Security|Refused/i.test(m.text())) errores.push(m.text()); });
  return { app, p, errores };
};
const paso = t => console.log('✓', t);
const foto = (p, n) => p.screenshot({ path: join(CAPTURAS, `${n}.png`) });

let { app, p, errores } = await abrir();
await p.waitForSelector('.formulario');
assert.match(await p.innerText('h1'), /Conecta tu cuenta/); assert.match(await p.innerText('#sincro'), /Falta conectar/);
await foto(p, '1-conectar'); paso('la primera vez pide la clave');
await p.click('nav a:has-text("Inicio")'); await p.waitForSelector('.elegir');
paso('ya enseña los datos incluidos antes de conectar');

await p.click('.mandos a'); await p.waitForSelector('.formulario');
await p.fill('[name=clave]', 'corta'); await p.click('.formulario .fuerte'); await p.waitForSelector('.respuesta.mal'); assert.match(await p.innerText('.respuesta'), /32/);
await p.fill('[name=clave]', 'F'.repeat(32)); await p.click('.formulario .fuerte'); await p.waitForFunction(() => /rechazado/.test(document.querySelector('.respuesta').textContent));
await p.fill('[name=clave]', CLAVE); await p.fill('[name=perfil]', 'nadie'); await p.click('.formulario .fuerte'); await p.waitForFunction(() => /No existe/.test(document.querySelector('.respuesta').textContent));
assert.equal(existsSync(join(carpeta, 'clave.bin')), false); paso('avisa de clave corta, clave rechazada y perfil inexistente, sin guardar nada');
await p.fill('[name=perfil]', 'https://steamcommunity.com/id/gildzz/'); await p.click('.formulario .fuerte');
await p.waitForSelector('.elegir').catch(async e => { await foto(p, 'fallo'); throw e; }); await p.waitForFunction(() => /hace un momento/.test(document.querySelector('#sincro').textContent), null, { timeout: 25000 });
paso(`conecta y sincroniza (${registro.length} llamadas a Steam)`);
await p.waitForTimeout(2500); await foto(p, '2-inicio');

for (const f of readdirSync(carpeta, { recursive: true })) if (/\.(json|bin)$/.test(f) && !f.startsWith('datos')) assert.ok(process.platform === 'linux' && f === 'clave.bin' || !readFileSync(join(carpeta, f)).includes(CLAVE), f);
assert.equal(await p.evaluate(async () => JSON.stringify(await window.escritorio.inicio()).includes('0123456789')), false);
assert.equal(await p.evaluate(() => typeof window.require + typeof window.process), 'undefinedundefined');
paso('la clave no queda legible en los archivos ni llega a la interfaz');

// Consigue un logro con el juego abierto: Steam aún no ha actualizado los minutos.
const id = Number(await p.getAttribute('.elegir[aria-pressed=true]', 'data-id')), juego = juegos.find(j => j.id === id), pendientes = juego.logros.filter(l => l.t === null), quedan = pendientes.length - 1;
assert.ok(quedan > 0, 'el juego elegido necesita al menos dos logros pendientes');
const titular = n => new RegExp(`Te faltan? ${n} `);
assert.match(await p.innerText('.elegido h1'), titular(quedan + 1));
await app.evaluate(({ Notification }) => { globalThis.avisos = []; const m = Notification.prototype.show; Notification.prototype.show = function () { globalThis.avisos.push([this.title, this.body]); return m.call(this); }; });
abierto = id; pendientes[0].t = Math.floor(Date.now() / 1000);
await p.click('#actualizar');
await p.waitForFunction(t => document.querySelector('.elegido h1')?.textContent.startsWith(t), `Te falta${quedan === 1 ? '' : 'n'} ${quedan} `, { timeout: 30000 });
await p.waitForTimeout(6000);
const avisos = await app.evaluate(() => globalThis.avisos);
console.log('  aviso:', JSON.stringify(avisos));
if (process.platform === 'win32') assert.deepEqual(avisos, [[pendientes[0].n, `${juego.n}: te ${quedan === 1 ? 'queda 1 logro' : `quedan ${quedan} logros`}`]]);
paso(`al conseguir un logro de ${juego.n} se actualiza la portada y avisa`);

await p.click('.botones .fuerte'); await p.waitForSelector('.ficha'); await p.waitForTimeout(2500); assert.equal(await p.locator('[data-jugar]').count(), 1); await foto(p, '3-juego');
for (const [n, h] of [['4-biblioteca', '#/biblioteca'], ['5-progreso', '#/progreso'], ['6-vitrina', '#/raros'], ['7-ajustes', '#/ajustes'], ['8-datos', '#/datos']]) { await p.evaluate(x => { location.hash = x; }, h); await p.waitForTimeout(2000); await foto(p, n); }
assert.match(await p.innerText('main'), /en este PC/); paso('todas las secciones abren');

caido = true; await p.click('#actualizar'); await p.waitForFunction(() => /No se ha podido/.test(document.querySelector('#sincro').textContent), null, { timeout: 60000 }); caido = false;
paso('sin conexión, avisa y conserva los datos');
await p.evaluate(() => { localStorage.setItem('prueba', 'sí'); });
await app.close();
({ app, p, errores } = await abrir());
await p.waitForSelector('.elegir'); assert.match(await p.innerText('.elegido h1'), titular(quedan)); assert.equal(await p.evaluate(() => localStorage.getItem('prueba')), 'sí');
paso('al volver a abrir recuerda la clave, los datos y lo fijado');
await p.evaluate(() => { location.hash = '#/ajustes'; }); await p.click('#quitar'); await p.waitForFunction(() => /Conecta tu cuenta/.test(document.querySelector('h1').textContent));
assert.equal(existsSync(join(carpeta, 'clave.bin')), false); paso('borra la clave cuando se lo pides');
assert.deepEqual(errores, []);
await app.close(); servidor.close(); console.log('Todo correcto. Capturas en', CAPTURAS);
