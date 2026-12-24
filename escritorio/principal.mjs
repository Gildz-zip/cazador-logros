// Proceso principal de la app de Windows: ventana, archivos locales, clave cifrada y sincronización.

import { app, BrowserWindow, ipcMain, Menu, nativeImage, net, Notification, powerMonitor, protocol, safeStorage, screen, session, shell } from 'electron';
import { existsSync, readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { readFile, rm } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { dirname, extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sincronizar } from '../scripts/sincronizar.mjs';
import { ErrorSteam, Steam } from '../scripts/steam.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const WEB = join(RAIZ, 'web');
const ORIGEN = 'app://cazador';
const CADA = 5 * 60 * 1000;
// Solo en desarrollo: Steam simulado y carpeta aparte para las pruebas.
const pruebas = app.isPackaged ? {} : { base: process.env.CAZADOR_STEAM, carpeta: process.env.CAZADOR_CARPETA };

app.setAppUserModelId(app.isPackaged ? 'com.gildz.cazadorlogros' : 'com.gildz.cazadorlogros.pruebas');
if (pruebas.carpeta) app.setPath('userData', pruebas.carpeta);
if (!app.isPackaged && process.platform === 'linux') safeStorage.setUsePlainTextEncryption?.(true);
if (!app.requestSingleInstanceLock()) app.exit(0);

const CARPETA = app.getPath('userData');
const RUTA = { datos: join(CARPETA, 'datos'), ajustes: join(CARPETA, 'ajustes.json'), clave: join(CARPETA, 'clave.bin') };
const DE_SERIE = JSON.parse(readFileSync(join(RAIZ, 'config.json'), 'utf8'));

protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

// ---------- Ajustes y clave ----------
let ajustes = { perfil: DE_SERIE.perfil, nombre: DE_SERIE.nombre, avisos: true, ventana: null };
try { Object.assign(ajustes, JSON.parse(readFileSync(RUTA.ajustes, 'utf8'))); } catch { /* primera vez */ }
const guardarAjustes = () => { mkdirSync(CARPETA, { recursive: true }); writeFileSync(RUTA.ajustes, JSON.stringify(ajustes, null, 2)); };

// La clave se guarda cifrada por Windows: solo se puede leer con esta cuenta de usuario y en este PC.
function leerClave() {
  try { return safeStorage.decryptString(readFileSync(RUTA.clave)); } catch { return null; }
}
function guardarClave(clave) {
  if (!safeStorage.isEncryptionAvailable()) throw new Error('Windows no permite cifrar la clave en este momento. Reinicia el PC y prueba otra vez.');
  mkdirSync(CARPETA, { recursive: true });
  writeFileSync(RUTA.clave, safeStorage.encryptString(clave));
}

// ---------- Datos ----------
// La primera vez se parte de los datos incluidos, para no volver a descargar toda la biblioteca.
function prepararDatos() {
  if (existsSync(join(RUTA.datos, 'juegos.json')) || ajustes.perfil !== DE_SERIE.perfil) return;
  const paquete = app.isPackaged ? join(process.resourcesPath, 'datos-iniciales.json.gz') : join(RAIZ, 'escritorio', 'recursos', 'datos-iniciales.json.gz');
  if (!existsSync(paquete)) return;
  mkdirSync(join(RUTA.datos, 'logros'), { recursive: true });
  const { 'juegos.json': juegos, ...resto } = JSON.parse(gunzipSync(readFileSync(paquete)).toString());
  for (const [nombre, texto] of Object.entries(resto)) writeFileSync(join(RUTA.datos, nombre), texto);
  writeFileSync(join(RUTA.datos, 'juegos.json'), juegos); // el último: marca que la copia está completa
}

const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };
const CSP = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: https://*.steamstatic.com; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
async function servir(peticion) {
  const url = new URL(peticion.url), ruta = decodeURIComponent(url.pathname);
  const [base, resto] = ruta.startsWith('/datos/') ? [RUTA.datos, ruta.slice(7)] : [WEB, ruta === '/' ? 'index.html' : ruta.slice(1)];
  const archivo = normalize(join(base, resto));
  if (url.host !== 'cazador' || !archivo.startsWith(base + sep) || !TIPOS[extname(archivo)]) return new Response(null, { status: 404 });
  try {
    return new Response(await readFile(archivo), { headers: { 'content-type': TIPOS[extname(archivo)], 'content-security-policy': CSP, 'cache-control': 'no-store' } });
  } catch { return new Response(null, { status: 404 }); }
}

