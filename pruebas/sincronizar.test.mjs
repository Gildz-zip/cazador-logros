import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { horasDeIgdb } from '../scripts/igdb.mjs';
import { esfuerzo, rachas } from '../scripts/resumenes.mjs';
import { recalcular, sincronizar } from '../scripts/sincronizar.mjs';
import { steamSimulado } from './steam-simulado.mjs';

const DIA = 86400, T0 = 1_800_000_000;
const config = { perfil: 'alguien', nombre: 'Alguien', idioma: 'spanish', zonaHoraria: 'Europe/Madrid', juegosExtra: [], excluir: [], maxLlamadasPorSincronizacion: 5000, maxLlamadasPorDia: 20000, maxMinutos: 40, pausaEntreLlamadasMs: 0 };
const logro = (i, p, t, o) => ({ i, n: `Logro ${i}`, d: `Haz ${i}`, p, t, o });
const biblioteca = () => [
  { id: 10, n: 'Uno', m: 600, r: T0 - 30 * DIA, logros: [logro('A', 80, T0 - 40 * DIA), logro('B', 40.26, null), logro('C', 1.2, null, true)] },
  { id: 20, n: 'Dos', m: 60, r: T0 - 90 * DIA, logros: [logro('A', 50, T0 - 95 * DIA), logro('B', 0.4, T0 - 91 * DIA)] },
  { id: 30, n: 'Sin logros', m: 5, r: T0 - 200 * DIA, logros: null },
  { id: 40, n: 'Sin jugar', m: 0, r: 0, logros: [logro('A', 50, null)] },
];
const preparar = async (juegos, opciones) => {
  const carpeta = await mkdtemp(join(tmpdir(), 'logros-'));
  const s = steamSimulado({ juegos, ...opciones });
  const lanzar = (ahora = T0, extra = {}) => sincronizar({ config: { ...config, ...extra }, clave: 'SECRETA', carpeta, pedir: s.pedir, dormir: async () => {}, ahora, registrar: () => {} });
  const ver = async n => JSON.parse(await readFile(join(carpeta, n), 'utf8'));
  return { ...s, carpeta, lanzar, ver };
};

test('la primera sincronización guarda juegos, logros y actividad', async () => {
  const e = await preparar(biblioteca());
  await e.lanzar();
  const [uno, dos, ...resto] = await e.ver('juegos.json');
  assert.equal(resto.length, 0, 'ni el juego sin logros ni el que no se ha jugado');
  assert.deepEqual([uno.u, uno.c, uno.p], [1, 3, [40.3, 1.2]]);
  assert.deepEqual([dos.u, dos.c, dos.e, dos.l], [2, 2, 0, T0 - 91 * DIA]);
  const f = await e.ver('logros/10.json');
  assert.deepEqual([f.logros[2].o, f.logros[2].d, f.logros[2].t, f.logros[0].ico], [1, '', null, 'a.jpg']);
  const a = await e.ver('actividad.json');
  assert.equal(a.raros[0].p, 0.4);
  assert.deepEqual(a.porJuego.map(l => [l.g, l.p]), [[20, 0.4], [10, 80]]);
  assert.equal(Object.values(a.meses).reduce((x, y) => x + y), 3);
});

test('si no cambia nada, solo pide el perfil, la lista y los juegos sin ficha', async () => {
  const e = await preparar(biblioteca());
  await e.lanzar();
  const r = await e.lanzar(T0 + DIA);
  assert.equal(r.llamadas, 3);
});

test('al jugar, actualiza ese juego sin volver a pedir textos ni porcentajes', async () => {
  const juegos = biblioteca(), e = await preparar(juegos);
  await e.lanzar();
  juegos[0].m += 30; juegos[0].r = T0 + DIA; juegos[0].logros[1].t = T0 + DIA;
  e.registro.length = 0;
  await e.lanzar(T0 + DIA + 100);
  assert.deepEqual(e.registro.slice(2).map(x => [x.ruta, x.app]), [['ISteamUserStats/GetPlayerAchievements', 10], ['ISteamUserStats/GetPlayerAchievements', 30]]);
  assert.equal((await e.ver('juegos.json'))[0].u, 2);
});

test('la ficha de un juego no cambia si sus logros no cambian, y se respeta el tope de tiempo', async () => {
  const e = await preparar(biblioteca());
  await e.lanzar();
  const antes = await readFile(join(e.carpeta, 'logros/20.json'), 'utf8');
  await e.lanzar(T0 + 40 * DIA);
  assert.equal(await readFile(join(e.carpeta, 'logros/20.json'), 'utf8'), antes);
  assert.equal((await e.ver('revisiones.json'))[20].jugador, T0 + 40 * DIA);
  assert.equal((await e.lanzar(T0 + 80 * DIA, { maxMinutos: -1 })).hechos, 0);
  assert.equal((await e.ver('juegos.json')).length, 2);
});

