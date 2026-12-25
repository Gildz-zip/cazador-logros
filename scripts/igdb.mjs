// Horas medias para completar cada juego, de IGDB (Twitch). Gratis para uso no comercial.
// Necesita un Client ID y un Client Secret de dev.twitch.tv. Como mucho 4 peticiones por segundo.

const D = 86400;
const VIGENCIA = 90 * D; // las medias cambian despacio
const LOTE = 200;

export class ErrorIgdb extends Error {}

export async function horasDeIgdb({ id, secreto, juegos, guardadas = {}, pedir = fetch, dormir = ms => new Promise(r => setTimeout(r, ms)), ahora = Math.floor(Date.now() / 1000), base = {} }) {
  const faltan = juegos.filter(j => !(guardadas[j]?.t > ahora - VIGENCIA));
  if (!faltan.length) return guardadas;
  const ficha = await pedir(`${base.twitch ?? 'https://id.twitch.tv'}/oauth2/token`, { method: 'POST', signal: AbortSignal.timeout(20000), body: new URLSearchParams({ client_id: id, client_secret: secreto, grant_type: 'client_credentials' }) }).catch(() => null);
  if (!ficha) throw new ErrorIgdb('IGDB no responde. Se volverá a intentar.');
  if (!ficha.ok) throw new ErrorIgdb('Twitch ha rechazado el Client ID o el Client Secret.');
  const { access_token: token } = await ficha.json();

  const consultar = async (ruta, cuerpo) => {
    for (let intento = 0; intento < 3; intento++) {
      await dormir(300);
      const r = await pedir(`${base.igdb ?? 'https://api.igdb.com'}/v4/${ruta}`, { method: 'POST', signal: AbortSignal.timeout(20000), headers: { 'Client-ID': id, Authorization: `Bearer ${token}` }, body: cuerpo }).catch(() => null);
      if (r?.ok) return r.json();
      await dormir(1500 * (intento + 1));
    }
    throw new ErrorIgdb('IGDB no responde. Se volverá a intentar.');
  };

  const horas = { ...guardadas };
  for (let i = 0; i < faltan.length; i += LOTE) {
    const lote = faltan.slice(i, i + LOTE);
    const externos = await consultar('external_games', `fields game,uid; where external_game_source = 1 & uid = (${lote.map(n => `"${Number(n)}"`).join(',')}); limit 500;`);
    const deIgdb = new Map(externos.filter(x => x.game).map(x => [x.game, Number(x.uid)]));
    const tiempos = deIgdb.size ? await consultar('game_time_to_beats', `fields game_id,normally,completely,count; where game_id = (${[...deIgdb.keys()].join(',')}); limit 500;`) : [];
    for (const n of lote) horas[n] = { t: ahora };
    for (const x of tiempos) {
      const n = deIgdb.get(x.game_id);
      // Dos ediciones pueden apuntar al mismo juego de Steam: vale la que tiene más respuestas.
      if (n && x.completely > 0 && (x.count ?? 0) >= (horas[n].k ?? 0)) horas[n] = { t: ahora, h: Math.round(x.completely / 360) / 10, k: x.count ?? 0 };
    }
  }
  return horas;
}