// ---------- Sincronización ----------
const pedir = (url, opciones) => net.fetch(url.toString(), opciones);
let situacion = { fase: 'reposo' }, enCurso = null, ventana = null;
function contar(cambio) {
  situacion = cambio;
  if (ventana && !ventana.isDestroyed()) ventana.webContents.send('situacion', situacion);
}
function actualizar() {
  enCurso ??= sincronizarYa().finally(() => { enCurso = null; });
  return enCurso;
}
async function sincronizarYa() {
  const clave = leerClave();
  if (!clave) return contar({ fase: 'sin-clave' });
  contar({ fase: 'sincronizando', hechos: 0, total: 0 });
  try {
    const r = await sincronizar({
      config: { ...DE_SERIE, perfil: ajustes.perfil, nombre: ajustes.nombre, zonaHoraria: Intl.DateTimeFormat().resolvedOptions().timeZone, diasRevision: 14, maxRevisiones: 40, recordarAplazados: true, mirarPartida: true },
      clave, carpeta: RUTA.datos, base: pruebas.base || undefined, pedir, registrar: () => {},
      alAvanzar: (hechos, total) => contar({ fase: 'sincronizando', hechos, total }),
    });
    avisar(r.novedades ?? []);
    contar({ fase: 'lista', cambios: Boolean(r.novedades?.length || r.nuevos) });
  } catch (e) {
    const sinRed = e instanceof ErrorSteam && !e.estado && /Sin respuesta/.test(e.message);
    contar({ fase: 'error', tipo: e?.estado === 401 || (e?.estado === 403 && /clave/.test(e.message)) ? 'clave' : 'otro',
      mensaje: sinRed ? 'Sin conexión con Steam. Se volverá a intentar en unos minutos.' : e instanceof ErrorSteam ? e.message : 'No se han podido guardar los datos. Comprueba que queda espacio en el disco.' });
  }
}

function avisar(novedades) {
  if (!ajustes.avisos || !Notification.isSupported()) return;
  // Lo conseguido hace rato (con la app cerrada) aparece en Progreso, pero no salta como aviso.
  const recientes = novedades.filter(n => n.logro.t > Date.now() / 1000 - 3600);
  const porJuego = Map.groupBy(recientes, n => n.id);
  for (const [id, lista] of porJuego) {
    const { juego, faltan } = lista[0];
    const queda = faltan === 0 ? `¡${juego} completado al 100 %!` : `${juego}: te ${faltan === 1 ? 'queda 1 logro' : `quedan ${faltan.toLocaleString('es-ES')} logros`}`;
    mostrarAviso(id, lista.length === 1 ? lista[0].logro.n : `${lista.length} logros nuevos`, queda, lista[0].logro.ico);
  }
}
async function mostrarAviso(id, title, body, ico) {
  let icon;
  try {
    const url = /^https:/.test(ico) ? ico : `https://shared.akamai.steamstatic.com/community_assets/images/apps/${id}/${ico}`;
    icon = nativeImage.createFromBuffer(Buffer.from(await (await net.fetch(url, { signal: AbortSignal.timeout(5000) })).arrayBuffer()));
  } catch { /* sin icono */ }
  const aviso = new Notification({ title, body, ...(icon && !icon.isEmpty() && { icon }) });
  aviso.on('click', () => { mostrarVentana(); ventana?.webContents.send('ir', `#/juego/${id}`); });
  aviso.show();
}