test('detecta logros nuevos en un juego ya completado', async () => {
  const juegos = biblioteca(), e = await preparar(juegos);
  await e.lanzar();
  juegos[1].logros.push(logro('DLC', 3, null));
  await e.lanzar(T0 + 15 * DIA);
  let dos = (await e.ver('juegos.json')).find(j => j.id === 20);
  assert.deepEqual([dos.u, dos.c, dos.w], [2, 3, { t: T0 + 15 * DIA, c: 2 }], 'queda marcado como 100 % perdido');
  await e.lanzar(T0 + 30 * DIA);
  assert.equal((await e.ver('juegos.json')).find(j => j.id === 20).w.c, 2, 'la marca se conserva');
  juegos[1].logros[2].t = T0 + 31 * DIA; juegos[1].m += 5;
  await e.lanzar(T0 + 31 * DIA + 60);
  dos = (await e.ver('juegos.json')).find(j => j.id === 20);
  assert.deepEqual([dos.u, dos.w], [3, undefined], 'y se quita al volver al 100 %');
});

test('respeta el límite, guarda lo hecho y sigue la próxima vez', async () => {
  const juegos = Array.from({ length: 10 }, (_, i) => ({ id: i + 1, n: `J${i}`, m: 10, r: T0 - 100 * DIA, logros: [logro('A', 10, null)] }));
  const e = await preparar(juegos);
  const r = await e.lanzar(T0, { maxLlamadasPorSincronizacion: 11 });
  assert.deepEqual([r.llamadas, r.hechos, r.pendientes], [11, 3, 7]);
  assert.equal((await e.lanzar(T0 + 60)).pendientes, 0);
  assert.equal((await e.ver('juegos.json')).length, 10);
});

test('el límite diario suma todas las sincronizaciones del día', async () => {
  const e = await preparar(biblioteca());
  await e.lanzar(T0, { maxLlamadasPorDia: 12 });
  const antes = e.registro.length;
  assert.equal((await e.lanzar(T0 + 60, { maxLlamadasPorDia: 12 })).llamadas, 0);
  assert.equal(e.registro.length, antes);
});

test('un juego que se queda a medias por el límite se vuelve a revisar', async () => {
  const juegos = Array.from({ length: 10 }, (_, i) => ({ id: i + 1, n: `J${i}`, m: 10, r: T0 - 100 * DIA, logros: [logro('A', 10, null)] }));
  const e = await preparar(juegos);
  await e.lanzar();
  for (const j of juegos) { j.m = 20; j.logros[0].t = T0; }
  await e.lanzar(T0 + DIA, { maxLlamadasPorSincronizacion: 10 });
  assert.equal((await e.ver('juegos.json')).filter(j => j.u === 1).length, 8);
  await e.lanzar(T0 + DIA + 60);
  assert.equal((await e.ver('juegos.json')).filter(j => j.u === 1).length, 10);
});

test('reintenta si Steam pide esperar y no filtra la clave en los errores', async () => {
  const e = await preparar(biblioteca(), { fallos: { 'IPlayerService/GetOwnedGames': [429, 503] } });
  await e.lanzar();
  assert.equal(e.registro.filter(x => x.ruta === 'IPlayerService/GetOwnedGames').length, 3);
  const g = await preparar(biblioteca(), { fallos: { 'IPlayerService/GetOwnedGames': ['red', 'red', 'red', 'red'] } });
  await assert.rejects(g.lanzar(), x => /Sin respuesta/.test(x.message) && !JSON.stringify([x.message, x.stack]).includes('SECRETA'));
});

test('avisa con claridad de clave rechazada, perfil privado y perfil inexistente', async () => {
  await assert.rejects((await preparar(biblioteca(), { fallos: { 'ISteamUser/ResolveVanityURL': [403] } })).lanzar(), /clave/);
  await assert.rejects((await preparar(biblioteca(), { privado: true })).lanzar(), /Público/);
  await assert.rejects((await preparar(biblioteca())).lanzar(T0, { perfil: 'nadie' }), /No existe/);
});

test('no borra nada si la biblioteca llega a medias, y sí respeta «excluir»', async () => {
  const juegos = biblioteca(), e = await preparar(juegos);
  await e.lanzar();
  const quitados = juegos.splice(1, 3);
  await assert.rejects(e.lanzar(T0 + DIA), /No se cambia nada/);
  assert.equal((await readdir(join(e.carpeta, 'logros'))).length, 2);
  juegos.push(...quitados);
  await e.lanzar(T0 + DIA, { excluir: [10] });
  assert.deepEqual(await readdir(join(e.carpeta, 'logros')), ['20.json']);
});

