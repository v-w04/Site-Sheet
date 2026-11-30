# Site Sheet

Baja del site de la empresa lo que hoy se consulta a mano —**inventario** y
**precios**— lo deja en un Google Sheet, y lo sirve en un dashboard con botones
de descarga.

---

## Las tres piezas

```
Cloudflare Pages              Apps Script (privado)       electronicsmexico.site
docs/ del repo           ->   /exec  (JSON)          ->   X-API-Key
(site-sheet.pages.dev)
sin secretos                  guarda la credencial        stock + precios
                              valida el password
```

Todo vive en la nube. **No necesita que ninguna computadora esté prendida.**
La credencial del site nunca baja al navegador: el dashboard habla con Apps
Script, y Apps Script es quien habla con el site.

---

## Coordenadas

| Qué | Dónde |
|---|---|
| Carpeta local | `C:\Users\CIBER\Documents\GitHub\Site Sheet` |
| Sheet | `1Yjwyyv7EF5CJ3tJ2DgGzXO7QHxyrC0aCCSj1MHL5AKY` |
| Apps Script | `1AjqRbxWquv2ZTgY2BjSLhM3H86nnCDTVicKyiJbI5_et7vPTAJ3zrHKm` |
| Web App `/exec` | `AKfycby85T2KwoDZ...` — pública, pero sin password no devuelve nada |
| Repo | pendiente de publicar |

---

## Las 8 hojas

| Hoja | Origen |
|---|---|
| `Precios EM Minimo` / `Normal` / `Maximo` | master `elemex` × las 3 bandas |
| `Precios CVA Minimo` / `Normal` / `Maximo` | master `cva` × las 3 bandas |
| `Inventario Actual` | `/stock-odoo-data` |
| `Inventario Negativo` | `/stock-odoo-negativos-data` |

Los masters y las bandas son los mismos botones de la página `/precios-em`
(`data-m` y `data-b`).

---

## Autenticación — por qué token y no cookie

**Apps Script no puede llevarse tu cookie solo.** Corre en servidores de Google,
no en tu navegador: no puede ver tu sesión, ni enterarse de cuándo haces login,
ni con permisos ni con trucos. Cualquier esquema basado en cookie termina en lo
mismo — pegarla a mano cada que vence.

La solución es el token fijo en el header `X-API-Key`, que es justo lo que ya
dejaste preparado en el script de inventario. No expira, se configura una vez, y
sirve para todas las cuentas del proyecto.

En el servidor:

```python
import secrets, os
# generar una vez:  python -c "import secrets; print(secrets.token_urlsafe(32))"
STOCK_API_KEY = os.environ["STOCK_API_KEY"]

def requiere_api_key(f):
    @wraps(f)
    def wrapper(*a, **kw):
        enviado = request.headers.get("X-API-Key", "")
        if not secrets.compare_digest(enviado, STOCK_API_KEY):
            return jsonify(ok=False, error="no autorizado"), 401
        return f(*a, **kw)
    return wrapper
```

`compare_digest` y no `==`: comparar cadenas se rinde en el primer carácter
distinto, y ese tiempo, medido, filtra el token.

La cookie sigue disponible como respaldo (menú → *Actualizar cookie*), pero el
dashboard te va a marcar en amarillo que estás en modo cookie hasta que migres.

---

## El endpoint de precios

Resuelto. `/precios-em` no tiene ruta hermana de datos como `/stock-odoo`, pero
sí una familia `/precios-em/api/*`. La que sirve:

```
POST /precios-em/api/lista
{"cat":"elemex","banda":"maximo"}
```

Dos cosas que costaron encontrarse:

**Contestan 405 a un GET.** No es un error — es "existo, pero no así". Son POST.

**El master se llama `cat`, no `master`.** Mandando `master` el servidor toma su
default (elemex) y responde **sin quejarse**. Las dos primeras pruebas salieron
distintas solo porque cambiaba la banda, y eso parecía confirmar que el filtro
servía. Por eso la verificación ya no compara hashes: compara el `cat` que
**regresa** el servidor contra el que se pidió. Con `cat` correcto: elemex 1607
productos, cva 2430.

### La respuesta

~3.1 MB. Un objeto con la configuración de la banda (`canales`, `cambio_dias`,
`tope`, contadores) y la tabla en `items`. El detector busca el arreglo de
objetos más grande en vez de confiar en el nombre de la llave, así que si algún
día le cambian el nombre, sigue funcionando.

### Las 23 columnas

Cada producto trae 45 campos. `Precios.gs → filasPrecios_()` es el único lugar
donde se traducen a tu tabla:

