// Proceso principal de la app de Windows: ventana, archivos locales, clave cifrada y sincronización.

import { app, BrowserWindow, ipcMain, Menu, nativeImage, net, Notification, powerMonitor, protocol, safeStorage, screen, session, shell, Tray } from 'electron';
import electronUpdater from 'electron-updater';
import { existsSync, readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { readFile, rm } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { dirname, extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { horasDeIgdb } from '../scripts/igdb.mjs';
import { recalcular, sincronizar } from '../scripts/sincronizar.mjs';
import { ErrorSteam, Steam } from '../scripts/steam.mjs';
import { Imagenes } from './imagenes.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const WEB = join(RAIZ, 'web');
const ORIGEN = 'app://cazador';
const CADA = 5 * 60 * 1000, MIRAR = 60 * 1000;
// Solo en desarrollo: Steam simulado y carpeta aparte para las pruebas.
const pruebas = app.isPackaged ? {} : { base: process.env.CAZADOR_STEAM, carpeta: process.env.CAZADOR_CARPETA };

app.commandLine.appendSwitch('disable-component-update'); // la app solo habla con Steam, GitHub y, si se activa, IGDB
app.setAppUserModelId(app.isPackaged ? 'com.gildz.cazadorlogros' : 'com.gildz.cazadorlogros.pruebas');
if (pruebas.carpeta) app.setPath('userData', pruebas.carpeta);
if (!app.isPackaged && process.platform === 'linux') safeStorage.setUsePlainTextEncryption?.(true);
if (!app.requestSingleInstanceLock()) app.exit(0);

const CARPETA = app.getPath('userData');
const RUTA = { datos: join(CARPETA, 'datos'), ajustes: join(CARPETA, 'ajustes.json'), clave: join(CARPETA, 'clave.bin'), igdb: join(CARPETA, 'igdb.bin') };
const DE_SERIE = JSON.parse(readFileSync(join(RAIZ, 'config.json'), 'utf8'));

protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

// ---------- Ajustes y clave ----------
let ajustes = { perfil: '', nombre: '', avisos: true, segundoPlano: true, arrancar: false, ventana: null };
try { Object.assign(ajustes, JSON.parse(readFileSync(RUTA.ajustes, 'utf8'))); } catch { /* primera vez */ }
if (!ajustes.perfil) try { ajustes.perfil = JSON.parse(readFileSync(join(RUTA.datos, 'estado.json'), 'utf8')).perfil ?? ''; } catch { /* sin datos */ }
const guardarAjustes = () => { mkdirSync(CARPETA, { recursive: true }); writeFileSync(RUTA.ajustes, JSON.stringify(ajustes, null, 2)); };
const esDueno = () => ajustes.perfil.toLowerCase() === DE_SERIE.perfil.toLowerCase();

// La clave se guarda cifrada por Windows: solo se puede leer con esta cuenta de usuario y en este PC.
function leerClave() {
  try { return safeStorage.decryptString(readFileSync(RUTA.clave)); } catch { return null; }
}
function guardarClave(clave) {
  if (!safeStorage.isEncryptionAvailable()) throw new Error('Windows no permite cifrar la clave en este momento. Reinicia el PC y prueba otra vez.');
  mkdirSync(CARPETA, { recursive: true });
  writeFileSync(RUTA.clave, safeStorage.encryptString(clave));
}
function leerIgdb() {
  try { return JSON.parse(safeStorage.decryptString(readFileSync(RUTA.igdb))); } catch { return null; }
}

// ---------- Datos ----------
// Los datos incluidos son los del dueño: solo se usan si se conecta su perfil, para no volver a descargarlo todo.
function prepararDatos() {
  if (existsSync(join(RUTA.datos, 'juegos.json')) || !esDueno()) return;
  const paquete = app.isPackaged ? join(process.resourcesPath, 'datos-iniciales.json.gz') : join(RAIZ, 'escritorio', 'recursos', 'datos-iniciales.json.gz');
  if (!existsSync(paquete)) return;
  mkdirSync(join(RUTA.datos, 'logros'), { recursive: true });
  const { 'juegos.json': juegos, ...resto } = JSON.parse(gunzipSync(readFileSync(paquete)).toString());
  for (const [nombre, texto] of Object.entries(resto)) writeFileSync(join(RUTA.datos, nombre), texto);
  writeFileSync(join(RUTA.datos, 'juegos.json'), juegos); // el último: marca que la copia está completa
}

const configurar = () => ({ ...DE_SERIE, perfil: ajustes.perfil, nombre: ajustes.nombre || ajustes.perfil, juegosExtra: esDueno() ? DE_SERIE.juegosExtra : [], excluir: esDueno() ? DE_SERIE.excluir : [],
  zonaHoraria: Intl.DateTimeFormat().resolvedOptions().timeZone, diasRevision: 14, maxRevisiones: 40, recordarAplazados: true, mirarPartida: true });
// Los datos de una versión anterior no traen lo que se calcula ahora: se completa sin preguntar a Steam.
async function ponerAlDia() {
  if (existsSync(join(RUTA.datos, 'juegos.json')) && !existsSync(join(RUTA.datos, 'estadisticas.json'))) await recalcular({ carpeta: RUTA.datos, config: configurar() });
}

const imagenes = new Imagenes(join(CARPETA, 'imagenes'), (url, o) => net.fetch(url, o));
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const CSP = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob:; connect-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
async function servir(peticion) {
  const url = new URL(peticion.url), ruta = decodeURIComponent(url.pathname);
  if (url.host === 'cazador' && ruta.startsWith('/img/')) {
    try { const i = await imagenes.dar(ruta); return i ? new Response(i.datos, { headers: { 'content-type': i.tipo, 'cache-control': 'max-age=86400' } }) : new Response(null, { status: 404 }); }
    catch { return new Response(null, { status: 504 }); }
  }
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
const decir = (canal, dato) => { if (ventana && !ventana.isDestroyed()) ventana.webContents.send(canal, dato); };
function contar(cambio) { situacion = cambio; decir('situacion', situacion); }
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
      config: configurar(), igdb: leerIgdb(), clave, carpeta: RUTA.datos, base: pruebas.base || undefined, pedir, registrar: () => {},
      alAvanzar: (hechos, total) => contar({ fase: 'sincronizando', hechos, total }),
    });
    // Lo conseguido hace rato (con la app cerrada) aparece en Progreso, pero no salta como aviso.
    const recientes = (r.novedades ?? []).filter(n => n.logro?.t > Date.now() / 1000 - 3600);
    avisar(recientes, (r.novedades ?? []).filter(n => n.perdido));
    contar({ fase: 'lista', cambios: Boolean(r.novedades?.length || r.nuevos), novedades: recientes });
  } catch (e) {
    const sinRed = e instanceof ErrorSteam && !e.estado && /Sin respuesta/.test(e.message);
    contar({ fase: 'error', tipo: e?.estado === 401 || (e?.estado === 403 && /clave/.test(e.message)) ? 'clave' : 'otro',
      mensaje: sinRed ? 'Sin conexión con Steam. Se volverá a intentar en unos minutos.' : e instanceof ErrorSteam ? e.message : 'No se han podido guardar los datos. Comprueba que queda espacio en el disco.' });
  }
}

