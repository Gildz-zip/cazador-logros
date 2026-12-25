// Todo lo que se calcula a partir de las fichas ya descargadas, sin llamar a nadie.

const MEDIO = 5; // porcentaje que se supone cuando Steam no lo da

// Cada logro cuesta la raíz de cuántas veces menos gente lo tiene que el más común del juego (4 veces
// menos gente, 2 puntos). Comparar dentro del juego evita castigar a los que se compran y no se abren.
export const coste = (p, maximo) => Math.max(1, Math.sqrt((maximo || 100) / Math.max(p ?? MEDIO, 0.05)));
const uno = n => Math.round(n * 10) / 10;
export const esfuerzo = (porcentajes, maximo) => uno(porcentajes.reduce((s, p) => s + coste(p, maximo), 0));

export function resumir(ficha, juego, previo, ahora) {
  const pendientes = ficha.logros.filter(l => l.t === null), fechas = ficha.logros.map(l => l.t).filter(t => t > 0);
  const maximo = Math.max(0, ...ficha.logros.map(l => l.p ?? 0)), c = ficha.logros.length, u = c - pendientes.length;
  const j = {
    id: ficha.id, n: juego?.name || ficha.nombre, ico: juego?.img_icon_url || '', c, u,
    m: juego?.playtime_forever ?? null, r: juego?.rtime_last_played || null,
    f: fechas.length ? Math.min(...fechas) : null, l: fechas.length ? Math.max(...fechas) : null,
    e: esfuerzo(pendientes.map(l => l.p), maximo), et: esfuerzo(ficha.logros.map(l => l.p), maximo),
    p: pendientes.map(l => l.p).sort((a, b) => (b ?? -1) - (a ?? -1)),
  };
  if (!juego?.name) j.x = 1; // ya no está en la biblioteca
  // Estaba al 100 % y ha recibido logros nuevos: se recuerda hasta que vuelva a estarlo.
  if (u < c) { if (previo?.w) j.w = previo.w; else if (previo && previo.u === previo.c && previo.c > 0) j.w = { t: ahora, c: previo.c }; }
  return j;
}

// Horas para el 100 % según tus propios completados: recta de mínimos cuadrados, en logaritmos, sobre el
// esfuerzo total y el logro más raro. Acierta dentro del doble o la mitad más o menos una de cada dos veces.
export function modeloDeHoras(fichas, lista) {
  const datos = [];
  const rasgos = f => { const maximo = Math.max(0, ...f.logros.map(l => l.p ?? 0)), k = f.logros.map(l => coste(l.p, maximo)); return [1, Math.log(k.reduce((a, b) => a + b, 0)), Math.log(Math.max(...k))]; };
  for (const j of lista) if (j.u === j.c && j.c >= 5 && j.m > 30) datos.push([rasgos(fichas.get(j.id)), Math.log(j.m / 60)]);
  let w = [.3, .04, 1.75];
  if (datos.length >= 25) {
    const A = [0, 1, 2].map(i => [...[0, 1, 2].map(k => datos.reduce((s, [x]) => s + x[i] * x[k], 0) + (i === k ? .01 : 0)), datos.reduce((s, [x, y]) => s + x[i] * y, 0)]);
    for (let i = 0; i < 3; i++) for (let f = 0; f < 3; f++) if (f !== i) { const q = A[f][i] / A[i][i]; for (let k = i; k < 4; k++) A[f][k] -= q * A[i][k]; }
    w = A.map((f, i) => f[3] / f[i]);
  }
  return f => Math.min(300, Math.max(.5, Math.exp(rasgos(f).reduce((s, x, i) => s + x * w[i], 0))));
}

export function resumirActividad(fichas, zona) {
  const mes = new Intl.DateTimeFormat('en-CA', { timeZone: zona, year: 'numeric', month: '2-digit' });
  const meses = {}, todos = [];
  for (const f of fichas.values()) for (const l of f.logros) {
    if (l.t === null) continue;
    if (l.t > 0) { const k = mes.format(l.t * 1000).slice(0, 7); meses[k] = (meses[k] ?? 0) + 1; }
    todos.push({ g: f.id, i: l.i, n: l.n, d: l.d, ico: l.ico, p: l.p, t: l.t });
  }
  const raros = todos.filter(l => l.p != null).sort((a, b) => a.p - b.p || b.t - a.t), vistos = new Set();
  return {
    meses: Object.fromEntries(Object.entries(meses).sort()),
    recientes: todos.filter(l => l.t > 0).sort((a, b) => b.t - a.t).slice(0, 60),
    raros: raros.slice(0, 100),
    porJuego: raros.filter(l => !vistos.has(l.g) && vistos.add(l.g)).slice(0, 40), // el más raro de cada juego
  };
}

