// Cliente mínimo de la Steam Web API pública.
// Respeta un límite propio de llamadas, espera entre peticiones y nunca escribe la clave en los mensajes.

const BASE = 'https://api.steampowered.com';
const REINTENTABLES = new Set([429, 500, 502, 503, 504]);

export class LimiteAlcanzado extends Error {}
export class NoPublico extends Error {}
export class ErrorSteam extends Error {
  constructor(mensaje, estado) { super(mensaje); this.estado = estado; }
}

export class Steam {
  constructor({ clave, limite, pausaMs = 250, pedir = fetch, dormir = ms => new Promise(r => setTimeout(r, ms)), base = BASE }) {
    Object.assign(this, { clave, limite, pausaMs, pedirHttp: pedir, dormir, base });
    this.llamadas = 0;
  }

  async #llamar(ruta, params, conClave) {
    const url = new URL(`${this.base}/${ruta}/`);
    for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
    if (conClave) url.searchParams.set('key', this.clave);
    url.searchParams.set('format', 'json');

    for (let intento = 0; ; intento++) {
      // Los reintentos también cuentan: Steam los suma al límite diario.
      if (this.llamadas >= this.limite) throw new LimiteAlcanzado('Límite propio de llamadas alcanzado');
      if (this.llamadas > 0) await this.dormir(this.pausaMs);
      this.llamadas++;

      let r;
      try {
        r = await this.pedirHttp(url, { signal: AbortSignal.timeout(20000) });
      } catch {
        // El error original puede llevar la URL con la clave, así que no se propaga.
        if (intento >= 3) throw new ErrorSteam(`Sin respuesta de Steam en ${ruta}`, 0);
        await this.dormir(2000 * 2 ** intento);
        continue;
      }
      if (REINTENTABLES.has(r.status) && intento < 3) {
        const espera = Number(r.headers.get('retry-after'));
        await this.dormir(espera > 0 ? Math.min(espera, 120) * 1000 : 2000 * 2 ** intento);
        continue;
      }
      let cuerpo = null;
      try { cuerpo = await r.json(); } catch { /* Steam responde HTML en algunos errores */ }
      return { estado: r.status, cuerpo };
    }
  }

  #exigir({ estado, cuerpo }, ruta) {
    if (estado === 401 || estado === 403) throw new ErrorSteam('Steam ha rechazado la clave.', estado);
    if (estado !== 200 || !cuerpo) throw new ErrorSteam(`Steam ha respondido ${estado} en ${ruta}`, estado);
    return cuerpo;
  }

  async idDePerfil(perfil) {
    if (/^\d{17}$/.test(perfil)) return perfil;
    const ruta = 'ISteamUser/ResolveVanityURL/v1';
    const c = this.#exigir(await this.#llamar(ruta, { vanityurl: perfil }, true), ruta);
    if (c.response?.success !== 1) throw new ErrorSteam(`No existe ningún perfil de Steam con la dirección «${perfil}»`, 404);
    return c.response.steamid;
  }

  async juegos(steamid) {
    const ruta = 'IPlayerService/GetOwnedGames/v1';
    const c = this.#exigir(await this.#llamar(ruta, { steamid, include_appinfo: 1, include_played_free_games: 1 }, true), ruta);
    if (!Array.isArray(c.response?.games)) {
      throw new ErrorSteam('Steam no devuelve tus juegos. Pon «Detalles de los juegos» en Público en la privacidad de tu perfil.', 403);
    }
    return c.response.games;
  }

  // Nombre visible del perfil y juego que está abierto ahora mismo (null si no hay ninguno).
  async jugador(steamid) {
    const { cuerpo } = await this.#llamar('ISteamUser/GetPlayerSummaries/v2', { steamids: steamid }, true);
    const p = cuerpo?.response?.players?.[0];
    return { nombre: p?.personaname ?? null, partida: Number(p?.gameid) || null, juego: p?.gameextrainfo ?? null };
  }

  // Devuelve null si el juego no tiene logros. Lanza NoPublico si el juego está marcado como privado
  // o si lo es todo el perfil: Steam contesta lo mismo en los dos casos.
  async logrosJugador(steamid, appid, idioma) {
    const ruta = 'ISteamUserStats/GetPlayerAchievements/v1';
    const { estado, cuerpo } = await this.#llamar(ruta, { steamid, appid, l: idioma }, true);
    const p = cuerpo?.playerstats;
    if (p?.success && Array.isArray(p.achievements)) return { nombre: p.gameName, logros: p.achievements };
    if (p?.success) return null;
    if (p?.error && /not public/i.test(p.error)) throw new NoPublico();
    if (p?.error && estado === 400) return null;
    this.#exigir({ estado, cuerpo: null }, ruta);
  }

  async esquema(appid, idioma) {
    const ruta = 'ISteamUserStats/GetSchemaForGame/v2';
    const c = this.#exigir(await this.#llamar(ruta, { appid, l: idioma }, true), ruta);
    return { nombre: c.game?.gameName, logros: c.game?.availableGameStats?.achievements ?? [] };
  }

  // No necesita clave. Algunos juegos no publican porcentajes: en ese caso, mapa vacío.
  async porcentajes(appid) {
    const ruta = 'ISteamUserStats/GetGlobalAchievementPercentagesForApp/v2';
    const { estado, cuerpo } = await this.#llamar(ruta, { gameid: appid }, false);
    if (estado >= 500 || estado === 429) throw new ErrorSteam(`Steam ha respondido ${estado} en ${ruta}`, estado);
    const lista = cuerpo?.achievementpercentages?.achievements ?? [];
    return new Map(lista.map(a => [a.name, Number(a.percent)]).filter(([, p]) => Number.isFinite(p)));
  }
}
