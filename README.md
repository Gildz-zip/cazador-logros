# Cazador de logros

Web que muestra qué logros de Steam me faltan, cuáles son más fáciles de terminar y cómo avanzo. Se sincroniza sola con mi perfil de Steam cada 6 horas.

- **Inicio:** el siguiente juego que completar a pantalla completa, los más fáciles de terminar, los últimos jugados, tus logros más raros y el mural de completados. La web toma el color del juego elegido.
- **Biblioteca:** todos los juegos por carátulas, con búsqueda, filtros y orden.
- **Ficha de cada juego:** logros pendientes del más común al más raro, los conseguidos con su fecha y enlace a las guías de Steam.
- **Progreso:** logros por mes y por año, últimos logros y últimos juegos completados.
- **Vitrina:** los 100 logros conseguidos que menos gente tiene.

## Ponerla en marcha

1. En Steam, pon **Detalles de los juegos** en **Público** (Editar perfil > Privacidad).
2. Consigue tu clave en <https://steamcommunity.com/dev/apikey>. Como dominio puedes poner `TU-USUARIO.github.io`.
3. En este repositorio, **Settings > Secrets and variables > Actions > New repository secret**. Nombre: `STEAM_API_KEY`. Valor: tu clave.
4. **Settings > Pages > Source: GitHub Actions**.
5. **Actions > Sincronizar con Steam y publicar > Run workflow**.

La primera vez tarda más (unas 3 llamadas a Steam por juego, a 4 por segundo como mucho). Si no cabe todo en una vez, guarda lo hecho y sigue en la siguiente.

## App de Windows

La misma interfaz como programa (`escritorio/`, hecho con Electron). Se sincroniza directamente con Steam al abrirla y cada 5 minutos, avisa de los logros nuevos y guarda los datos y la clave, cifrada por Windows, solo en el PC.

- **Instalador:** Actions > Instalador de Windows > Run workflow. Se crea y se prueba en un Windows real, y queda en los artefactos de la ejecución.
- **Desarrollo:** `npm install`, `npm run app` para abrirla y `node pruebas/app.mjs` para probarla con un Steam simulado.

## Sincronizar la web desde tu PC

Con Node 22 o superior: copia `.env.example` como `.env`, pon tu clave y ejecuta `npm run sincronizar` y `npm run ver`.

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
| 100.000 llamadas al día | Tope propio de 20.000. Solo pide lo que ha cambiado y espera cuando Steam lo indica |
| Datos de un usuario solo a petición suya | Solo se consulta la cuenta del dueño, que es quien pone la clave |
| Política de privacidad y aviso de lo que se guarda | Página «Datos, privacidad y condiciones» |
| No aparentar relación con Valve | Aviso en todas las páginas, sin logotipo de Steam |
| Datos «tal cual», sin garantías | Aviso en la página de condiciones |
| No poner `nofollow` en los enlaces a Valve | Ningún enlace lo lleva |

No usa páginas ni servicios no documentados de Steam, y solo lee: no puede desbloquear logros.

## Pruebas

`npm run probar`. También se ejecutan antes de cada sincronización.

Tipografía: [Mona Sans](https://github.com/github/mona-sans), con licencia OFL (`web/fuentes/OFL.txt`).