const siguiente = dia => new Date(Date.parse(dia) + 86400000).toISOString().slice(0, 10);
export function rachas(dias) {
  let mejor = { n: 0 }, actual = null;
  for (const d of Object.keys(dias).sort()) {
    actual = actual && siguiente(actual.hasta) === d ? { n: actual.n + 1, desde: actual.desde, hasta: d } : { n: 1, desde: d, hasta: d };
    if (actual.n > mejor.n) mejor = actual;
  }
  return { mejor, ultima: actual };
}

export function estadisticas(fichas, lista, zona) {
  const partes = new Intl.DateTimeFormat('en-CA', { timeZone: zona, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' });
  const dias = {}, anos = {}, eventos = [];
  const ano = k => anos[k] ??= { total: 0, horas: Array(24).fill(0), semana: Array(7).fill(0), juegos: {}, raros: [], completados: [], nuevos: 0, dorados: 0 };
  for (const f of fichas.values()) {
    const hechos = f.logros.filter(l => l.t > 0).sort((a, b) => a.t - b.t);
    for (const [i, l] of hechos.entries()) {
      const p = Object.fromEntries(partes.formatToParts(l.t * 1000).map(x => [x.type, x.value])), dia = `${p.year}-${p.month}-${p.day}`, a = ano(p.year);
      dias[dia] = (dias[dia] ?? 0) + 1;
      a.total++; a.horas[Number(p.hour)]++; a.semana[(new Date(dia).getUTCDay() + 6) % 7]++;
      a.juegos[f.id] = (a.juegos[f.id] ?? 0) + 1;
      if (i === 0) a.nuevos++;
      if (l.p != null && l.p < 10) a.dorados++;
      if (l.p != null) a.raros.push({ g: f.id, i: l.i, n: l.n, d: l.d, ico: l.ico, p: l.p, t: l.t });
      if (i === hechos.length - 1 && f.logros.every(x => x.t !== null)) a.completados.push([f.id, l.t]);
      eventos.push([`${p.year}-${p.month}`, l.t, f.id, f.logros.length]);
    }
  }
  for (const [k, a] of Object.entries(anos)) {
    const suyos = Object.fromEntries(Object.entries(dias).filter(([d]) => d.startsWith(k)));
    a.juegos = Object.entries(a.juegos).sort((x, y) => y[1] - x[1]).map(([id, n]) => [Number(id), n]);
    a.jugados = a.juegos.length;
    a.raros = a.raros.sort((x, y) => x.p - y.p || y.t - x.t).filter((l, i, t) => t.findIndex(o => o.g === l.g) === i).slice(0, 6);
    a.completados.sort((x, y) => x[1] - y[1]);
    a.mejorDia = Object.entries(suyos).sort((x, y) => y[1] - x[1])[0];
    a.racha = rachas(suyos).mejor; a.diasActivos = Object.keys(suyos).length;
  }
  // Media de cada mes, reconstruida con las fechas de los logros y el número de logros que tiene hoy cada juego.
  eventos.sort((a, b) => a[1] - b[1]);
  const hechos = new Map(), evolucion = []; let suma = 0, llenos = 0;
  for (const [i, [mes, , id, c]] of eventos.entries()) {
    const n = (hechos.get(id) ?? 0) + 1; hechos.set(id, n); suma += 1 / c; if (n === c) llenos++;
    if (eventos[i + 1]?.[0] !== mes) evolucion.push([mes, Math.round(suma / hechos.size * 10000) / 100, llenos, i + 1]);
  }
  return { dias, anos, evolucion, rachas: rachas(dias) };
}

// Nombres y descripciones de todos los logros, para buscar sin abrir cada ficha.
export const buscador = fichas => [...fichas.values()].map(f => [f.id, f.logros.map(l => [l.n, l.d, l.p, l.t === null ? 0 : 1])]);

// Lo que una persona puede dar a otra para compararse: nunca su clave ni su SteamID.
export function tarjeta(fichas, lista, nombre, ahora) {
  const juegos = lista.filter(j => j.u > 0).map(j => {
    const orden = fichas.get(j.id).logros.slice().sort((a, b) => a.i < b.i ? -1 : 1), bits = new Uint8Array(Math.ceil(orden.length / 8));
    orden.forEach((l, i) => { if (l.t !== null) bits[i >> 3] |= 1 << (i & 7); });
    return [j.id, j.n, j.u, j.c, j.m, Buffer.from(bits).toString('base64')];
  });
  return { tipo: 'cazador-de-logros/tarjeta', v: 1, nombre, fecha: ahora, juegos };
}