| Columna | Campo del site |
|---|---|
| Producto | `nombre` |
| SKU | `sku` |
| Categoría ML | `cat_nombre` |
| Rango de envío | `rango` |
| Envío | `envio` |
| Peso kg | `peso` |
| Stock Odoo | `stock_odoo` |
| Cambio de precio % / Precio anterior / Cambió el | `cambio` |
| Los 12 canales | `precios.<canal>` |
| Avisos | derivado de las banderas |

Los 12 canales vienen anidados en `precios` y se aplanan a una columna cada uno.
`Avisos` se arma de las banderas del producto: killer, nuevo, openbox,
provisional, sin costo, sin peso, sin precio, sin categoría, revisar cat, medida
rara, duplicado CVA, costo manual, comparte Odoo.

Campos que el site manda y hoy **no** se escriben, por si algún día hacen falta:
`pub` (en qué canales está publicado), `com`, `transito_odoo`, `expuesto`,
`hermanas`, `creado`, y toda la familia `costo_llegada_*`.

Cuando aparezca el primer producto con `cambio` distinto de null, el log
registra su forma exacta — ahí se afinan esas tres columnas.

## Frecuencia y cuota — el número que importa

**La cuota de UrlFetch cuenta llamadas, no datos.** Ocho hojas cada 15 minutos
son unas 768 llamadas al día, de 20,000 disponibles. No hay riesgo por ahí, y
bajar la frecuencia no compra nada.

Lo que sí evitamos es el trabajo inútil: de cada respuesta se guarda una huella
SHA-256, y si viene idéntica a la anterior **no se reescribe la hoja**. Eso
ahorra escrituras, mantiene el Sheet ágil y deja el historial limpio.

Si la cuota igual truena, no es este script: es **por cuenta de Google** y la
comparten todos tus proyectos de Apps Script. El culpable se busca en
`script.google.com/home/executions`, filtrando por hoy y ordenando por
ejecuciones. Casi siempre es un script con `UrlFetchApp.fetch` dentro de un loop
de SKUs.

---

## Seguridad — la regla del proyecto

**Ninguna credencial vive en un archivo.** Ni "solo para probar".

| Qué | Dónde | ¿Público? |
|---|---|---|
| Token del site | `PropertiesService` | nunca |
| Cookie de respaldo | `PropertiesService` | nunca |
| ID del Sheet | `PropertiesService` | nunca |
| Password del dashboard | hash SHA-256 con sal, 5,000 iteraciones | nunca |
| Token de sesión | `CacheService`, 12 h | nunca |
| URL del `/exec` | `docs/config.js` | sí, pero sin password no da datos |

No hay ningún paso de "edita la constante, corre la función y acuérdate de
borrarla". Todo se captura desde el menú del Sheet y va directo a
PropertiesService: no hay nada que se pueda olvidar de borrar.

Antes de cada commit, `_seguro.ps1` revisa el código buscando cookies de sesión,
tokens, passwords y llaves de API, y **detiene el commit** si encuentra algo. Es
una red, no un sustituto de fijarse.

El dashboard, además: sal por instalación, 5,000 iteraciones de SHA-256,
comparación en tiempo constante y bloqueo a los 5 intentos fallidos. Y una lista
blanca de hojas — con sesión válida solo se pueden leer esas 8, no cualquier
pestaña del Sheet por nombre.

---

## Los .bat — actualizar en dos clicks

| Archivo | Para qué | Cuándo |
|---|---|---|
| `0-ACTUALIZAR.bat` | baja de GitHub | antes de trabajar, si usaste otra compu |
| `1-INSTALAR-CLASP.bat` | instala clasp y autoriza Google | una sola vez |
| `2-SUBIR-A-APPSCRIPT.bat` | sube solo el backend | cambios en `.gs` |
| `3-VERIFICAR.bat` | diagnóstico del entorno | cuando algo no jala |
| `4-SUBIR-A-GITHUB.bat` | sube solo el frontend | cambios en `docs/` |
| `5-SUBIR-TODO.bat` | los dos | **el de diario** |
| `_config.bat` | usuario y repo de GitHub | editar una vez |
| `_seguro.bat` + `.ps1` | revisión anti-credenciales | lo llaman 3, 4 y 5 |
| `_publicar.js` | tras el push crea la versión nueva y actualiza el Web App (misma URL); cuenta versiones y avisa desde 150 de 200 | lo llaman 2 y 5; el id está en `_config.bat` |

ASCII puro y CRLF a propósito: CMD no lee bien los `.bat` en UTF-8, y un acento
rompe el parseo.

---

## Puesta en marcha

**1 · Backend** — `1-INSTALAR-CLASP.bat` → activar la Apps Script API en
https://script.google.com/home/usersettings → `2-SUBIR-A-APPSCRIPT.bat`

**2 · Configuración** — menú **SITE SHEET → Configuración**