// ---------- Lo que puede pedir la interfaz ----------
const atender = (canal, f) => ipcMain.handle(canal, (e, ...datos) => {
  if (!e.senderFrame?.url.startsWith(`${ORIGEN}/`)) throw new Error('Origen no permitido');
  return f(...datos);
});
atender('inicio', () => ({ perfil: ajustes.perfil, avisos: ajustes.avisos, hayClave: Boolean(leerClave()), situacion, version: app.getVersion() }));
atender('actualizar', () => { actualizar(); });
atender('avisos', si => { ajustes.avisos = si === true; guardarAjustes(); });
atender('jugar', id => { if (Number.isSafeInteger(id) && id > 0) return shell.openExternal(`steam://run/${id}`); });
atender('borrar-clave', () => { rmSync(RUTA.clave, { force: true }); contar({ fase: 'sin-clave' }); });
// Comprueba la clave y el perfil con Steam antes de guardar nada. La clave nunca vuelve a la interfaz.
atender('conectar', async (clave, perfil) => {
  clave = String(clave ?? '').trim(); perfil = String(perfil ?? '').trim();
  perfil = /steamcommunity\.com\/(?:id|profiles)\/([^/?#]+)/.exec(perfil)?.[1] ?? perfil;
  if (!clave) clave = leerClave() ?? '';
  if (!/^[0-9a-f]{32}$/i.test(clave)) return { error: 'La clave de Steam tiene 32 letras y números. Cópiala entera.', campo: 'clave' };
  if (!/^[\w-]{2,64}$/.test(perfil)) return { error: 'Escribe la dirección de tu perfil de Steam o su parte final.', campo: 'perfil' };
  try {
    const steam = new Steam({ clave, limite: 12, pausaMs: 100, pedir, base: pruebas.base || undefined });
    const juegos = await steam.juegos(await steam.idDePerfil(perfil));
    await enCurso;
    if (perfil !== ajustes.perfil) { await rm(RUTA.datos, { recursive: true, force: true }); ajustes.perfil = perfil; ajustes.nombre = perfil; }
    guardarClave(clave); guardarAjustes();
    actualizar();
    return { juegos: juegos.length };
  } catch (e) {
    if (!(e instanceof ErrorSteam)) return { error: e.message };
    return { error: e.estado === 0 ? 'Steam no responde. Comprueba tu conexión y prueba otra vez.' : e.message, campo: e.estado === 404 ? 'perfil' : /clave/.test(e.message) ? 'clave' : undefined };
  }
});

// ---------- Ventana ----------
function mostrarVentana() {
  if (!ventana) return;
  if (ventana.isMinimized()) ventana.restore();
  ventana.show(); ventana.focus();
}
function crearVentana() {
  const g = ajustes.ventana;
  // Si el monitor donde se cerró ya no está, se abre en el principal.
  const cabe = g && screen.getAllDisplays().some(({ workArea: a }) => g.x < a.x + a.width - 100 && g.x + g.width > a.x + 100 && g.y >= a.y - 10 && g.y < a.y + a.height - 100);
  const area = screen.getPrimaryDisplay().workAreaSize;
  ventana = new BrowserWindow({
    ...(cabe ? { x: g.x, y: g.y, width: g.width, height: g.height } : { width: Math.min(1600, Math.round(area.width * .85)), height: Math.min(1000, Math.round(area.height * .88)) }),
    minWidth: 480, minHeight: 560, show: false, backgroundColor: '#121019', title: 'Cazador de logros', icon: join(RAIZ, 'escritorio', 'recursos', 'icono.ico'),
    titleBarStyle: 'hidden', titleBarOverlay: { color: '#00000000', symbolColor: '#ffffff', height: 44 },
    webPreferences: { preload: join(RAIZ, 'escritorio', 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false },
  });
  if (cabe && g.maximizada) ventana.maximize();
  ventana.once('ready-to-show', () => ventana.show());
  ventana.on('close', () => { ajustes.ventana = { ...ventana.getNormalBounds(), maximizada: ventana.isMaximized() }; guardarAjustes(); });
  ventana.on('closed', () => { ventana = null; });

  const w = ventana.webContents;
  w.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  w.on('will-navigate', (e, url) => { if (!url.startsWith(`${ORIGEN}/`)) e.preventDefault(); });
  w.on('before-input-event', (e, t) => {
    if (t.type !== 'keyDown') return;
    const zoom = { '+': .5, '=': .5, '-': -.5, 0: null };
    if (t.key === 'F11') ventana.setFullScreen(!ventana.isFullScreen());
    else if (t.key === 'Escape' && ventana.isFullScreen()) ventana.setFullScreen(false);
    else if (t.key === 'F5' || (t.control && t.key.toLowerCase() === 'r')) actualizar();
    else if (t.control && !t.alt && t.key in zoom) w.setZoomLevel(zoom[t.key] === null ? 0 : Math.max(-3, Math.min(4, w.getZoomLevel() + zoom[t.key])));
    else return;
    e.preventDefault();
  });
  ventana.loadURL(`${ORIGEN}/`);
}

app.on('second-instance', mostrarVentana);
app.on('window-all-closed', () => app.quit());
app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  session.defaultSession.setSpellCheckerEnabled(false); // evita que Chromium descargue diccionarios
  session.defaultSession.setPermissionRequestHandler((_, __, responder) => responder(false));
  protocol.handle('app', servir);
  try { prepararDatos(); } catch { /* sin datos incluidos: se descargarán */ }
  crearVentana();
  if (leerClave()) actualizar(); else contar({ fase: 'sin-clave' });
  setInterval(() => { if (leerClave()) actualizar(); }, CADA);
  powerMonitor.on('resume', () => setTimeout(() => { if (leerClave()) actualizar(); }, 8000));
});
