// Utilidades, datos y lo que guarda cada persona.
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const num = (n, d = 0) => n.toLocaleString('es-ES', { maximumFractionDigits: d, useGrouping: 'always' });
export const puntos = n => `+${n.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const pct = p => p == null ? 'Sin dato' : p === 0 ? '< 0,1 %' : `${num(p, 1)} %`;
export const lotiene = p => p == null ? 'no se sabe cuánta gente' : p === 0 ? 'menos del 0,1 %' : `el ${pct(p)}`; // «lo tiene el 12 % de los jugadores»
export const plural = (n, uno, varios) => `${num(n)} ${n === 1 ? uno : varios}`;
export const horas = m => m < 60 ? `${m} min` : `${num(Math.round(m / 60))} h`;
export const jugado = m => m == null ? '' : `${horas(m)} ${m < 60 ? 'jugados' : 'jugadas'}`;
export const enHoras = h => h < 1 ? 'menos de 1 h' : `${num(h, h < 10 ? 1 : 0)} h`;
export const unas = h => h < 1 ? enHoras(h) : `unas ${enHoras(h)}`;
export const fecha = t => t ? new Date(t * 1000).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Sin fecha';
export const diaLargo = d => new Date(`${d}T12:00`).toLocaleDateString('es-ES', { day: 'numeric', month: 'long' });
export const sinTildes = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const pausa = ms => new Promise(r => setTimeout(r, ms));
export const quieto = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const rem = () => parseFloat(getComputedStyle(document.documentElement).fontSize) / 16; // cuánto ha crecido la base de 16 px
export function hace(t) {
  const m = Math.max(0, Math.round((Date.now() / 1000 - t) / 60));
  if (m < 2) return 'hace un momento';
  if (m < 60) return `hace ${m} minutos`;
  const h = Math.round(m / 60);
  return h < 48 ? `hace ${plural(h, 'hora', 'horas')}` : `hace ${Math.round(h / 24)} días`;
}

// ---------- Datos ----------
export const pc = window.escritorio ?? null; // la app de Windows; en la web no existe
export const D = { estado: null, juegos: [], porId: new Map(), actividad: null, est: null, empezados: 0, partida: null };
export async function traer(ruta) {
  const r = await fetch(`datos/${ruta}`, { cache: 'no-cache' });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`Error ${r.status}`);
  return r.json();
}
let indice = null; // el buscador pesa: se pide solo al usarlo y se guarda mientras los datos sean los mismos
export const traerBuscador = () => indice ??= traer('buscador.json').then(x => x ?? []).catch(e => { indice = null; throw e; });
export async function cargarDatos() {
  const [estado, juegos, actividad, est] = await Promise.all([traer('estado.json'), traer('juegos.json'), traer('actividad.json'), traer('estadisticas.json')]);
  if (estado?.ultima !== D.estado?.ultima) indice = null;
  Object.assign(D, { estado, juegos: juegos ?? [], actividad: actividad ?? { meses: {}, recientes: [], raros: [], porJuego: [] }, est: est ?? { dias: {}, anos: {}, evolucion: [], rachas: { mejor: { n: 0 }, ultima: null } } });
  D.porId = new Map(D.juegos.map(j => [j.id, j]));
  D.empezados = D.juegos.filter(j => j.u > 0).length;
}

// ---------- Lo tuyo: se queda en este navegador o en este PC ----------
const CLAVE = 'cazador-logros';
const vacio = () => ({ fijados: [], descartados: [], horas: {}, notas: {}, extra: {}, imposibles: {}, metas: [], ritmo: 7 });
export const mio = vacio();
const leerLocal = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
export const guardarLocal = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
Object.assign(mio, leerLocal(CLAVE, {}));
export const guardarMio = () => guardarLocal(CLAVE, mio);
export { leerLocal };
export function ponerMio(nuevo) { // solo campos conocidos y con la forma esperada
  const base = vacio();
  for (const k of Object.keys(base)) if (nuevo?.[k] != null && Array.isArray(nuevo[k]) === Array.isArray(base[k]) && typeof nuevo[k] === typeof base[k]) base[k] = nuevo[k];
  base.fijados = base.fijados.filter(Number.isSafeInteger); base.descartados = base.descartados.filter(Number.isSafeInteger);
  base.horas = Object.fromEntries(Object.entries(base.horas).filter(([, h]) => Number(h) > 0).map(([k, h]) => [k, Number(h)]));
  base.metas = base.metas.filter(m => METAS[m?.tipo] && Number(m.valor) > 0).map(m => ({ tipo: m.tipo, valor: Number(m.valor) }));
  base.ritmo = Math.min(80, Math.max(1, Number(base.ritmo) || 7));
  const notas = {};
  for (const [id, x] of Object.entries(base.notas)) for (const [i, n] of Object.entries(x ?? {})) {
    const e = (Array.isArray(n?.e) ? n.e : []).filter(k => ETIQUETAS[k]), t = String(n?.t ?? '').slice(0, 1000);
    if (/^\d+$/.test(id) && (e.length || t)) (notas[id] ??= {})[i] = { e, t };
  }
  base.notas = notas;
  Object.assign(mio, base); guardarMio();
}
export const borrarMio = () => { Object.assign(mio, vacio()); try { localStorage.removeItem(CLAVE); } catch { /* sin almacenamiento */ } };
export const hayMio = () => Boolean(mio.fijados.length || mio.descartados.length || mio.metas.length || Object.keys(mio.horas).length || Object.keys(mio.notas).length);
addEventListener('storage', e => { if (e.key === CLAVE) Object.assign(mio, vacio(), leerLocal(CLAVE, {})); });

export const METAS = {
  completados: { nombre: 'Juegos completados', columna: 2, texto: v => `${num(v)} juegos completados` },
  media: { nombre: 'Media de tus juegos', columna: 1, texto: v => `Media del ${num(v, 1)} %` },
  logros: { nombre: 'Logros en total', columna: 3, texto: v => `${num(v)} logros` },
};
// Etiquetas de un logro y cuánto multiplican su esfuerzo.
export const ETIQUETAS = {
  objetivo: { nombre: 'A por él', veces: 1 },
  perdible: { nombre: 'Perdible', veces: 1.5 },
  enlinea: { nombre: 'En línea', veces: 2 },
  dlc: { nombre: 'Necesita DLC', veces: 1.5 },
  imposible: { nombre: 'Ya no se puede', veces: 1 },
};
const coste = (p, maximo) => Math.max(1, Math.sqrt((maximo || 100) / Math.max(p ?? 5, .05)));
export function anotar(f, i, cambio) {
  const suyas = mio.notas[f.id] ?? {}, n = { e: [], t: '', ...suyas[i], ...cambio };
  if (n.e.length || n.t) suyas[i] = n; else delete suyas[i];
  if (Object.keys(suyas).length) mio.notas[f.id] = suyas; else delete mio.notas[f.id];
  repasarNotas(f);
}
// Al abrir una ficha se vuelve a sumar: los logros ya conseguidos dejan de contar.
export function repasarNotas(f) {
  const suyas = mio.notas[f.id] ?? {}, maximo = Math.max(0, ...f.logros.map(l => l.p ?? 0));
  let extra = 0, imposibles = 0;
  for (const l of f.logros) if (l.t === null && suyas[l.i]) for (const e of suyas[l.i].e) { extra += coste(l.p, maximo) * (ETIQUETAS[e].veces - 1); if (e === 'imposible') imposibles++; }
  if (extra) mio.extra[f.id] = Math.round(extra * 10) / 10; else delete mio.extra[f.id];
  if (imposibles) mio.imposibles[f.id] = imposibles; else delete mio.imposibles[f.id];
  guardarMio();
}

// ---------- Preguntas sobre un juego ----------
export const completado = j => j.u === j.c;
export const avance = j => completado(j) ? 100 : Math.min(99.9, Math.floor(j.u / j.c * 1000) / 10);
export const masRaro = j => { const v = j.p.filter(p => p != null); return v.length ? v[v.length - 1] : null; };
export const fijado = j => mio.fijados.includes(j.id), descartado = j => mio.descartados.includes(j.id);
export const imposible = j => !completado(j) && mio.imposibles[j.id] > 0;
export const esfuerzo = j => j.e + (completado(j) ? 0 : mio.extra[j.id] ?? 0);
export const horasDe = j => mio.horas[j.id] ?? j.h ?? null;
// Horas que quedan. Con las tuyas, las que faltan hasta ese total; con las calculadas, la parte de esfuerzo pendiente.
export function quedan(j) {
  if (completado(j)) return 0;
  const h = horasDe(j);
  if (h == null) return null;
  return mio.horas[j.id] ? Math.max(0, h - (j.m ?? 0) / 60) : Math.max(.3, h * Math.min(1, esfuerzo(j) / (j.et || esfuerzo(j) || 1)));
}
// Puntos que subiría tu media al completarlo. Solo cuentan los juegos empezados.
export const ganancia = j => (1 - j.u / j.c) * 100 / (D.empezados || 1);
export const media = () => D.juegos.reduce((s, j) => s + (j.u ? j.u / j.c * 100 : 0), 0) / (D.empezados || 1);
export const abandonado = j => j.u > 0 && puedeSeguir(j) && (j.r ?? j.l ?? 0) < Date.now() / 1000 - 365 * 86400;
export function alternar(lista, id) {
  const otra = lista === 'fijados' ? 'descartados' : 'fijados', esta = mio[lista].includes(id);
  mio[lista] = esta ? mio[lista].filter(x => x !== id) : [...mio[lista], id];
  if (!esta) mio[otra] = mio[otra].filter(x => x !== id);
  guardarMio();
}
export const pendientesDe = f => {
  const n = mio.notas[f.id] ?? {}, peso = l => n[l.i]?.e.includes('objetivo') ? 0 : n[l.i]?.e.includes('imposible') ? 2 : 1;
  return f.logros.filter(l => l.t === null).sort((a, b) => peso(a) - peso(b) || (b.p ?? -1) - (a.p ?? -1));
};

export const puedeSeguir = j => !completado(j) && !descartado(j) && !j.x;
export const VER = {
  curso: ['En curso', j => j.u > 0 && puedeSeguir(j)],
  plan: ['En el plan', j => fijado(j) && !completado(j)],
  sinempezar: ['Sin empezar', j => j.u === 0 && puedeSeguir(j)],
  completados: ['Completados', completado],
  perdidos: ['100 % perdido', j => Boolean(j.w) && !descartado(j)],
  abandonados: ['Abandonados', abandonado],
  descartados: ['Descartados', descartado],
  fuera: ['Fuera de tu biblioteca', j => Boolean(j.x)],
  todos: ['Todos', () => true],
};
export const ORDENES = {
  esfuerzo: ['Más fáciles de terminar', (a, b) => (imposible(a) - imposible(b)) || esfuerzo(a) - esfuerzo(b) || (b.l ?? 0) - (a.l ?? 0)],
  media: ['Lo que más sube tu media', (a, b) => (imposible(a) - imposible(b)) || ganancia(b) / esfuerzo(b) - ganancia(a) / esfuerzo(a)],
  quedan: ['Menos horas restantes', (a, b) => (quedan(a) ?? 1e9) - (quedan(b) ?? 1e9)],
  pendientes: ['Menos logros pendientes', (a, b) => (a.c - a.u) - (b.c - b.u) || esfuerzo(a) - esfuerzo(b)],
  avance: ['Más cerca del 100 %', (a, b) => b.u / b.c - a.u / a.c || esfuerzo(a) - esfuerzo(b)],
  reciente: ['Último jugado', (a, b) => (b.r ?? b.l ?? 0) - (a.r ?? a.l ?? 0)],
  horas: ['Más horas jugadas', (a, b) => (b.m ?? 0) - (a.m ?? 0)],
  nombre: ['Nombre', (a, b) => a.n.localeCompare(b.n, 'es')],
};
