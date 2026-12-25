// Descarga tus juegos y logros con la Steam Web API y los guarda en web/datos.
// Solo pide lo que ha cambiado: los juegos a los que has jugado y los datos ya antiguos.

import { mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { horasDeIgdb } from './igdb.mjs';
import { buscador, estadisticas, modeloDeHoras, resumir, resumirActividad, tarjeta } from './resumenes.mjs';
import { ErrorSteam, LimiteAlcanzado, NoPublico, Steam } from './steam.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const H = 3600, D = 24 * H;
// Opciones que solo usa la app de escritorio, donde los datos no se publican:
//   diasRevision       cada cuántos días se repasa un juego al que no se ha jugado (3 si no se indica)
//   maxRevisiones      cuántos de esos repasos se hacen como mucho en cada sincronización
//   recordarAplazados  apuntar los juegos sin logros, privados o con error para no preguntar por ellos cada vez
//   mirarPartida       consultar qué juego está abierto, para ver sus logros al momento
const VIGENCIA = { global: 7 * D, globalCompleto: 30 * D, esquema: 30 * D };

const leer = async (ruta, defecto) => existsSync(ruta) ? JSON.parse(await readFile(ruta, 'utf8')) : defecto;
async function guardar(ruta, datos) {
  await mkdir(dirname(ruta), { recursive: true });
  await writeFile(ruta + '.tmp', JSON.stringify(datos));
  await rename(ruta + '.tmp', ruta);
}
const icono = (url, appid) => url?.split(`/apps/${appid}/`)[1] || url || '';
const redondear = p => p == null ? null : Math.round(p * 10) / 10;

// Escribe todo lo que se calcula a partir de las fichas. No llama a Steam.
export async function derivar({ carpeta, config, fichas, lista, horas, ahora }) {
  const estimar = modeloDeHoras(fichas, lista);
  for (const j of lista) {
    if (j.u < j.c) j.h = Math.round(estimar(fichas.get(j.id)) * 10) / 10;
    if (horas[j.id]?.h) { j.h = horas[j.id].h; j.hk = horas[j.id].k; }
  }
  await guardar(join(carpeta, 'juegos.json'), lista);
  await guardar(join(carpeta, 'actividad.json'), resumirActividad(fichas, config.zonaHoraria));
  await guardar(join(carpeta, 'estadisticas.json'), estadisticas(fichas, lista, config.zonaHoraria));
  await guardar(join(carpeta, 'buscador.json'), buscador(fichas));
  await guardar(join(carpeta, 'tarjeta.json'), tarjeta(fichas, lista, config.nombre, ahora));
}

// Vuelve a calcularlo todo con lo ya descargado: al cambiar el programa no hace falta preguntar otra vez a Steam.
export async function recalcular({ carpeta, config, ahora = Math.floor(Date.now() / 1000) }) {
  const previos = await leer(join(carpeta, 'juegos.json'), []), fichas = new Map();
  for (const j of previos) { const f = await leer(join(carpeta, 'logros', `${j.id}.json`), null); if (f) fichas.set(j.id, f); }
  const lista = previos.filter(j => fichas.has(j.id)).map(j => resumir(fichas.get(j.id), { name: j.x ? '' : j.n, img_icon_url: j.ico, playtime_forever: j.m ?? undefined, rtime_last_played: j.r }, j, ahora));
  await derivar({ carpeta, config, fichas, lista, horas: await leer(join(carpeta, 'horas.json'), {}), ahora });
  return lista.length;
}

export async function sincronizar({ config, clave, carpeta, pedir, dormir, base, ahora = Math.floor(Date.now() / 1000), registrar = console.log, alAvanzar = () => {}, igdb = null }) {
  const ruta = n => join(carpeta, n);
  const rutas = { juegos: join(carpeta, 'juegos.json'), estado: join(carpeta, 'estado.json'), actividad: join(carpeta, 'actividad.json'), revisiones: join(carpeta, 'revisiones.json'), logros: join(carpeta, 'logros') };
  const estado = await leer(rutas.estado, {});
  const previos = await leer(rutas.juegos, []);
  // Cuándo se pidió cada cosa. Va aparte para que la ficha de un juego solo cambie si cambian sus logros.
  const revisiones = await leer(rutas.revisiones, {});
  const hoy = new Date(ahora * 1000).toISOString().slice(0, 10);
  const usadasHoy = estado.llamadas?.fecha === hoy ? estado.llamadas.total : 0;
  const limite = Math.min(config.maxLlamadasPorSincronizacion, config.maxLlamadasPorDia - usadasHoy);
  if (limite < 10) { registrar('Hoy ya se ha alcanzado el límite propio de llamadas. Se seguirá mañana.'); return { llamadas: 0, pendientes: estado.pendientes ?? 0 }; }

  const steam = new Steam({ clave, limite, pausaMs: config.pausaEntreLlamadasMs, pedir, dormir, base });
  const steamid = await steam.idDePerfil(config.perfil);
  const excluir = new Set(config.excluir);
  const biblioteca = (await steam.juegos(steamid)).filter(j => !excluir.has(j.appid));

  // Steam a veces responde con la biblioteca a medias. Antes que borrar datos buenos, se para.
  if (estado.biblioteca && biblioteca.length < estado.biblioteca * 0.8 && !config.excluir.some(id => previos.some(j => j.id === id))) {
    throw new ErrorSteam(`Steam ha devuelto ${biblioteca.length} juegos y antes había ${estado.biblioteca}. No se cambia nada.`, 0);
  }

  const juegos = new Map(biblioteca.filter(j => j.playtime_forever > 0 && j.has_community_visible_stats).map(j => [j.appid, j]));
  for (const id of config.juegosExtra) if (!juegos.has(id) && !excluir.has(id)) juegos.set(id, { appid: id });

  const fichas = new Map();
  for (const id of juegos.keys()) {
    const f = await leer(join(rutas.logros, `${id}.json`), null);
    if (f) fichas.set(id, { ...f, visto: revisiones[id] ?? { jugador: 0, esquema: 0, global: 0 } });
  }
  const previo = new Map(previos.map(j => [j.id, j]));
  const abierto = config.mirarPartida ? (await steam.jugador(steamid).catch(() => null))?.partida : null;
  const aplazados = config.recordarAplazados ? { ...estado.aplazados } : {};
  const aplazar = (id, segundos) => { if (config.recordarAplazados) aplazados[id] = ahora + segundos; };

  // Orden: primero lo que has jugado, luego lo nuevo y, por último, lo que lleva más tiempo sin revisarse.
  let cola = [];
  const privados = [], extras = { sinLogros: 0, noVisibles: 0, error: 0 }, extra = new Set(config.juegosExtra);
  for (const [id, j] of juegos) {
    if (id === abierto) { cola.push([-1, 0, id]); continue; }
    if (aplazados[id] > ahora && (j.rtime_last_played ?? 0) < ahora - H) continue;
    const f = fichas.get(id), a = previo.get(id);
    if (!f) { cola.push([1, -(j.rtime_last_played ?? 0), id]); continue; }
    const jugado = j.playtime_forever != null && (a?.m !== j.playtime_forever || (j.rtime_last_played ?? 0) > f.visto.jugador - 2 * D);
    if (jugado) cola.push([0, -(j.rtime_last_played ?? 0), id]);
    else if (ahora - f.visto.jugador > (config.diasRevision ?? 3) * D) cola.push([2, f.visto.jugador, id]);
  }
  cola.sort((x, y) => x[0] - y[0] || x[1] - y[1]);
  if (config.maxRevisiones != null) { let n = 0; cola = cola.filter(c => c[0] < 2 || ++n <= config.maxRevisiones); }

  let hechos = 0, fallos = 0, seguidos = 0, publicos = 0;
  const inicio = Date.now(), novedades = [];
  let nuevos = 0;
  for (const [, , id] of cola) {
    if (Date.now() - inicio > config.maxMinutos * 60000) { registrar('Tiempo máximo alcanzado. Se sigue en la próxima sincronización.'); break; }
    try {
      alAvanzar(hechos + fallos, cola.length);
      const vieja = fichas.get(id);
      const f = await actualizarFicha(steam, steamid, id, juegos.get(id), vieja, config.idioma, ahora);
      if (f && vieja) {
        const antes = new Map(vieja.logros.map(l => [l.i, l.t])), faltan = f.logros.filter(l => l.t === null).length;
        for (const l of f.logros) if (l.t !== null && antes.get(l.i) === null) novedades.push({ id, juego: f.nombre, logro: l, faltan });
      } else if (f) nuevos++;
      const a = previo.get(id);
      if (f && a && a.u === a.c && f.logros.some(l => l.t === null)) novedades.push({ perdido: true, id, juego: f.nombre, nuevos: f.logros.length - a.c });
      if (f) { fichas.set(id, f); await guardar(join(rutas.logros, `${id}.json`), { id: f.id, nombre: f.nombre, logros: f.logros }); }
      else { fichas.delete(id); aplazar(id, 7 * D); if (extra.has(id)) extras.sinLogros++; }
      hechos++; publicos++; seguidos = 0;
      if (hechos % 50 === 0) registrar(`${hechos} de ${cola.length} juegos revisados`);
    } catch (e) {
      if (e instanceof LimiteAlcanzado) break;
      if (e instanceof NoPublico) {
        // Un juego privado no se publica ni se menciona: el registro y los datos del repositorio los ve cualquiera.
        privados.push(id); hechos++; aplazar(id, D); if (extra.has(id)) extras.noVisibles++;
        if (!publicos && privados.length >= 10) break;
        continue;
      }
      if (!(e instanceof ErrorSteam) || e.estado === 401 || e.estado === 403) throw e;
      fallos++; if (!fichas.has(id)) aplazar(id, 6 * H); if (extra.has(id)) extras.error++;
      if (++seguidos >= 5) { registrar('Steam falla de forma repetida. Se deja el resto para la próxima vez.'); break; }
    }
  }

  // Si no hay ni un solo juego visible, lo privado es el perfil. Se para sin tocar lo que ya hubiera.
  if (privados.length && !publicos && (privados.length >= 10 || privados.length === cola.length && !fichas.size)) {
    throw new ErrorSteam('Steam no deja ver tus logros. Pon «Mi perfil» y «Detalles de los juegos» en Público en la privacidad de tu perfil.', 403);
  }
  for (const id of privados) fichas.delete(id);

  // Los juegos que ya no están en la biblioteca, o que ahora son privados, dejan de publicarse.
  if (existsSync(rutas.logros)) {
    for (const nombre of await readdir(rutas.logros)) {
      if (nombre.endsWith('.json') && !fichas.has(Number(nombre.slice(0, -5)))) await rm(join(rutas.logros, nombre));
    }
  }

  const lista = [...fichas.values()].map(f => resumir(f, juegos.get(f.id), previo.get(f.id), ahora)).sort((a, b) => a.id - b.id);
  // Un juego cuya revisión ha quedado pendiente conserva los minutos anteriores, para que se detecte la próxima vez.
  const revisados = new Set([...fichas.values()].filter(f => f.visto.jugador === ahora).map(f => f.id));
  const enCola = new Set(cola.map(c => c[2]));
  for (const j of lista) if (enCola.has(j.id) && !revisados.has(j.id)) j.m = previo.get(j.id)?.m ?? j.m;

  // Horas medias de IGDB, si hay cuenta. Si falla, se sigue con la estimación propia.
  let horas = await leer(ruta('horas.json'), {}), avisoHoras = null;
  if (igdb?.id && igdb?.secreto) {
    try { horas = await horasDeIgdb({ ...igdb, juegos: lista.map(j => j.id), guardadas: horas, ahora }); await guardar(ruta('horas.json'), horas); }
    catch (e) { avisoHoras = e.message; registrar(e.message); }
  }

  const pendientes = cola.length - hechos - fallos; // los que dan error se reintentan solos
  await guardar(rutas.revisiones, Object.fromEntries([...fichas.values()].map(f => [f.id, f.visto])));
  await derivar({ carpeta, config, fichas, lista, horas, ahora });
  await guardar(rutas.estado, {
    ultima: ahora, nombre: config.nombre, perfil: config.perfil, biblioteca: biblioteca.length, pendientes, ...(avisoHoras && { avisoHoras }),
    ...(extra.size && { extras }), // de «juegosExtra», cuántos no devuelve Steam y por qué
    llamadas: { fecha: hoy, total: usadasHoy + steam.llamadas },
    ...(config.recordarAplazados && { aplazados: Object.fromEntries(Object.entries(aplazados).filter(([, t]) => t > ahora)) }),
  });
  registrar(`Listo: ${hechos} juegos revisados, ${fallos} con error, ${pendientes} pendientes, ${steam.llamadas} llamadas a Steam.`);
  return { llamadas: steam.llamadas, hechos, fallos, pendientes, novedades, nuevos };
}

async function actualizarFicha(steam, steamid, id, juego, vieja, idioma, ahora) {
  const jugador = await steam.logrosJugador(steamid, id, idioma);
  if (!jugador || !jugador.logros.length) return null;
  const antes = new Map((vieja?.logros ?? []).map(l => [l.i, l]));
  const visto = { jugador: ahora, esquema: vieja?.visto.esquema ?? 0, global: vieja?.visto.global ?? 0 };
  const cambian = jugador.logros.length !== antes.size || jugador.logros.some(l => !antes.has(l.apiname));
  const completo = jugador.logros.every(l => l.achieved);

  let esquema = null, global = null;
  if (cambian || ahora - visto.esquema > VIGENCIA.esquema) {
    esquema = new Map((await steam.esquema(id, idioma)).logros.map(l => [l.name, l]));
    visto.esquema = ahora;
  }
  if (cambian || ahora - visto.global > (completo ? VIGENCIA.globalCompleto : VIGENCIA.global)) {
    global = await steam.porcentajes(id);
    visto.global = ahora;
  }

  return {
    id, nombre: juego?.name || jugador.nombre || `Juego ${id}`, visto,
    logros: jugador.logros.map(l => {
      const v = antes.get(l.apiname), e = esquema?.get(l.apiname);
      return {
        i: l.apiname,
        n: l.name || e?.displayName || v?.n || l.apiname,
        d: l.description || e?.description || v?.d || '',
        o: e ? (e.hidden ? 1 : 0) : v?.o ?? 0,
        ico: e ? icono(e.icon, id) : v?.ico ?? '',
        gris: e ? icono(e.icongray, id) : v?.gris ?? '',
        p: global ? redondear(global.get(l.apiname)) : v?.p ?? null,
        t: l.achieved ? l.unlocktime || 0 : null, // null: pendiente; 0: conseguido sin fecha conocida
      };
    }),
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (existsSync(join(RAIZ, '.env'))) process.loadEnvFile(join(RAIZ, '.env'));
  if (process.argv[2] === '--recalcular') {
    console.log(`${await recalcular({ config: await leer(join(RAIZ, 'config.json')), carpeta: join(RAIZ, 'web', 'datos') })} juegos recalculados, sin llamar a Steam.`);
    process.exit(0);
  }
  const clave = process.env.STEAM_API_KEY?.trim();
  if (!clave) {
    console.error('Falta STEAM_API_KEY. En GitHub: Settings > Secrets and variables > Actions. En tu PC: archivo .env.');
    process.exit(1);
  }
  try {
    const igdb = { id: process.env.TWITCH_CLIENT_ID?.trim(), secreto: process.env.TWITCH_CLIENT_SECRET?.trim() };
    await sincronizar({ config: await leer(join(RAIZ, 'config.json')), clave, igdb, carpeta: join(RAIZ, 'web', 'datos') });
  } catch (e) {
    console.error(String(e?.message ?? e).replaceAll(clave, '***') + (e?.estado === 401 || /clave/.test(e?.message) ? ' Comprueba STEAM_API_KEY.' : ''));
    process.exit(1);
  }
}
