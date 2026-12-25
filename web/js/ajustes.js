// Ajustes, conexión con Steam (app de Windows) y datos, privacidad y condiciones.
import { $, borrarMio, cargarDatos, D, esc, hayMio, num, pc, plural } from './nucleo.js?v=dev';
import { activarCompartir, ENLACE_APP, htmlCompartir, pintarQr, WEB } from './compartir.js?v=dev';
import { AQUI, instalada, iphone, pasosIphone, tactil } from './movil.js?v=dev';

export const S = { hayClave: true, situacion: { fase: 'reposo' }, act: null }; // estado de la app de Windows
const enPages = /^([\w-]+)\.github\.io$/.exec(location.hostname);
const repo = enPages ? `https://github.com/${enPages[1]}/${location.pathname.split('/')[1]}` : null;
const casilla = (id, si, texto, ayuda = '') => `<label class="casilla"><input type="checkbox" id="${id}" ${si ? 'checked' : ''}><span>${texto}${ayuda ? `<small>${ayuda}</small>` : ''}</span></label>`;

// ---------- Ajustes ----------
export async function vistaAjustes() {
  if (pc) return ajustesPc();
  const hayApp = await fetch('descarga/latest.yml', { cache: 'no-cache' }).then(async r => r.ok ? /version: (.+)/.exec(await r.text())?.[1] : null).catch(() => null);
  return main => {
    main.innerHTML = `<div class="ancho"><div class="pagina prosa ajustes"><h1>Ajustes</h1>${instalada() ? '' : htmlMovil()}${htmlCompartir()}
      ${hayApp && !tactil ? `<h2>App para Windows</h2><p>Se sincroniza con Steam al momento, avisa de cada logro y tiene modo partida. Cada persona usa su propia cuenta y su propia clave de Steam.</p><div class="botones"><a class="boton fuerte" href="${ENLACE_APP}">Descargar la versión ${esc(hayApp)}</a></div><p class="ayuda">Windows avisará de que no conoce al editor, porque la app no lleva firma de pago: «Más información» y «Ejecutar de todas formas».</p>` : ''}
      ${hayMio() ? `<h2>Borrar lo tuyo</h2><p>Quita lo guardado ${AQUI}: tu plan, tus notas, tus horas y tus metas.</p><div class="botones"><button type="button" class="boton" id="olvidar">Borrar lo guardado aquí</button></div>` : ''}</div></div>`;
    activarCompartir(main); activarOlvidar(main); activarMovil(main);
  };
}
// En el iPhone, los pasos; en un ordenador, el código para abrirla en el móvil.
const htmlMovil = () => iphone ? `<h2>Ponerla como app</h2>${pasosIphone}<p class="ayuda">La app y Safari guardan sus cosas por separado. Para pasar tu plan y tus notas de uno a otro, usa el enlace de aquí abajo.</p>`
  : tactil ? '' : `<h2>En el iPhone</h2><p>Abre la web en el móvil con este código y añádela a la pantalla de inicio: se abre como una app, a pantalla completa y también sin conexión.</p><div class="en-movil"><div id="qr-web"></div>${pasosIphone}</div>`;
const activarMovil = main => { const q = $('#qr-web', main); if (q) pintarQr(q, WEB); };
const activarOlvidar = main => { const b = $('#olvidar', main); if (b) b.onclick = () => { if (b.dataset.seguro) { borrarMio(); b.replaceWith('Borrado.'); } else { b.dataset.seguro = 1; b.textContent = 'Pulsa otra vez para borrarlo'; } }; };