1. *Configurar token API*
2. *Capturar ID del Sheet*
3. *Descubrir endpoint de precios*
4. *Password del dashboard* (mínimo 12 caracteres)
5. *Probar conexión*
6. **Triggers → Activar corridas cada 15 min**

**3 · Repo** — GitHub Desktop → *Add local repository* → esta carpeta →
*Publish*. La app web (`docs/`) se publica sola en Cloudflare Pages
(proyecto `site-sheet`, https://site-sheet.pages.dev, rama `main`, carpeta de salida `docs`, sin comando de build):
cada vez que sube el código a GitHub, Cloudflare la actualiza. Pon tu usuario y el repo en `_config.bat`.
Las notas internas viven en `notas/`, no en `docs/` (lo que está en `docs/` es público).

---

## Trampas conocidas

**Publicar versión.** Subir con clasp **no** actualiza la URL `/exec`.
*Implementar → Administrar implementaciones → ✏️ → Nueva versión*. Si no, la URL
sigue sirviendo código viejo y depuras un fantasma.

**Nueva implementación ≠ nueva versión.** La primera genera otra URL y deja la
anterior huérfana. Siempre editar la existente.

**Los triggers son de quien los instala.** `getProjectTriggers()` solo devuelve
los de tu cuenta. Los de otra persona no se pueden ver ni borrar desde el
código — por eso este proyecto arranca en Sheet y script nuevos.

**El error de cuota llega en español.** Buscar solo `invoked too many times`
hacía que no se reconociera y se reintentara tres veces en vano. Se detecta en
seis idiomas y se aborta al primer golpe: reintentar una cuota agotada es
imposible por definición.

**`followRedirects: false`.** Si la credencial no sirve, el site contesta la
página de login con código 200. Siguiendo el redirect creeríamos que todo salió
bien y escribiríamos HTML en la hoja.

**`getActiveSpreadsheet()` devuelve `null`** en triggers y web apps. Todo pasa
por `getSpreadsheet_()`, que usa `openById`.

**`const` no crea propiedad en `window`.** `config.js` usa `var` a propósito.

**Ceros a la izquierda.** Las columnas de SKU o código van en formato texto `@`
**antes** de escribir, o Sheets se los come.

**Escribir y luego limpiar el sobrante**, nunca `clearContents()` primero: si el
`setValues` truena a media, la hoja queda vacía y el downstream lee cero.

**Guarda contra vaciado.** Si el endpoint devuelve 0 items pero la hoja tiene
datos, se aborta la escritura. Un inventario no se vacía solo; eso es un
problema del endpoint.

---

## Estructura

```
Site Sheet/
├── docs/                    <- Cloudflare Pages sirve esta carpeta (site-sheet.pages.dev)
│   ├── index.html
│   ├── app.js               <- login, 8 hojas, filtro, descarga CSV
│   ├── theme.css            <- Estilo 1 · Base (tokens de diseño)
│   ├── style.css            <- solo lo propio de esta pantalla
│   └── config.js            <- URL del Web App
├── apps-script/
│   ├── Config.gs            <- constantes, sin secretos
│   ├── Setup.gs             <- menú del Sheet y captura de credenciales
│   ├── Api.gs               <- cliente del site, cuota, descubridor
│   ├── Precios.gs           <- 6 combinaciones + huella anti-reescritura
│   ├── Stock.gs             <- inventario y negativos
│   ├── Auth.gs              <- password, sesiones, freno de fuerza bruta
│   ├── WebAPI.gs            <- endpoint JSON + lista blanca de hojas
│   ├── Triggers.gs          <- corridas automáticas
│   ├── Log.gs               <- log con buffer
│   └── appsscript.json
└── *.bat
```

### Las columnas del inventario

Las dos hojas tienen forma distinta a propósito, porque los datos lo son: el
inventario actual viene **por SKU**, el negativo viene **por número de serie**.

| `Inventario Actual` | `Inventario Negativo` |
|---|---|
| SKU · Producto · Libre · Existencia · Reservado · En tránsito | SKU · Producto · Cantidad · Serie · Ubicación · Almacén |

Se quitó `BODEGAS`: el endpoint del site no manda `warehouses`, así que salía
vacía en las 1,608 filas. Una columna siempre vacía no es neutral — hace dudar
si falta el dato o falló el script. También se fue `solo_transito`, que es una
bandera interna.

Se definen en `Stock.gs → COLUMNAS_STOCK` y `COLUMNAS_NEGATIVOS`, un par por
columna: `[campo del endpoint, encabezado de la hoja]`. Si el endpoint empieza a
mandar campos nuevos, no se escriben solos — pero el `Log` lo avisa una vez, así
que ningún dato nuevo se pierde en silencio.

### La huella incluye las columnas

`huella = sha256(respuesta) + sha256(encabezados)`.

Si solo cubriera los datos, el día que cambies qué columnas se escriben la hoja
se quedaría con las viejas: el site devuelve lo mismo, la huella coincide, no se
reescribe. El bug se vería como "no pasa nada" y lo buscarías en el lugar
equivocado.

---

## Trabajar desde dos computadoras

GitHub es la fuente de verdad. Cada computadora es solo una copia de trabajo.

### Lo que viaja solo en git

- Todo `apps-script/` y `docs/`
- Los `.bat` y `_config.bat`
- **`.clasp.json`** — trae el `scriptId`, asi que al clonar clasp ya sabe a que
  proyecto apuntar. No hay que reconfigurarlo.

### Lo que NO viaja y hay que hacer una vez por computadora

- **`clasp login`** — las credenciales viven en `.clasprc.json`, en la carpeta
  de usuario, y estan en `.gitignore` a proposito.
- Node.js, git y clasp instalados.

### site-sheet.pages.dev: PIN y extension (29-nov-2026)

- **PIN de entrada**: `functions/_middleware.js` (Cloudflare Pages Functions) pide un PIN antes de servir cualquier archivo de `docs/`.
  El PIN vive en Cloudflare como secreto `APP_PIN`; lo pone `6-PIN.bat` (8 numeros al azar, se muestra una sola vez, no queda en ningun archivo).
  Sin PIN puesto la pagina queda cerrada (503). 5 fallos = espera de 15 min. Galleta firmada por 30 dias; al cambiar el PIN se cierran las sesiones.
- **Rutas abiertas a proposito** (sin datos privados): `/version.txt` y `/ext/*`.
- **Extension y actualizadores sin GitHub**: `_ext_a_docs.js` (lo corre `5-SUBIR-TODO.bat` antes de subir) deja en `docs/ext/` el manifest vigente,
  `extension-cookie-<version>.zip`, `paquete.zip` (lo baja `5-DELL.bat`), `5-DELL.bat` y `7-AUTOENCENDIDO.bat`. La extension (`REPO_RAW` en `config.js`)
  y `5-DELL.bat` (`SS_URL`) leen de `https://site-sheet.pages.dev/ext/`. Por eso el repo de GitHub puede ser privado.
  Nada de `apps-script/` ni credenciales va a `docs/ext/` (la extension no lleva claves).
- Lo que SI sigue usando el repo privado: `git clone` / `git pull` (INSTALAR-SERVIDOR.bat, 6-SERVIDOR.bat, 0-ACTUALIZAR.bat) con la cuenta v-w04 entrada una vez por PC.

### Monitor (30-nov-2026)

`docs/monitor.html` (+ `monitor.js`, `monitor.css`) es el tablero oscuro: Reporte por area con ✅/⚠️/❌, computadoras (quien responde y quien tiene el turno),
procesos (hoja Salud) y Log en vivo. Se actualiza solo cada 60 s con la accion `monitor` del Web App (`apps-script/Monitor.gs`, solo lectura, exige sesion;
usa la misma sesion que el dashboard). Se abre con el PIN y luego con la contrasena del dashboard. Prueba: `pruebas/t132.js`.

### Lo que no vive en ninguna computadora

Las Script Properties (Odoo, token del site, ID del dashboard de Walmart,
password del dashboard) viven en Google, atadas al proyecto de Apps Script.
Se capturan una sola vez desde el menu del Sheet y funcionan desde donde sea.

### Instalacion en una computadora nueva

1. Node.js LTS — https://nodejs.org
2. Git — https://git-scm.com/download/win  (o GitHub Desktop)
3. `npm install -g @google/clasp`
4. Prender la API: https://script.google.com/home/usersettings → Google Apps
   Script API: ON  (con la cuenta desde la que subes codigo)
5. `clasp login`
6. `git clone https://github.com/v-w04/Site-Sheet.git "Site Sheet"`  (el repo es privado: la primera vez GitHub pide entrar con la cuenta v-w04;
   Git Credential Manager lo recuerda despues)

### La rutina, sin excepciones

    Al EMPEZAR:   0-ACTUALIZAR.bat     (baja lo que hiciste en la otra)
    Al TERMINAR:  5-SUBIR-TODO.bat     (clasp push + commit + push)

Si te saltas el `0-ACTUALIZAR`, git va a intentar mezclar y puede haber
conflictos. El `.bat` avisa si tienes cambios locales sin subir antes de bajar.

### Una regla mas

El codigo se edita **en la carpeta**, no en el editor de Apps Script.
`clasp push --force` sobrescribe lo que este alla arriba: si editaste en el
editor web y luego corres el `.bat` desde la otra computadora, pierdes ese
cambio. El editor es para CORRER funciones y ver el log, no para escribir.