function avisar(logros, perdidos) {
  // Con la ventana delante, los logros ya salen dentro de la app.
  if (!ajustes.avisos || !Notification.isSupported() || ventana?.isFocused()) return;
  for (const [id, lista] of Map.groupBy(logros, n => n.id)) {
    const { juego, faltan } = lista[0];
    const queda = faltan === 0 ? `¡${juego} completado al 100 %!` : `${juego}: te ${faltan === 1 ? 'queda 1 logro' : `quedan ${faltan.toLocaleString('es-ES')} logros`}`;
    mostrarAviso(id, lista.length === 1 ? lista[0].logro.n : `${lista.length} logros nuevos`, queda, lista[0].logro.ico);
  }
  for (const n of perdidos.slice(0, 3)) mostrarAviso(n.id, `Has perdido el 100 % en ${n.juego}`, n.nuevos > 0 ? `Han añadido ${n.nuevos === 1 ? 'un logro' : `${n.nuevos} logros`}.` : 'Han cambiado sus logros.');
}
async function mostrarAviso(id, title, body, ico) {
  let icon;
  try {
    const i = await Promise.race([imagenes.dar(ico ? `/img/icono/${id}/${ico}` : `/img/arte/${id}/header.jpg`), new Promise((_, no) => setTimeout(no, 5000))]);
    icon = nativeImage.createFromBuffer(i.datos);
  } catch { /* sin icono */ }
  const aviso = new Notification({ title, body, ...(icon && !icon.isEmpty() && { icon }) });
  aviso.on('click', () => mostrarVentana(`#/juego/${id}`));
  aviso.show();
}

