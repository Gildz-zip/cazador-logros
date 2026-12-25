// Steam de mentira para las pruebas: responde con el mismo formato que la API real.
export function steamSimulado({ juegos, privado = false, fallos = {}, partida = () => null }) {
  const registro = [];
  const json = (estado, cuerpo, cabeceras = {}) => new Response(JSON.stringify(cuerpo), { status: estado, headers: cabeceras });
  const pedir = async url => {
    const q = url.searchParams, ruta = url.pathname.split('/').slice(1, 3).join('/');
    registro.push({ ruta, app: Number(q.get('appid') ?? q.get('gameid')) || null, clave: q.has('key') });
    if (fallos[ruta]?.length) { const f = fallos[ruta].shift(); if (f === 'red') throw new Error(`fallo en ${url}`); if (f) return json(f, {}, { 'retry-after': '1' }); }
    const j = juegos.find(x => x.id === registro.at(-1).app);
    switch (ruta) {
      case 'ISteamUser/ResolveVanityURL': return json(200, { response: q.get('vanityurl') === 'nadie' ? { success: 42 } : { success: 1, steamid: '76561190000000000' } });
      case 'ISteamUser/GetPlayerSummaries': return json(200, { response: { players: [{ steamid: q.get('steamids'), personaname: 'Jugador de prueba', ...(partida() && { gameid: String(partida()), gameextrainfo: juegos.find(x => x.id === partida())?.n }) }] } });
      case 'IPlayerService/GetOwnedGames': return json(200, { response: privado ? {} : { game_count: juegos.length, games: juegos.filter(x => !x.ajeno).map(x => ({ appid: x.id, name: x.n, playtime_forever: x.m, rtime_last_played: x.r, img_icon_url: 'abc', has_community_visible_stats: true })) } });
      case 'ISteamUserStats/GetPlayerAchievements':
        if (!j) return json(400, { playerstats: { error: 'Requested app has no stats', success: false } });
        if (j.privado) return json(403, { playerstats: { error: 'Profile is not public', success: false } });
        if (!j.logros) return json(400, { playerstats: { error: 'Requested app has no stats', success: false } });
        return json(200, { playerstats: { gameName: j.n, success: true, achievements: j.logros.map(l => ({ apiname: l.i, achieved: l.t ? 1 : 0, unlocktime: l.t || 0, name: l.n, description: l.o ? '' : l.d })) } });
      case 'ISteamUserStats/GetSchemaForGame':
        return json(200, { game: { gameName: j.n, availableGameStats: { achievements: j.logros.map(l => ({ name: l.i, displayName: l.n, hidden: l.o ? 1 : 0, description: l.o ? undefined : l.d, icon: `https://cdn.example/steamcommunity/public/images/apps/${j.id}/a.jpg`, icongray: `https://cdn.example/steamcommunity/public/images/apps/${j.id}/b.jpg` })) } } });
      case 'ISteamUserStats/GetGlobalAchievementPercentagesForApp':
        return json(200, { achievementpercentages: { achievements: j.logros.map(l => ({ name: l.i, percent: String(l.p) })) } }); // Steam los manda como texto
    }
    return json(404, {});
  };
  return { pedir, registro };
}
