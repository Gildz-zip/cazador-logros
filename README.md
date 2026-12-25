# Cazador de logros

Qué logros de Steam me faltan, cuáles cuestan menos y cómo avanzo. Es una web que se sincroniza sola con mi perfil cada 6 horas y una app de Windows que lo hace al momento.

- **Inicio:** el siguiente juego que completar, tu plan, los más fáciles, lo que más sube tu media, los más raros y el mural de completados. Todo toma el color del juego elegido.
- **Biblioteca:** por carátulas, con grupos (en curso, abandonados, 100 % perdido…), filtros por horas, logros y rareza, y «Elegir uno al azar».
- **Plan:** los juegos que quieres terminar, en orden, con las horas que quedan y la fecha en que acabarías.
- **Ficha de cada juego:** pendientes del más común al más raro, con notas y etiquetas propias (a por él, perdible, en línea, DLC, imposible), horas y carátula propia.
- **Progreso:** calendario, rachas, horas y días, evolución de la media, metas y **resumen de cada año**.
- **Vitrina** con los logros más raros y **Amigos**, para compararte con quien te pase su tarjeta.
- **Buscador** de juegos y logros con <kbd>Ctrl</kbd> <kbd>K</kbd>, exportación a Excel y copia de seguridad.

## Ponerla en marcha

1. En Steam, pon **Detalles de los juegos** en **Público** (Editar perfil > Privacidad).
2. Consigue tu clave en <https://steamcommunity.com/dev/apikey>. Como dominio puedes poner `TU-USUARIO.github.io`.
3. En este repositorio, **Settings > Secrets and variables > Actions > New repository secret**. Nombre: `STEAM_API_KEY`. Valor: tu clave.
4. **Settings > Pages > Source: GitHub Actions**.
5. **Actions > Sincronizar con Steam y publicar > Run workflow**.

La primera vez tarda más (unas 3 llamadas a Steam por juego, a 4 por segundo como mucho). Si no cabe todo en una vez, guarda lo hecho y sigue en la siguiente.

## App de Windows

La misma interfaz como programa (`escritorio/`, hecho con Electron). Se sincroniza con Steam al abrirla y cada 5 minutos, y añade:

- **Modo partida:** detecta el juego abierto y enseña lo que falta, también en una ventana pequeña siempre encima.
- **Avisos** de logros nuevos, juegos completados y 100 % perdidos, con la app junto al reloj.
- **Imágenes guardadas** en el PC y uso sin conexión.
- **Actualizaciones automáticas** desde la web.

Cada persona usa su perfil y su propia clave, que se guarda cifrada por Windows en su PC. No hay ninguna clave dentro del instalador ni en este repositorio.

- **Descargarla:** en la web, Ajustes > App para Windows.
- **Publicar otra versión:** sube `version` en `package.json` y lanza Actions > App de Windows. Se crea, se prueba en un Windows real (también la actualización desde la anterior) y, si todo pasa, se deja en la rama `descarga` y se publica.
- **Desarrollo:** `npm install`, `npm run datos`, `npm run app` para abrirla y `node pruebas/app.mjs` para probarla con un Steam simulado.

## App para iPhone

Es la misma web, instalada: en Safari, Compartir > Añadir a pantalla de inicio. Se abre a pantalla completa, guarda lo que ves para usarlo sin conexión (`web/sw.js`) y tiene gestos propios (`web/js/movil.js`): tirar hacia abajo para actualizar, mantener pulsada una carátula para el menú y volver deslizando. No pregunta nada a Steam: lee los datos que la web sincroniza cada 6 horas.

Safari y la app instalada guardan el plan y las notas por separado. Se pasan con el enlace de Ajustes.

Actions > Probar en iPhone la abre en el motor de Safari y en un iPhone simulado, donde la instala. Las capturas quedan en la rama `capturas-prueba`.

## Sincronizar la web desde tu PC

Con Node 22 o superior: copia `.env.example` como `.env`, pon tu clave y ejecuta `npm run datos` (trae lo ya descargado), `npm run sincronizar` y `npm run ver`.

## Ramas

| Rama | Qué tiene |
|---|---|
| `main` | El código |
| `datos` | Los datos de Steam, en una sola confirmación que se sustituye en cada sincronización, para que el repositorio no crezca |
| `descarga` | El instalador de Windows, en trozos de menos de 100 MB |

## Horas para el 100 %

Se calculan con el tiempo de los juegos ya completados y con lo raros que son sus logros. Son orientativas: la mitad de las veces se quedan entre la mitad y el doble de lo real. Si guardas en los secretos `TWITCH_CLIENT_ID` y `TWITCH_CLIENT_SECRET` (de <https://dev.twitch.tv/console/apps>), se usan las medias de [IGDB](https://www.igdb.com/) cuando existan. Las horas que escribas en la ficha de un juego mandan sobre las dos.

## Ajustes (`config.json`)

| Ajuste | Para qué sirve |
|---|---|
| `perfil` | Final de la dirección de tu perfil (`steamcommunity.com/id/…`) o tu SteamID de 17 cifras |
| `juegosExtra` | AppID de juegos que no están en tu biblioteca pero tienen logros tuyos (devueltos, compartidos en familia…). Steam no los incluye en la lista de juegos |
| `excluir` | AppID de juegos que no quieres publicar. Los que marcas como privados en Steam no se publican; si marcas uno que ya salía, desaparece en 3 días como mucho. Ojo: esta lista también es pública |
| `maxLlamadasPorSincronizacion`, `maxLlamadasPorDia`, `pausaEntreLlamadasMs` | Límites propios, muy por debajo del de Steam (100.000 al día) |
| `maxMinutos` | Tope de tiempo de cada sincronización |

La frecuencia está en `.github/workflows/sincronizar.yml`.

## Cómo respeta las condiciones de la Steam Web API

[Condiciones de Valve](https://steamcommunity.com/dev/apiterms), resumidas:

| Condición | Qué hace esta web |
|---|---|
| Clave confidencial | Solo está en los secretos de GitHub o en `.env`. No llega al navegador, ni al repositorio, ni a los mensajes de error |
| 100.000 llamadas al día | Tope propio de 20.000 en la sincronización y 2.880 más, como mucho, en el modo partida. Solo pide lo que ha cambiado y espera cuando Steam lo indica |
| Datos de un usuario solo a petición suya | Solo se consulta la cuenta de quien pone la clave. Para compararse, cada amigo saca su tarjeta desde su propia app y la envía él |
| Política de privacidad y aviso de lo que se guarda | Página «Datos, privacidad y condiciones» |
| No aparentar relación con Valve | Aviso en todas las páginas, sin logotipo de Steam |
| Datos «tal cual», sin garantías | Aviso en la página de condiciones |
| No poner `nofollow` en los enlaces a Valve | Ningún enlace lo lleva |

No usa páginas ni servicios no documentados de Steam, y solo lee: no puede desbloquear logros.

## Pruebas

`npm run probar`. También se ejecutan antes de cada sincronización.

Códigos QR: [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator), licencia MIT. Tipografía: [Mona Sans](https://github.com/github/mona-sans), con licencia OFL (`web/fuentes/OFL.txt`).