// ---------- Partida ----------
// Cada minuto se pregunta a Steam si hay un juego abierto (1 llamada) y, si lo hay, por sus logros (otra).
// Son 2.880 al día como mucho, aparte del tope propio de 20.000 de la sincronización. El límite de Steam es 100.000.
let partida = null, steamid = null, mirando = false;
function ponerPartida(p) { partida = p; decir('partida', p); pintarBandeja(); }
async function mirarPartida() {
  const clave = leerClave(); if (!clave || mirando || enCurso) return;
  mirando = true;
  try {
    const steam = new Steam({ clave, limite: 4, pausaMs: 100, pedir, base: pruebas.base || undefined });
    steamid ??= await steam.idDePerfil(ajustes.perfil);
    const { partida: id, juego } = await steam.jugador(steamid), antes = partida;
    if (id !== (antes?.id ?? null)) ponerPartida(id ? { id, juego, desde: Math.floor(Date.now() / 1000) } : null);
    if (!id) { if (antes) actualizar(); return; }
    const ficha = join(RUTA.datos, 'logros', `${id}.json`);
    if (!existsSync(ficha)) { if (id !== antes?.id) actualizar(); return; }
    const guardados = JSON.parse(await readFile(ficha, 'utf8')).logros.filter(l => l.t !== null).length;
    const ahora = (await steam.logrosJugador(steamid, id, DE_SERIE.idioma))?.logros.filter(l => l.achieved).length;
    if (ahora != null && ahora !== guardados) actualizar();
  } catch { /* sin conexión o Steam ocupado: se mira en el siguiente minuto */ }
  finally { mirando = false; }
}

// ---------- Versiones nuevas ----------
const { autoUpdater } = electronUpdater;
let act = null;
function vigilarVersiones() {
  if (!app.isPackaged || !existsSync(join(process.resourcesPath, 'app-update.yml'))) return;
  const poner = x => { act = x; decir('act', x); };
  Object.assign(autoUpdater, { autoDownload: true, autoInstallOnAppQuit: true, disableDifferentialDownload: true, logger: null });
  autoUpdater.on('update-available', i => poner({ fase: 'bajando', version: i.version }));
  autoUpdater.on('download-progress', p => poner({ ...act, por: p.percent }));
  autoUpdater.on('update-not-available', () => poner({ fase: 'al-dia' }));
  autoUpdater.on('update-downloaded', i => poner({ fase: 'lista', version: i.version }));
  autoUpdater.on('error', () => { if (act?.fase !== 'lista') poner({ fase: 'error' }); });
  const mirar = () => { if (act?.fase !== 'lista') autoUpdater.checkForUpdates().catch(() => {}); };
  mirar(); setInterval(mirar, 6 * 3600 * 1000);
}

