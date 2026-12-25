// La web en el motor de Safari con tamaño de iPhone. Uso: node pruebas/movil.mjs http://localhost:8080/ [carpeta de capturas]
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { devices, webkit } from 'playwright-core';

const [, , U = 'http://localhost:8080/', C = '/tmp'] = process.argv, paso = t => console.log('✓', t), errores = [];
const b = await webkit.launch(), c = await b.newContext({ ...devices['iPhone 15'], locale: 'es-ES', timezoneId: 'Europe/Madrid' });
await c.addInitScript(() => { Object.defineProperty(navigator, 'standalone', { value: true }); if (!localStorage.getItem('cazador-logros')) localStorage.setItem('cazador-logros', '{"fijados":[254700,2313250,1030300],"metas":[{"tipo":"completados","valor":250}]}'); });
const p = await c.newPage(); p.on('pageerror', e => errores.push(e.stack ?? e.message));
const ir = async (h, ms = 3000) => { await p.evaluate(x => { location.hash = x; }, h); await p.waitForTimeout(ms); }, foto = n => p.screenshot({ path: join(C, `w-${n}.png`) });
await p.goto(U); await p.waitForSelector('.elegido h1'); await p.waitForTimeout(5000); await foto('01-inicio');
for (const [n, h] of [['02-biblioteca', '#/biblioteca'], ['03-juego', '#/juego/1030300'], ['04-plan', '#/plan'], ['05-progreso', '#/progreso'], ['06-vitrina', '#/raros'], ['07-ajustes', '#/ajustes'], ['08-resumen', '#/resumen/2026']]) {
  await ir(h); await foto(n); const sobra = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert.ok(sobra <= 0, `${n} desborda ${sobra}`);
}
for (let i = 1; i < 7; i++) { await p.evaluate(n => document.querySelectorAll('.acto')[n].scrollIntoView({ behavior: 'instant' }), i); await p.waitForTimeout(3200); await foto(`08-resumen-${i}`); }
paso('todas las secciones, sin desbordar');
await ir('#/'); await p.tap('[data-sorpresa]'); await p.waitForSelector('.premio h2', { timeout: 12000 }); await p.waitForTimeout(900); await foto('09-sorpresa'); await p.tap('.cerrar'); paso('sorpresa');
await p.evaluate(async () => { const s = [...document.scripts].find(x => /app\.js/.test(x.src)).src.split('?')[1], n = await import(`/js/nucleo.js?${s}`), e = await import(`/js/efectos.js?${s}`); e.celebrar(n.D.juegos.filter(n.completado)[5]); }); await p.waitForSelector('.fiesta'); await p.waitForTimeout(1700); await foto('10-celebracion'); await p.tap('.fiesta .boton'); await p.waitForTimeout(600); paso('celebración');
await p.tap('[data-buscar]'); await p.fill('.buscador input', 'corazon de acero'); await p.waitForFunction(() => /coraz/i.test(document.querySelector('.res').textContent), null, { timeout: 15000 }); await foto('11-buscador'); await p.tap('.cancelar'); paso('buscador');
const enlace = await p.evaluate(async () => { const s = [...document.scripts].find(x => /app\.js/.test(x.src)).src.split('?')[1]; return (await import(`/js/compartir.js?${s}`)).enlaceMio(); });
await ir('#/ajustes', 1500); await p.fill('#pegar input', enlace); await p.tap('#pegar button'); await p.waitForSelector('[data-como]'); paso('traer el plan pegando el enlace');
await ir('#/ajustes', 1500); await p.evaluate(() => { window.dado = []; navigator.canShare = () => true; navigator.share = async d => { window.dado.push(d.files[0].name); }; }); await p.tap('#excel'); await p.waitForFunction(() => window.dado.length, null, { timeout: 60000 }); paso('Excel en el motor de Safari');
const guardado = await p.evaluate(async () => { const r = {}; for (const n of await caches.keys()) { const k = await (await caches.open(n)).keys(); r[n] = k.length; } return r; }).catch(e => String(e)); console.log('  guardado:', JSON.stringify(guardado));
console.log('  errores:', JSON.stringify(errores)); assert.deepEqual(errores, []); await b.close();