async function ajustesPc() {
  Object.assign(S, await pc.inicio());
  const a = S, conectada = a.hayClave;
  if (!/ajustes/.test(location.hash) && conectada) return vistaDescargando();
  return main => {
    main.innerHTML = `<div class="ancho"><div class="pagina prosa ajustes"><h1>${conectada ? 'Ajustes' : 'Conecta tu cuenta de Steam'}</h1>
      ${conectada ? '<h2>Tu cuenta</h2>' : `<ol><li>En tu perfil de Steam, pon «Detalles de los juegos» en <strong>Público</strong> (Editar perfil, Privacidad).</li>
        <li>Copia tu clave de <a href="https://steamcommunity.com/dev/apikey" target="_blank" rel="noopener">steamcommunity.com/dev/apikey</a>. Es personal: usa la tuya y no se la des a nadie.</li>
        <li>Pégala aquí. Se guarda cifrada en este PC y solo se envía a Steam.</li></ol>`}
      <form class="formulario" autocomplete="off">
        <label>Tu perfil de Steam<input name="perfil" value="${esc(a.perfil)}" spellcheck="false" placeholder="steamcommunity.com/id/tu-nombre" required></label>
        <label>Clave de la Steam Web API<input name="clave" type="password" placeholder="${conectada ? 'Guardada. Escribe otra para cambiarla' : '32 letras y números'}" spellcheck="false" ${conectada ? '' : 'required'}></label>
        <p class="ayuda">El perfil es la dirección de tu página de Steam o su parte final.${a.perfil ? ' Si pones otro, se borran los datos de este PC y se descarga su biblioteca desde cero.' : ''}</p>
        <p class="respuesta" role="alert" hidden></p>
        <div class="botones"><button class="boton fuerte">${conectada ? 'Guardar' : 'Conectar'}</button>${conectada ? '<button type="button" class="boton" id="quitar">Borrar la clave de este PC</button>' : ''}</div>
      </form>
      ${conectada ? `<h2>Avisos y segundo plano</h2>
      ${casilla('avisos', a.avisos, 'Avisarme en Windows', 'Al conseguir un logro, al completar un juego y cuando uno completado reciba logros nuevos.')}
      ${casilla('segundoPlano', a.segundoPlano, 'Seguir junto al reloj al cerrar la ventana', 'Así sigue avisando. Para cerrarla del todo, clic derecho en su icono y «Salir».')}
      ${casilla('arrancar', a.arrancar, 'Abrirse con Windows', 'Arranca oculta, junto al reloj.')}
      <h2>Imágenes</h2><p>Las carátulas e iconos que ves se guardan en el PC para que carguen al momento y se vean sin conexión. Ahora ocupan <span id="ocupan">${num(a.imagenes.mb, 1)} MB</span>.</p>
      <div class="botones"><button type="button" class="boton" id="bajar">Guardar las de todos mis juegos</button><button type="button" class="boton" id="vaciar">Borrar las guardadas</button></div>
      ${htmlMovil()}
      ${htmlCompartir()}
      <h2>Horas para el 100 %</h2><p>La app las calcula con el tiempo que te llevaron tus juegos completados y con lo raros que son los logros. Aciertan a medias: la mitad de las veces se quedan entre la mitad y el doble.</p>
      <details ${a.igdb ? 'open' : ''}><summary>Usar las horas medias de IGDB (opcional)</summary><p>IGDB, de Twitch, tiene las horas que tarda la gente en completar muchos juegos. Es gratis para uso personal: crea una aplicación en <a href="https://dev.twitch.tv/console/apps" target="_blank" rel="noopener">dev.twitch.tv</a> y pega aquí sus dos códigos. IGDB solo recibe los números de tus juegos.</p>
        <form class="formulario" id="igdb" autocomplete="off"><label>Client ID<input name="id" spellcheck="false" placeholder="${a.igdb ? 'Guardado' : ''}" required></label><label>Client Secret<input name="secreto" type="password" spellcheck="false" placeholder="${a.igdb ? 'Guardado' : ''}" required></label><p class="respuesta" role="alert" ${D.estado?.avisoHoras ? '' : 'hidden'}>${esc(D.estado?.avisoHoras ?? '')}</p><div class="botones"><button class="boton">Guardar</button>${a.igdb ? '<button type="button" class="boton" id="sin-igdb">Dejar de usarlo</button>' : ''}</div></form></details>
      <h2>Atajos de teclado</h2>
      <p><kbd>Ctrl</kbd> <kbd>K</kbd> buscar, <kbd>F5</kbd> actualizar, <kbd>F11</kbd> pantalla completa, <kbd>Ctrl</kbd> <kbd>+</kbd> y <kbd>Ctrl</kbd> <kbd>−</kbd> cambiar el tamaño, <kbd>Ctrl</kbd> <kbd>0</kbd> tamaño normal.</p>
      <h2>Versión</h2><p id="version"></p>` : ''}</div></div>`;
    const form = $('form', main), resp = $('.respuesta', main), boton = $('form .fuerte', main);
    const decir = (texto, mal) => { resp.hidden = !texto; resp.textContent = texto; resp.classList.toggle('mal', mal); };
    form.onsubmit = async e => {
      e.preventDefault();
      const texto = boton.textContent; boton.disabled = true; boton.textContent = 'Comprobando'; decir('');
      const r = await pc.conectar(form.clave.value, form.perfil.value).catch(() => ({ error: 'No se ha podido guardar. Prueba otra vez.' }));
      boton.disabled = false; boton.textContent = texto;
      if (r.error) { decir(r.error, true); form[r.campo ?? 'clave'].focus(); return; }
      form.clave.value = ''; S.hayClave = true;
      if (r.otro) try { localStorage.removeItem('cazador-completados'); } catch { /* sin almacenamiento */ }
      await cargarDatos();
      if (!conectada || !D.juegos.length) { if (/^#?\/?$/.test(location.hash)) dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = '#/'; } else decir(`Guardado. Steam ha encontrado ${plural(r.juegos, 'juego', 'juegos')} en ese perfil.`, false);
    };
    if (!conectada) return;
    $('#quitar', main).onclick = async () => { await pc.borrarClave(); S.hayClave = false; dispatchEvent(new HashChangeEvent('hashchange')); };
    for (const k of ['avisos', 'segundoPlano', 'arrancar']) $(`#${k}`, main).onchange = e => pc.ajustar(k, e.target.checked);
    $('#vaciar', main).onclick = async () => { await pc.vaciarImagenes(); $('#ocupan', main).textContent = '0 MB'; };
    const bajar = $('#bajar', main);
    bajar.onclick = async () => {
      bajar.disabled = true;
      const quitar = pc.alBajar(({ hechas, total, mb }) => { bajar.textContent = `${num(hechas)} de ${num(total)}`; const o = $('#ocupan', main); if (o) o.textContent = `${num(mb, 1)} MB`; });
      const r = await pc.bajarImagenes(D.juegos.map(j => j.id), D.juegos.filter(j => j.u > 0).map(j => j.id)).catch(() => null); quitar();
      bajar.disabled = false; bajar.textContent = r && !r.cortado ? 'Guardadas' : 'Se ha cortado la conexión. Seguir';
    };
    activarCompartir(main); activarMovil(main);
    const f2 = $('#igdb', main), r2 = $('.respuesta', f2);
    f2.onsubmit = async e => { e.preventDefault(); const b = $('button', f2); b.disabled = true; b.textContent = 'Comprobando'; const r = await pc.igdb(f2.id.value, f2.secreto.value).catch(() => ({ error: 'No se ha podido guardar.' })); b.disabled = false; b.textContent = 'Guardar'; r2.hidden = false; r2.textContent = r.error ?? 'Guardado. Las horas se actualizan en la próxima sincronización, que empieza ahora.'; r2.classList.toggle('mal', Boolean(r.error)); if (!r.error) { f2.reset(); D.estado && delete D.estado.avisoHoras; } };
    const sin = $('#sin-igdb', main); if (sin) sin.onclick = async () => { await pc.igdb(null, null); dispatchEvent(new HashChangeEvent('hashchange')); };
    pintarVersion();
  };
}
export function pintarVersion() {
  const p = $('#version'); if (!p) return;
  const u = S.act;
  p.innerHTML = `Tienes la ${esc(S.version)}. ${!u || u.fase === 'al-dia' ? 'Las versiones nuevas se descargan solas y se instalan al cerrar la app.' : u.fase === 'bajando' ? `Descargando la ${esc(u.version)}${u.por ? `, ${Math.round(u.por)} %` : ''}.` : u.fase === 'lista' ? `La ${esc(u.version)} está lista. <button type="button" class="boton" id="instalar">Reiniciar y actualizar</button>` : 'No se ha podido comprobar si hay otra versión. Se volverá a intentar.'}`;
  const b = $('#instalar', p); if (b) b.onclick = () => pc.instalar();
}
export function vistaDescargando() {
  return main => {
    main.innerHTML = '<section class="pagina ancho"><h1>Descargando tu biblioteca</h1><p class="entrada">Es solo la primera vez. Con muchos juegos puede tardar media hora; puedes minimizar la app mientras tanto.</p><div class="descarga"><div class="barra"><i style="width:0"></i></div><p></p></div></section>';
    pintarDescarga();
  };
}
export function pintarDescarga() {
  const d = $('.descarga'), s = S.situacion; if (!d) return;
  $('i', d).style.width = s.total ? `${s.hechos / s.total * 100}%` : '0';
  $('p', d).textContent = s.fase === 'error' ? s.mensaje : s.total ? `${num(s.hechos)} de ${plural(s.total, 'juego revisado', 'juegos revisados')}` : 'Preguntando a Steam';
}
export function vistaSinDatos() {
  if (pc) return ajustesPc();
  return main => {
    main.innerHTML = `<div class="ancho"><div class="pagina prosa"><h1>Falta la primera sincronización</h1><p>La web está publicada, pero aún no ha descargado nada de Steam.</p>
      <ol><li>En tu perfil de Steam, pon «Detalles de los juegos» en <strong>Público</strong> (Editar perfil, Privacidad).</li>
      <li>Consigue tu clave en <a href="https://steamcommunity.com/dev/apikey" target="_blank" rel="noopener">steamcommunity.com/dev/apikey</a>.</li>
      <li>Guárdala en ${repo ? `<a href="${repo}/settings/secrets/actions" target="_blank" rel="noopener">los secretos del repositorio</a>` : 'los secretos del repositorio (Settings, Secrets and variables, Actions)'} con el nombre <code>STEAM_API_KEY</code>.</li>
      <li>${repo ? `Abre <a href="${repo}/actions/workflows/sincronizar.yml" target="_blank" rel="noopener">la tarea de sincronización</a>` : 'Abre la pestaña Actions'} y pulsa «Run workflow».</li></ol></div></div>`;
  };
}

// ---------- Datos, privacidad y condiciones ----------
const queDatos = quien => `<ul><li>Los juegos con logros a los que ${quien}: nombre, icono, minutos jugados y última fecha de juego.</li>
  <li>Los logros de esos juegos: nombre, descripción, icono, porcentaje global de jugadores que lo tienen, y si está conseguido y cuándo.</li>
  <li>Lo que se calcula con ellos: estadísticas por día y por año, horas aproximadas y la tarjeta para compararse con amigos.</li></ul>`;
const condiciones = que => `<h2>Condiciones</h2>
  <p>Los datos proceden de Steam, a través de la Steam Web API, y su uso está sujeto a las <a href="https://steamcommunity.com/dev/apiterms" target="_blank" rel="noopener">condiciones de Valve</a>. Esta ${que} no está afiliada a Valve ni respaldada por ella. Steam y el logotipo de Steam son marcas de Valve Corporation. Los nombres e imágenes de los juegos son de sus propietarios. Las horas medias que lo indican son de <a href="https://www.igdb.com/" target="_blank" rel="noopener">IGDB</a>.</p>
  <p>Los datos se ofrecen «tal cual» y «según disponibilidad», sin garantía de ningún tipo, expresa o implícita, incluidas las de comerciabilidad, idoneidad para un fin concreto, exactitud, titularidad, ausencia de infracción y acceso sin interrupciones ni errores. El riesgo de usarlos es de quien los usa. En la medida que permita la ley, ni Valve, ni sus proveedores, ni el autor de esta ${que} responden de daños directos, indirectos, incidentales, especiales, consecuentes o punitivos, aunque se les haya avisado de que podían ocurrir.</p>`;
const calculos = `<h2>Cómo se calcula el esfuerzo</h2>
  <p>Cada logro pendiente suma un punto o más, según lo raro que sea dentro de su juego: si lo tiene cuatro veces menos gente que el logro más común, suma dos; si lo tiene cien veces menos, diez. Tus etiquetas también cuentan: «En línea» lo multiplica por dos, y «Perdible» y «Necesita DLC», por uno y medio. Los juegos con menos puntos salen primero.</p>
  <h2>De dónde salen las horas</h2>
  <p>De tus propios juegos completados: cuánto tardaste en cada uno y lo raro que era su logro más difícil. Es una aproximación gruesa. Si escribes tus horas en la ficha de un juego, mandan las tuyas.</p>`;
export async function vistaDatos() {
  return main => {
    main.innerHTML = `<div class="ancho"><div class="pagina prosa"><h1>Datos, privacidad y condiciones</h1>${pc ? `
      <p>Esta app consulta en Steam los juegos y logros del perfil que has puesto en <a href="#/ajustes">Ajustes</a>, con tu propia clave y solo para enseñártelos a ti. También pregunta a Steam si tienes un juego abierto, para el modo partida.</p>
      <h2>Qué se guarda y dónde</h2>${queDatos('has jugado')}
      <ul><li>Tu clave de Steam y, si los pones, los códigos de IGDB, cifrados por Windows para tu usuario. Cada uno solo se envía a su servicio.</li>
      <li>Tu plan, notas, etiquetas, horas, metas, carátulas propias y las tarjetas de amigos que añadas.</li>
      <li>Las imágenes de los juegos que ves.</li></ul>
      <p>Todo se queda en este PC. La app no tiene servidor propio, ni analítica, ni cookies. Se conecta a Steam para pedir los datos y las imágenes, a GitHub para ver si hay una versión nueva y, solo si lo activas, a IGDB. Al desinstalarla, los datos se quedan en tu carpeta de usuario; puedes borrar antes la clave en Ajustes.</p>${condiciones('app')}` : `
      <p>Esta web muestra los juegos y logros de una sola cuenta de Steam, la de ${esc(D.estado?.nombre ?? 'su dueño')}, que es quien la ha creado y quien pide esos datos. No se consulta la cuenta de nadie más y no hay inicio de sesión.</p>
      <h2>Qué datos de Steam se guardan</h2>${queDatos('ha jugado')}
      <p>Los juegos marcados como privados en Steam no se publican. No se guardan contraseñas, amigos, compras ni el identificador numérico de la cuenta.</p>
      <h2>Dónde están y cómo se borran</h2>
      <p>Los datos están en un repositorio público de GitHub y se publican con GitHub Pages. GitHub, Inc. los aloja en Estados Unidos y en los demás países donde tiene centros de datos, según su <a href="https://docs.github.com/site-policy/privacy-policies/github-general-privacy-statement" target="_blank" rel="noopener">declaración de privacidad</a>. Se actualizan solos varias veces al día. Un juego que sale de la biblioteca o que su dueño excluye deja de publicarse en la siguiente sincronización, aunque puede seguir en el historial del repositorio hasta que se borre.</p>
      <h2>Si estás de visita</h2>
      <p>La web no usa cookies ni analítica. Tu plan, notas, horas, metas, carátulas y las tarjetas que añadas para compararte se guardan solo en tu navegador, igual que una copia de las páginas, los datos y las imágenes que ves, para que abra sin conexión. Las imágenes se cargan desde los servidores de Steam y la página desde GitHub, así que ambos reciben tu dirección IP, como en cualquier web.</p>
      ${hayMio() ? '<p><button type="button" class="boton" id="olvidar">Borrar lo guardado en este navegador</button></p>' : ''}${condiciones('web')}`}
      ${calculos}${repo ? `<h2>Código y sincronización</h2><p><a href="${repo}" target="_blank" rel="noopener">Código en GitHub</a>. Si eres el dueño, puedes <a href="${repo}/actions/workflows/sincronizar.yml" target="_blank" rel="noopener">sincronizar ahora</a> con el botón «Run workflow».</p>` : ''}</div></div>`;
    activarOlvidar(main);
  };
}