// ---------- Lo que puede pedir la interfaz ----------
const atender = (canal, f) => ipcMain.handle(canal, (e, ...datos) => {
  if (!e.senderFrame?.url.startsWith(`${ORIGEN}/`)) throw new Error('Origen no permitido');
  return f(...datos);
});
atender('inicio', async () => ({ perfil: ajustes.perfil, avisos: ajustes.avisos, segundoPlano: ajustes.segundoPlano, arrancar: ajustes.arrancar, hayClave: Boolean(leerClave()), igdb: Boolean(leerIgdb()), situacion, partida, act, encima: Boolean(antesDeEncima), imagenes: { mb: await imagenes.mb() }, version: app.getVersion() }));
atender('actualizar', () => { actualizar(); });
atender('ajustar', (cual, si) => {
  if (!['avisos', 'segundoPlano', 'arrancar'].includes(cual)) return;
  ajustes[cual] = si === true; guardarAjustes();
  if (cual === 'arrancar' && app.isPackaged) app.setLoginItemSettings({ openAtLogin: ajustes.arrancar, args: ['--oculta'] });
  if (cual === 'segundoPlano') ponerBandeja();
});
atender('encima', si => ponerEncima(si === true));
atender('vaciar-imagenes', () => imagenes.vaciar());
const numeros = l => Array.isArray(l) ? l.filter(n => Number.isSafeInteger(n) && n > 0).slice(0, 50000) : [];
let bajando = null;
atender('bajar-imagenes', (todos, empezados) => bajando ??= imagenes.bajarTodas(numeros(todos), numeros(empezados), p => decir('bajando', p)).finally(() => { bajando = null; }));
atender('instalar', () => { if (act?.fase === 'lista') autoUpdater.quitAndInstall(true, true); });
atender('igdb', async (id, secreto) => {
  if (id === null) { rmSync(RUTA.igdb, { force: true }); rmSync(join(RUTA.datos, 'horas.json'), { force: true }); await enCurso; await recalcular({ carpeta: RUTA.datos, config: configurar() }); contar({ fase: 'lista', cambios: true }); return {}; }
  id = String(id).trim(); secreto = String(secreto).trim();
  if (!/^[a-z0-9]{10,64}$/i.test(id) || !/^[a-z0-9]{10,64}$/i.test(secreto)) return { error: 'Esos códigos no tienen el formato de Twitch. Cópialos enteros.' };
  try { await horasDeIgdb({ id, secreto, juegos: [620], pedir }); } catch (e) { return { error: e.message }; }
  if (!safeStorage.isEncryptionAvailable()) return { error: 'Windows no permite cifrar los códigos en este momento.' };
  writeFileSync(RUTA.igdb, safeStorage.encryptString(JSON.stringify({ id, secreto })));
  enCurso ? enCurso.then(actualizar) : actualizar();
  return {};
});
atender('jugar', id => { if (Number.isSafeInteger(id) && id > 0) return shell.openExternal(`steam://run/${id}`); });
atender('borrar-clave', () => { rmSync(RUTA.clave, { force: true }); ponerPartida(null); contar({ fase: 'sin-clave' }); });
// Comprueba la clave y el perfil con Steam antes de guardar nada. La clave nunca vuelve a la interfaz.
atender('conectar', async (clave, perfil) => {
  clave = String(clave ?? '').trim(); perfil = String(perfil ?? '').trim();
  perfil = /steamcommunity\.com\/(?:id|profiles)\/([^/?#]+)/.exec(perfil)?.[1] ?? perfil;
  if (!clave) clave = leerClave() ?? '';
  if (!/^[0-9a-f]{32}$/i.test(clave)) return { error: 'La clave de Steam tiene 32 letras y números. Cópiala entera.', campo: 'clave' };
  if (!/^[\w-]{2,64}$/.test(perfil)) return { error: 'Escribe la dirección de tu perfil de Steam o su parte final.', campo: 'perfil' };
  try {
    const steam = new Steam({ clave, limite: 12, pausaMs: 100, pedir, base: pruebas.base || undefined });
    const id = await steam.idDePerfil(perfil), juegos = await steam.juegos(id), { nombre } = await steam.jugador(id);
    await enCurso;
    const otro = perfil !== ajustes.perfil;
    if (otro) { await rm(RUTA.datos, { recursive: true, force: true }); ajustes.perfil = perfil; }
    guardarClave(clave); ajustes.nombre = nombre || perfil; steamid = id; guardarAjustes();
    try { prepararDatos(); await ponerAlDia(); } catch { /* se descargarán */ }
    actualizar();
    return { juegos: juegos.length, otro };
  } catch (e) {
    if (!(e instanceof ErrorSteam)) return { error: e.message };
    return { error: e.estado === 0 ? 'Steam no responde. Comprueba tu conexión y prueba otra vez.' : e.message, campo: e.estado === 404 ? 'perfil' : /clave/.test(e.message) ? 'clave' : undefined };
  }
});

// ---------- Ventana ----------
function mostrarVentana(ruta) {
  if (!ventana) return crearVentana(ruta);
  if (ventana.isMinimized()) ventana.restore();
  ventana.show(); ventana.focus();
  if (ruta) decir('ir', ruta);
}
// Enlaces cazador://traer/… que abre la web para pasar aquí el plan y las notas. Se enseñan y se confirman dentro.
const rutaDeEnlace = args => { const m = /^cazador:\/\/traer\/([\w-]+)\/?$/.exec(args.find(a => a.startsWith('cazador://')) ?? ''); return m ? `#/traer/${m[1]}` : undefined; };

// Ventana pequeña, siempre encima, para verla mientras se juega en ventana o sin bordes.
let antesDeEncima = null;
function ponerEncima(si) {
  if (!ventana || si === Boolean(antesDeEncima)) return si;
  if (si) {
    antesDeEncima = { ...ventana.getNormalBounds(), maximizada: ventana.isMaximized() };
    if (ventana.isMaximized()) ventana.unmaximize();
    const a = screen.getDisplayMatching(ventana.getBounds()).workArea, w = 430, h = Math.min(780, Math.round(a.height * .7));
    ventana.setMinimumSize(340, 380); ventana.setBounds({ x: a.x + a.width - w - 24, y: a.y + 24, width: w, height: h }); ventana.setAlwaysOnTop(true, 'screen-saver');
  } else {
    const g = antesDeEncima; antesDeEncima = null;
    ventana.setAlwaysOnTop(false); ventana.setMinimumSize(480, 560); ventana.setBounds({ x: g.x, y: g.y, width: g.width, height: g.height }); if (g.maximizada) ventana.maximize();
  }
  return si;
}

// Icono junto al reloj. Al cerrar la ventana se libera su memoria y la app sigue avisando desde aquí.
let bandeja = null;
const ICONO = join(RAIZ, 'escritorio', 'recursos', 'icono.ico');
function ponerBandeja() {
  if (!ajustes.segundoPlano) { bandeja?.destroy(); bandeja = null; return; }
  if (bandeja) return;
  try { bandeja = new Tray(process.platform === 'win32' ? ICONO : nativeImage.createEmpty()); } catch { return; }
  bandeja.on('click', () => mostrarVentana()); pintarBandeja();
}
function pintarBandeja() {
  if (!bandeja) return;
  bandeja.setToolTip(partida?.juego ? `Cazador de logros: jugando a ${partida.juego}`.slice(0, 120) : 'Cazador de logros');
  bandeja.setContextMenu(Menu.buildFromTemplate([
    { label: 'Abrir', click: () => mostrarVentana() }, ...(partida ? [{ label: 'Modo partida', click: () => mostrarVentana('#/partida') }] : []),
    { label: 'Actualizar ahora', click: () => actualizar() }, { type: 'separator' }, { label: 'Salir', click: () => { app.quit(); } },
  ]));
}

function crearVentana(ruta = '') {
  const g = ajustes.ventana;
  // Si el monitor donde se cerró ya no está, se abre en el principal.
  const cabe = g && screen.getAllDisplays().some(({ workArea: a }) => g.x < a.x + a.width - 100 && g.x + g.width > a.x + 100 && g.y >= a.y - 10 && g.y < a.y + a.height - 100);
  const area = screen.getPrimaryDisplay().workAreaSize;
  ventana = new BrowserWindow({
    ...(cabe ? { x: g.x, y: g.y, width: g.width, height: g.height } : { width: Math.min(1600, Math.round(area.width * .85)), height: Math.min(1000, Math.round(area.height * .88)) }),
    minWidth: 480, minHeight: 560, show: false, backgroundColor: '#121019', title: 'Cazador de logros', icon: ICONO,
    titleBarStyle: 'hidden', titleBarOverlay: { color: '#00000000', symbolColor: '#ffffff', height: 44 },
    webPreferences: { preload: join(RAIZ, 'escritorio', 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false },
  });
  if (cabe && g.maximizada) ventana.maximize();
  ventana.once('ready-to-show', () => ventana.show());
  ventana.on('close', () => { ajustes.ventana = antesDeEncima ?? { ...ventana.getNormalBounds(), maximizada: ventana.isMaximized() }; antesDeEncima = null; guardarAjustes(); });
  ventana.on('closed', () => {
    ventana = null;
    if (!bandeja || saliendo || ajustes.avisadoReloj || !Notification.isSupported()) return;
    ajustes.avisadoReloj = true; guardarAjustes();
    new Notification({ title: 'Cazador de logros sigue junto al reloj', body: 'Así te avisa de cada logro. Para cerrarla del todo, clic derecho en su icono y «Salir».' }).show();
  });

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
  ventana.loadURL(`${ORIGEN}/${ruta}`);
}

let saliendo = false;
app.on('before-quit', () => { saliendo = true; });
app.on('second-instance', (_, args) => mostrarVentana(rutaDeEnlace(args)));
app.on('window-all-closed', () => { if (!bandeja || saliendo) app.quit(); });
app.whenReady().then(async () => {
  Menu.setApplicationMenu(null);
  if (app.isPackaged) app.setAsDefaultProtocolClient('cazador');
  session.defaultSession.setSpellCheckerEnabled(false); // evita que Chromium descargue diccionarios
  session.defaultSession.setPermissionRequestHandler((_, permiso, responder) => responder(permiso === 'clipboard-sanitized-write'));
  protocol.handle('app', servir);
  try { prepararDatos(); await ponerAlDia(); } catch { /* sin datos incluidos: se descargarán */ }
  ponerBandeja();
  if (!process.argv.includes('--oculta') || !bandeja) crearVentana(rutaDeEnlace(process.argv));
  const alDia = () => leerClave() ? actualizar() : contar({ fase: 'sin-clave' });
  Promise.resolve(alDia()).then(mirarPartida);
  setInterval(() => { if (leerClave()) actualizar(); }, CADA);
  setInterval(mirarPartida, pruebas.base ? 3000 : MIRAR);
  powerMonitor.on('resume', () => setTimeout(() => { if (leerClave()) actualizar(); }, 8000));
  vigilarVersiones();
});