test('los datos publicados no contienen ni la clave ni el SteamID', async () => {
  const e = await preparar(biblioteca());
  await e.lanzar();
  for (const n of ['juegos.json', 'estado.json', 'actividad.json', 'logros/10.json']) {
    assert.doesNotMatch(JSON.stringify(await e.ver(n)), /SECRETA|7656119/);
  }
});

const DE_ESCRITORIO = { diasRevision: 14, maxRevisiones: 2, recordarAplazados: true, mirarPartida: true };

test('escritorio: no repite las consultas a juegos sin logros y avisa de los logros nuevos', async () => {
  const juegos = biblioteca(); let abierto = null;
  const e = await preparar(juegos, { partida: () => abierto });
  assert.deepEqual((await e.lanzar(T0, DE_ESCRITORIO)).novedades, [], 'la primera descarga no son novedades');
  assert.equal((await e.lanzar(T0 + 300, DE_ESCRITORIO)).llamadas, 3, 'perfil, biblioteca y partida');
  abierto = 10; juegos[0].logros[1].t = T0 + 500; // Steam tarda en actualizar los minutos jugados
  const r = await e.lanzar(T0 + 600, DE_ESCRITORIO);
  assert.deepEqual(r.novedades.map(n => [n.juego, n.logro.n, n.faltan]), [['Uno', 'Logro B', 1]]);
  assert.deepEqual((await e.lanzar(T0 + 900, DE_ESCRITORIO)).novedades, []);
});

test('escritorio: los repasos se reparten entre sincronizaciones y no cuentan como pendientes', async () => {
  const juegos = Array.from({ length: 6 }, (_, i) => ({ id: i + 1, n: `J${i}`, m: 10, r: T0 - 100 * DIA, logros: [logro('A', 10, null)] }));
  const e = await preparar(juegos);
  await e.lanzar(T0, DE_ESCRITORIO);
  const vueltas = [];
  for (let i = 0; i < 4; i++) { const r = await e.lanzar(T0 + 15 * DIA + i * 300, DE_ESCRITORIO); vueltas.push([r.hechos, r.pendientes]); }
  assert.deepEqual(vueltas, [[2, 0], [2, 0], [2, 0], [0, 0]]);
});

test('un juego privado se salta sin publicarlo ni nombrarlo, y desaparece si antes era público', async () => {
  const juegos = biblioteca(), e = await preparar(juegos);
  juegos[0].privado = true;
  const mensajes = [];
  await sincronizar({ config, clave: 'x', carpeta: e.carpeta, pedir: e.pedir, dormir: async () => {}, ahora: T0, registrar: m => mensajes.push(m) });
  assert.deepEqual((await e.ver('juegos.json')).map(j => j.id), [20]);
  assert.doesNotMatch(JSON.stringify([mensajes, await e.ver('estado.json'), await e.ver('actividad.json')]), /"10"|Uno|privad/);
  juegos[0].privado = false; juegos[1].privado = true; juegos[1].m += 5;
  await e.lanzar(T0 + DIA);
  assert.deepEqual((await e.ver('juegos.json')).map(j => j.id), [10]);
  assert.deepEqual(await readdir(join(e.carpeta, 'logros')), ['10.json']);
});

test('si todos los juegos son privados, avisa y no borra lo que había', async () => {
  const juegos = Array.from({ length: 15 }, (_, i) => ({ id: i + 1, n: `J${i}`, m: 10, r: T0 - 100 * DIA, logros: [logro('A', 10, null)] }));
  const e = await preparar(juegos);
  await e.lanzar();
  for (const j of juegos) j.privado = true;
  await assert.rejects(e.lanzar(T0 + 4 * DIA), /privacidad de tu perfil/);
  assert.equal((await readdir(join(e.carpeta, 'logros'))).length, 15);
});

test('un logro común pendiente cuesta menos que uno raro', () => {
  assert.ok(esfuerzo([40], 80) < esfuerzo([1], 80));
  assert.ok(esfuerzo([40], 80) < esfuerzo([40, 40], 80));
  assert.ok(esfuerzo([2, 2, 2], 80) < esfuerzo([0.1], 80), 'tres poco comunes antes que uno rarísimo');
  assert.equal(esfuerzo([], 80), 0);
});

test('avisa cuando un juego completado recibe logros nuevos', async () => {
  const juegos = biblioteca(), e = await preparar(juegos);
  await e.lanzar();
  juegos[1].logros.push(logro('DLC1', 3, null), logro('DLC2', 2, null));
  const r = await e.lanzar(T0 + 15 * DIA);
  assert.deepEqual(r.novedades, [{ perdido: true, id: 20, juego: 'Dos', nuevos: 2 }]);
  assert.deepEqual((await e.lanzar(T0 + 30 * DIA)).novedades, []);
});

