// Comprueba la app ya instalada en Windows y que se actualiza sola.
// Uso: node pruebas/instalada.mjs [carpeta de capturas] [carpeta con una versión posterior]
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { createReadStream, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright-core';

const CAPTURAS = resolve(process.argv[2] ?? 'capturas'), NUEVA = process.argv[3]; mkdirSync(CAPTURAS, { recursive: true });
const carpeta = join(process.env.LOCALAPPDATA, 'Programs', 'cazador-logros'), exe = join(carpeta, 'Cazador de logros.exe'), datos = join(process.env.APPDATA, 'cazador-logros');
const ps = c => execFileSync('powershell', ['-NoProfile', '-Command', c]).toString().trim(), dormir = ms => new Promise(r => setTimeout(r, ms));
const version = () => ps(`(Get-Item '${exe}').VersionInfo.ProductVersion`), vivos = () => Number(ps("@(Get-Process 'Cazador de logros' -ErrorAction SilentlyContinue).Count"));
const matar = () => ps("Get-Process 'Cazador de logros' -ErrorAction SilentlyContinue | Stop-Process -Force");
assert.ok(existsSync(exe), exe);
for (const [base, ...r] of [[process.env.USERPROFILE, 'Desktop'], [process.env.APPDATA, 'Microsoft', 'Windows', 'Start Menu', 'Programs']]) assert.ok(existsSync(join(base, ...r, 'Cazador de logros.lnk')), `falta el acceso directo en ${r.at(-1)}`);
const instalada = version(); console.log('✓ instalada la', instalada, 'con accesos directos; datos de antes:', existsSync(join(datos, 'datos', 'juegos.json')));

const abrir = async () => {
  spawn(exe, ['--remote-debugging-port=9333'], { stdio: 'ignore', detached: true }).unref();
  let b; for (let i = 0; !b && i < 40; i++) { await dormir(1000); b = await chromium.connectOverCDP('http://127.0.0.1:9333').catch(() => null); }
  assert.ok(b, 'la app no responde');
  for (let i = 0; !b.contexts()[0].pages().length && i < 20; i++) await dormir(500);
  return [b, b.contexts()[0].pages()[0]];
};
const pantalla = n => ps(`Add-Type -AssemblyName System.Windows.Forms,System.Drawing; $r=[System.Windows.Forms.Screen]::PrimaryScreen.Bounds; $i=New-Object System.Drawing.Bitmap $r.Width,$r.Height; [System.Drawing.Graphics]::FromImage($i).CopyFromScreen(0,0,0,0,$i.Size); $i.Save('${join(CAPTURAS, `i-${n}.png`)}')`);

let [b, p] = await abrir(); const errores = []; p.on('pageerror', e => errores.push(e.stack));
const ir = async (h, ms = 4500) => { await p.evaluate(x => { location.hash = x; }, h); await p.waitForTimeout(ms); };
await p.waitForSelector('.elegir', { timeout: 20000 }); await p.waitForTimeout(8000); pantalla('01-inicio');
await p.waitForFunction(() => [...document.querySelectorAll('.carril img')].filter(i => i.naturalWidth).length > 10, null, { timeout: 30000 });
assert.ok(await p.evaluate(() => document.querySelectorAll('.fondo img').length)); assert.ok(existsSync(join(datos, 'datos', 'estadisticas.json')));
console.log('✓ abre con los datos de la versión anterior y calcula lo nuevo; tono', await p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--h')));
await p.locator('.elegir').nth(5).click(); await p.waitForTimeout(4000); pantalla('02-inicio-otro');
await p.evaluate(() => scrollTo(0, document.querySelector('.anual, .mural').offsetTop - 200)); await p.waitForTimeout(4000); pantalla('03-inicio-abajo'); await p.evaluate(() => scrollTo(0, 0));
await ir('#/biblioteca'); pantalla('04-biblioteca');
await p.click('[data-sorpresa]'); await p.waitForSelector('.premio h2'); await p.waitForTimeout(1500); pantalla('05-sorpresa'); await p.keyboard.press('Escape');
await ir('#/juego/1030300'); pantalla('06-juego');
await p.evaluate(async () => { const n = await import('/js/nucleo.js?v=dev'); n.mio.fijados = [1030300, 254700, 304930, 2313250]; n.guardarMio(); }); await ir('#/plan'); pantalla('07-plan');
await ir('#/progreso'); pantalla('08-progreso'); await ir('#/raros'); pantalla('09-vitrina'); await ir('#/ajustes', 1500); pantalla('10-ajustes');
await ir('#/resumen/2026', 5000); pantalla('11-resumen-0');
for (let i = 1; i < 7; i++) { await p.evaluate(n => document.querySelectorAll('.acto')[n].scrollIntoView({ behavior: 'instant' }), i); await p.waitForTimeout(i === 1 ? 5000 : 3500); pantalla(`11-resumen-${i}`); }
await p.evaluate(async () => { const n = await import('/js/nucleo.js?v=dev'), e = await import('/js/efectos.js?v=dev'); e.celebrar(n.D.juegos.filter(n.completado).sort((x, y) => y.m - x.m)[3]); }); await p.waitForSelector('.fiesta'); await p.waitForTimeout(1700); pantalla('12-celebracion'); await p.click('.fiesta .boton');
assert.deepEqual(errores, []);
const n = readdirSync(join(datos, 'imagenes', 'arte')).length; assert.ok(n > 60, String(n)); console.log(`✓ todas las secciones con el arte real; ${n} imágenes guardadas`);

// Segundo plano, arranque con Windows y enlaces cazador://
await p.evaluate(() => window.escritorio.ajustar('arrancar', true)); assert.match(ps("(Get-Item 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run').GetValueNames() | % { (Get-ItemProperty 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run').$_ }"), /Cazador de logros\.exe.*--oculta/);
await p.evaluate(() => window.escritorio.ajustar('arrancar', false)); assert.match(ps("(Get-ItemProperty 'HKCU:\\Software\\Classes\\cazador\\shell\\open\\command').'(default)'"), /Cazador de logros\.exe/);
const enlace = await p.evaluate(async () => (await import('/js/compartir.js?v=dev')).enlaceMio('cazador://'));
await p.close().catch(() => {}); await dormir(5000); assert.ok(vivos() > 0, 'debería seguir en segundo plano'); pantalla('13-segundo-plano');
ps(`Start-Process '${enlace}'`); for (let i = 0; !(p = b.contexts()[0].pages().find(x => x.url().startsWith('app://'))) && i < 30; i++) await dormir(500);
assert.ok(p, 'el enlace no abre la ventana'); await p.waitForSelector('[data-como]', { timeout: 15000 }); pantalla('14-enlace'); console.log('✓ sigue junto al reloj, arranca con Windows si se pide y abre enlaces de la web');
await b.close(); matar(); await dormir(2000);

// Versión nueva, servida desde aquí en lugar de desde la web.
if (NUEVA) {
  const pedidos = [], s = createServer((q, r) => { const f = join(NUEVA, new URL(q.url, 'http://x').pathname); pedidos.push(q.url); existsSync(f) ? createReadStream(f).pipe(r.writeHead(200)) : r.writeHead(404).end(); }).listen(0, '127.0.0.1');
  await new Promise(r => s.once('listening', r));
  const yml = join(carpeta, 'resources', 'app-update.yml'), original = readFileSync(yml, 'utf8'); assert.match(original, /gildz-zip\.github\.io\/cazador-logros\/descarga/);
  writeFileSync(yml, original.replace(/url: .*/, `url: http://127.0.0.1:${s.address().port}/`));
  [b, p] = await abrir(); await p.waitForSelector('.avisito button:has-text("Reiniciar")', { timeout: 120000 }); pantalla('15-version-nueva');
  await p.click('.avisito button:has-text("Reiniciar")').catch(() => {});
  let v; for (let i = 0; i < 60; i++) { await dormir(2000); try { v = version(); if (v !== instalada && vivos()) break; } catch { /* a mitad de cambio */ } }
  console.log('  pedidos:', pedidos.join(' ')); assert.notEqual(v, instalada); await dormir(6000); assert.ok(vivos() > 0, 'no se ha vuelto a abrir'); pantalla('16-actualizada');
  assert.ok(existsSync(join(datos, 'datos', 'juegos.json'))); console.log(`✓ se actualiza sola de la ${instalada} a la ${v}, se vuelve a abrir y conserva los datos`);
  matar(); s.close();
}
console.log('Todo correcto'); process.exit(0);
