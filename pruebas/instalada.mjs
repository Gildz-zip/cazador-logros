// Comprueba la app ya instalada en Windows. Uso: node pruebas/instalada.mjs [carpeta de capturas]
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright-core';

const CAPTURAS = resolve(process.argv[2] ?? 'capturas'); mkdirSync(CAPTURAS, { recursive: true });
const exe = join(process.env.LOCALAPPDATA, 'Programs', 'cazador-logros', 'Cazador de logros.exe');
assert.ok(existsSync(exe), exe);
for (const [base, ...r] of [[process.env.USERPROFILE, 'Desktop'], [process.env.APPDATA, 'Microsoft', 'Windows', 'Start Menu', 'Programs']]) assert.ok(existsSync(join(base, ...r, 'Cazador de logros.lnk')), `falta el acceso directo en ${r.at(-1)}`);
console.log('✓ instalada, con accesos directos');
const app = spawn(exe, ['--remote-debugging-port=9333'], { stdio: 'ignore' });
let b; for (let i = 0; !b && i < 40; i++) { await new Promise(r => setTimeout(r, 1000)); b = await chromium.connectOverCDP('http://127.0.0.1:9333').catch(() => null); }
assert.ok(b, 'la app no responde');
const p = b.contexts()[0].pages()[0];
await p.waitForSelector('.formulario'); assert.match(await p.innerText('h1'), /Conecta tu cuenta/);
const pantalla = n => execFileSync('powershell', ['-NoProfile', '-Command', `Add-Type -AssemblyName System.Windows.Forms,System.Drawing; $r=[System.Windows.Forms.Screen]::PrimaryScreen.Bounds; $i=New-Object System.Drawing.Bitmap $r.Width,$r.Height; [System.Drawing.Graphics]::FromImage($i).CopyFromScreen(0,0,0,0,$i.Size); $i.Save('${join(CAPTURAS, n)}')`]);
pantalla('instalada-1-conectar.png');
const ir = async (h, ms = 6000) => { await p.evaluate(x => { location.hash = x; }, h); await p.waitForTimeout(ms); };
await ir('#/', 8000); await p.waitForSelector('.elegir'); pantalla('instalada-2-inicio.png');
const arte = await p.evaluate(() => { const v = [...document.querySelectorAll('.carril img')].filter(i => i.complete && i.src.includes('steamstatic')); return [v.filter(i => i.naturalWidth).length, v.length, document.querySelectorAll('.fondo img').length, getComputedStyle(document.documentElement).getPropertyValue('--h')]; });
console.log('  imágenes cargadas, total, fondo y tono:', arte.join(', ')); assert.ok(arte[0] > 10 && arte[2] > 0);
await p.evaluate(() => { const b = [...document.querySelectorAll('.elegir')].find(x => x.dataset.id === '254700') ?? document.querySelector('.elegir'); b.click(); }); await p.waitForTimeout(5000); pantalla('instalada-3-inicio.png');
await ir('#/biblioteca'); pantalla('instalada-4-biblioteca.png');
await ir('#/juego/1030300'); pantalla('instalada-5-juego.png');
const datos = readdirSync(join(process.env.APPDATA, 'cazador-logros', 'datos', 'logros')).length; assert.ok(datos > 1000, String(datos));
console.log(`✓ datos incluidos en su sitio (${datos} juegos)`);
await b.close(); app.kill(); console.log('Todo correcto');
process.exit(0);