test('los juegos devueltos se añaden con «juegosExtra»', async () => {
  const juegos = [...biblioteca(), { id: 50, n: 'Devuelto', ajeno: true, logros: [logro('A', 30, T0 - DIA), logro('B', 10, null)] }], e = await preparar(juegos);
  await e.lanzar(T0, { juegosExtra: [50] });
  const x = (await e.ver('juegos.json')).find(j => j.id === 50);
  assert.deepEqual([x.n, x.u, x.c, x.m, x.x], ['Devuelto', 1, 2, null, 1]);
});

test('estadísticas: días, rachas, completados y evolución de la media', async () => {
  const e = await preparar(biblioteca());
  await e.lanzar();
  const s = await e.ver('estadisticas.json');
  assert.equal(Object.values(s.dias).reduce((a, b) => a + b), 3);
  const anos = Object.values(s.anos);
  assert.equal(anos.reduce((n, a) => n + a.total, 0), 3);
  assert.deepEqual(anos.flatMap(a => a.completados.map(c => c[0])), [20]);
  const [, media, completos, logros] = s.evolucion.at(-1);
  assert.deepEqual([media, completos, logros], [66.67, 1, 3], 'un juego a 1/3 y otro a 2/2');
  assert.deepEqual(rachas({ '2026-02-27': 1, '2026-02-28': 3, '2026-03-01': 1, '2026-03-05': 2 }), { mejor: { n: 3, desde: '2026-02-27', hasta: '2026-03-01' }, ultima: { n: 1, desde: '2026-03-05', hasta: '2026-03-05' } });
});

test('buscador y tarjeta de amigo, sin datos privados', async () => {
  const e = await preparar(biblioteca());
  await e.lanzar();
  assert.deepEqual((await e.ver('buscador.json'))[0], [10, [['Logro A', 'Haz A', 80, 1], ['Logro B', 'Haz B', 40.3, 0], ['Logro C', '', 1.2, 0]]]);
  const t = await e.ver('tarjeta.json');
  assert.deepEqual(t.juegos.map(j => [j[0], j[2], j[3], Buffer.from(j[5], 'base64')[0]]), [[10, 1, 3, 0b001], [20, 2, 2, 0b11]]);
  assert.doesNotMatch(JSON.stringify(t), /SECRETA|7656119/);
});

test('horas: usa IGDB si hay cuenta y, si falla, sigue con la estimación propia', async () => {
  const peticiones = [];
  const pedir = async (url, o) => {
    const u = String(url); peticiones.push([u, String(o.body)]);
    if (u.includes('oauth2')) return new Response(JSON.stringify(/client_secret=malo/.test(String(o.body)) ? {} : { access_token: 'FICHA' }), { status: /client_secret=malo/.test(String(o.body)) ? 403 : 200 });
    assert.equal(o.headers.Authorization, 'Bearer FICHA');
    return new Response(JSON.stringify(u.endsWith('external_games') ? [{ game: 900, uid: '10' }, { game: 901, uid: '10' }] : [{ game_id: 900, completely: 36000, count: 12 }, { game_id: 901, completely: 7200, count: 2 }]));
  };
  const h = await horasDeIgdb({ id: 'i', secreto: 's', juegos: [10, 20], pedir, dormir: async () => {}, ahora: T0 });
  assert.deepEqual(h, { 10: { t: T0, h: 10, k: 12 }, 20: { t: T0 } });
  peticiones.length = 0;
  await horasDeIgdb({ id: 'i', secreto: 's', juegos: [10, 20], guardadas: h, pedir, dormir: async () => {}, ahora: T0 + DIA });
  assert.equal(peticiones.length, 0, 'no repite lo que ya tiene');
  const e = await preparar(biblioteca());
  await sincronizar({ config, clave: 'x', carpeta: e.carpeta, pedir: e.pedir, dormir: async () => {}, ahora: T0, registrar: () => {}, igdb: { id: 'i', secreto: 'malo', pedir, dormir: async () => {} } });
  assert.match((await e.ver('estado.json')).avisoHoras, /rechazado/);
  assert.ok((await e.ver('juegos.json'))[0].h > 0);
});

test('recalcular da el mismo resultado que sincronizar, sin llamar a Steam', async () => {
  const e = await preparar(biblioteca());
  await e.lanzar();
  const nombres = ['juegos.json', 'actividad.json', 'estadisticas.json', 'buscador.json', 'tarjeta.json'], antes = await Promise.all(nombres.map(e.ver)), n = e.registro.length;
  await recalcular({ carpeta: e.carpeta, config, ahora: T0 });
  assert.deepEqual(await Promise.all(nombres.map(e.ver)), antes);
  assert.equal(e.registro.length, n);
});
