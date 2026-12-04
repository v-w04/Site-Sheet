/**
 * ============================================================
 *  Precios — 2 masters x 3 bandas = 6 hojas
 * ============================================================
 *
 *  masters: elemex (Electronics Mexico) y cva
 *  bandas:  minimo, normal, maximo
 *
 *  Los mismos que los botones de /precios-em (data-m y data-b).
 *
 *  SOBRE "no quiero tronar por llamadas":
 *
 *  La cuota de UrlFetch cuenta LLAMADAS, no datos. Seis combinaciones
 *  cada 15 minutos son 576 llamadas al dia de 20,000 disponibles. No
 *  hay riesgo por ahi.
 *
 *  Lo que si vale la pena cuidar es no reescribir el Sheet cuando nada
 *  cambio: escribir 6 hojas completas cada 15 minutos hace lenta la
 *  hoja, ensucia el historial y no aporta nada. Por eso se guarda una
 *  huella (SHA-256) de lo ultimo escrito y, si la respuesta es
 *  identica, se salta la escritura.
 *
 *  Si algun dia el servidor expone un endpoint ligero que devuelva
 *  solo la huella, se puede ahorrar tambien la bajada. Mientras tanto
 *  esto ya evita el 90% del trabajo inutil.
 */

/**
 * Como se le pide la tabla al site.
 *
 * Con GET, los filtros van en la URL:      ?m={master}&b={banda}
 * Con POST, van en el cuerpo como JSON.    {"master":"...","banda":"..."}
 *
 * La pagina de precios usa POST — sus rutas /precios-em/api/* contestan 405
 * a un GET, que es el servidor diciendo "existo, pero no asi".
 */
var PLANTILLA_GET_DEFAULT  = '?cat={master}&banda={banda}';

/**
 * El master se llama "cat" en este site — la respuesta trae cat:"elemex" y
 * catalogos:[2]. Se mandan tambien los alias por si acaso: un servidor ignora
 * los campos que no conoce, asi que sobran gratis. Lo que NO sale gratis es
 * omitir el nombre correcto: el servidor toma su default y te devuelve elemex
 * seis veces sin quejarse de nada.
 */
var PLANTILLA_POST_DEFAULT =
  '{"cat":"{master}","catalogo":"{master}","master":"{master}","m":"{master}",' +
  '"banda":"{banda}","b":"{banda}"}';

function metodoPrecios_() {
  return (props_().getProperty(PROP.METODO_PRE) || 'get').toLowerCase();
}

function plantillaPrecios_() {
  var guardada = props_().getProperty('PLANTILLA_PRECIOS');
  if (guardada) return guardada;
  return metodoPrecios_() === 'post' ? PLANTILLA_POST_DEFAULT : PLANTILLA_GET_DEFAULT;
}

function sustituir_(plantilla, master, banda) {
  return plantilla
    .replace(/\{master\}/g, master)
    .replace(/\{banda\}/g, banda);
}

/** Trae la tabla cruda de una combinacion. Devuelve { codigo, texto }. */
function traerPrecios_(master, banda) {
  var base = prop_(PROP.RUTA_PRE);

  if (metodoPrecios_() === 'post') {
    return fetchSitio_(base, {
      crudo: true,
      soloCookie: true, // la llave de solo lectura aun no abre este POST
      method: 'post',
      payload: sustituir_(plantillaPrecios_(), master, banda),
      contentType: 'application/json'
    });
  }

  var cola = sustituir_(plantillaPrecios_(), encodeURIComponent(master), encodeURIComponent(banda));
  if (cola.charAt(0) === '?' && base.indexOf('?') !== -1) cola = '&' + cola.slice(1);
  return fetchSitio_(base + cola, { crudo: true, soloCookie: true });
}

/* ================ DESCARGA ================ */

/** Despues de una corrida: si faltaron combinaciones, agenda preciosContinuar en 1 min (maximo PRECIOS_VUELTAS_MAX seguidas). */
function preciosSiguiente_(faltaron) {
  var p = props_();
  if (!faltaron) { p.deleteProperty('PRECIOS_FALTAN'); p.deleteProperty('PRECIOS_VUELTAS'); return; }
  var v = Number(p.getProperty('PRECIOS_VUELTAS') || 0);
  p.setProperty('PRECIOS_FALTAN', String(faltaron));
  if (v < PRECIOS_VUELTAS_MAX) {
    p.setProperty('PRECIOS_VUELTAS', String(v + 1));
    tgUnaVez_('preciosContinuar', 60 * 1000);
    logInfo_('PRECIOS', 'No alcanzo el tiempo: faltaron ' + faltaron + ' combinaciones; siguen solas en 1 min.');
  } else {
    p.deleteProperty('PRECIOS_VUELTAS');
    logWarn_('PRECIOS', 'Faltaron ' + faltaron + ' combinaciones despues de ' + PRECIOS_VUELTAS_MAX + ' vueltas extra; siguen en la proxima corrida.');
  }
}

/** Presupuesto de precios: ~4 min, para dejar aire a los 6 min de Apps Script (una combinacion tarda ~40 s). */
var PRECIOS_PRESUPUESTO_MS = 4 * 60 * 1000;

/** Si no alcanza el tiempo, lo que falta sigue SOLO en 1 min (preciosContinuar), hasta 3 vueltas seguidas. */
var PRECIOS_VUELTAS_MAX = 3;
var PRECIOS_LIMITE_ = 0;   // lo pone preciosContinuar: cuantas combinaciones faltan (0 = todas)

/** Trigger de una vez: baja solo las combinaciones que no alcanzaron en la corrida anterior. */
function preciosContinuar() {
  try { tgBorrarUnaVez_('preciosContinuar'); } catch (e) {}
  var p = props_(), faltan = Number(p.getProperty('PRECIOS_FALTAN') || 0);
  if (!faltan) return;
  PRECIOS_LIMITE_ = faltan;
  var r = descargarPrecios();
  if (r && r.estado === 'ocupado') {   // otra corrida tenia el candado: se reintenta en 2 min (cuenta como vuelta)
    var v = Number(p.getProperty('PRECIOS_VUELTAS') || 0);
    if (v < PRECIOS_VUELTAS_MAX) { p.setProperty('PRECIOS_VUELTAS', String(v + 1)); tgUnaVez_('preciosContinuar', 2 * 60 * 1000); }
  }
}

/** Todas las combinaciones. Es lo que corre el trigger. */
function descargarPrecios() {
  // 27-nov: en 44 h el activador cada hora no dejo ni una fila PRECIOS. Esta linea queda en cuanto arranca (antes del candado): si no aparece cada hora, el activador no esta disparando.
  try { logInfo_('PRECIOS', 'Precios: arranco la corrida (activador, comando o continuacion)'); flushLog_(); } catch (eA) {}
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(LOCK_ESPERA_MS)) {
    // 20-nov: antes se saltaba en silencio y los precios se quedaron 4 h sin bajar. Ahora se reintenta en 4 min (loop hasta bajarlos) y queda en el Log.
    try { tgUnaVez_('descargarPrecios', 4 * 60 * 1000); } catch (eT) {}
    try { logInfo_('PRECIOS', 'Precios: otra corrida tenia el candado; se reintenta en 4 min'); flushLog_(); } catch (eL) {}
    return { estado: 'ocupado', actualizadas: 0, sinCambio: 0, fallidas: 0, detalle: [] };
  }

  var tIni = Date.now();
  logStart_('PRECIOS', 'Descarga de precios (sesion de ' + cookieOrigenTxt_() + ')');

  var resumen = { actualizadas: 0, sinCambio: 0, fallidas: 0, detalle: [] };

  try {
    if (cuotaAgotadaHoy_()) {
      logWarn_('CUOTA', 'Cuota agotada en esta cuenta - corrida omitida');
      toast_('Cuota de UrlFetch agotada, se omite', 'PRECIOS', 8);
      return resumen;
    }

    // Cada combinacion son ~3 MB de JSON que hay que bajar, parsear y escribir.
    // Seis de golpe pueden pasarse de los 6 minutos que Apps Script permite y
    // morir a media hoja. Por eso hay presupuesto de tiempo y un cursor: se
    // hace lo que alcance y la siguiente corrida sigue donde se quedo.
    var combos = [];
    MASTERS.forEach(function (m) {
      BANDAS.forEach(function (b) { combos.push([m.id, b.id]); });
    });

    var cursor = Number(props_().getProperty('PRECIOS_CURSOR') || 0) % combos.length;
    var hechas = 0;

    var total = PRECIOS_LIMITE_ > 0 ? Math.min(PRECIOS_LIMITE_, combos.length) : combos.length;
    var faltaron = 0;
    for (var n = 0; n < total; n++) {
      if (Date.now() - tIni > PRECIOS_PRESUPUESTO_MS) {
        faltaron = total - n;
        break;
      }

      var idx = (cursor + n) % combos.length;
      var hojaN = hojaPrecios_(combos[idx][0], combos[idx][1]);

      // Avisar ANTES de empezar: bajar 3 MB tarda, y sin esto parece colgado
      toast_((n + 1) + ' de ' + combos.length + ': ' + hojaN + '...', 'PRECIOS', 30);

      var r = descargarCombinacion_(combos[idx][0], combos[idx][1]);
      hechas++;
      // Cursor despues de CADA combinacion: si Apps Script corta la corrida, la siguiente sigue aqui.
      props_().setProperty('PRECIOS_CURSOR', String((cursor + hechas) % combos.length));

      // Volcar el log en cada vuelta, no al final: asi la hoja Log se va
      // llenando mientras corre y se puede ver el avance en vivo.
      flushLog_();

      resumen.detalle.push(r);
      // Cookie caida: las demas hojas fallarian igual. Se corta aqui para dejar
      // 1 error en el Log en vez de 6 (y 6 avisos de correo repetidos).
      if (r.estado === 'error' && /Cookie de sesion EXPIRADA|COOKIE CAIDA/i.test(String(r.error))) {
        resumen.fallidas++;
        logWarn_('PRECIOS', 'Cookie caida: se corta la corrida (faltaron ' + (combos.length - n - 1) + ' hojas)');
        break;
      }
      if (r.estado === 'actualizada')       resumen.actualizadas++;
      else if (r.estado === 'sin cambio')   resumen.sinCambio++;
      else                                   resumen.fallidas++;

      Utilities.sleep(PAUSA_ENTRE_MS);
    }

    preciosSiguiente_(faltaron);

    var todoFallo = resumen.fallidas > 0 && resumen.actualizadas === 0 && resumen.sinCambio === 0;
    if (todoFallo) {
      // Sin FINISH: Salud lo ve como falla y no como 'ya salio bien'
      logErr_('PRECIOS', 'Precios FALLO: ' + resumen.fallidas + ' hojas sin actualizar', { ms: Date.now() - tIni });
    } else {
      logFinish_('PRECIOS', (resumen.fallidas > 0 ? 'Precios terminado CON ' + resumen.fallidas + ' FALLAS' : 'Precios terminado'), {
        actualizadas: resumen.actualizadas,
        sin_cambio:   resumen.sinCambio,
        fallidas:     resumen.fallidas,
        ms:           Date.now() - tIni
      });
    }

    // 30-nov: sello de la ultima corrida COMPLETA y sin fallas; lo lee preciosVigilar_ para saber si el activador por hora dejo de disparar.
    if (!todoFallo && resumen.fallidas === 0 && faltaron === 0) { try { props_().setProperty('PRECIOS_OK_MS', String(Date.now())); } catch (eO) {} }

    toast_(resumen.actualizadas + ' hojas actualizadas, ' +
           resumen.sinCambio + ' sin cambios', 'PRECIOS', 6);

    return resumen;

  } catch (e) {
    logErr_('PRECIOS', 'Error fatal', { message: e.message });
    toast_(String(e.message).split('\n')[0], 'ERROR', 15);
    throw e;
  } finally {
    flushLog_();
    lock.releaseLock();
  }
}

/**
 * Vigilante de precios (30-nov-2026). El activador por hora de descargarPrecios se ha quedado sin disparar por horas (27-nov: 44 h; 28-nov desde las 18:26 hasta que
 * ella los bajo a mano). Esto NO depende de ese activador: lo llama la corrida de inventario (que si sigue viva) y, si los precios llevan mas de PRECIOS_VIGILA_MIN
 * minutos sin una corrida completa y sin fallas, agenda descargarPrecios para dentro de 1 min (otra ejecucion, no se come el tiempo de la de inventario).
 * No insiste mas de 1 vez cada 30 min. Si faltaba el sello (primera vez), lanza una de inmediato. Devuelve true si la agendo.
 */
var PRECIOS_VIGILA_MIN = 75, PRECIOS_VIGILA_ESPERA_MIN = 30;
function preciosVigilar_() {
  var p = props_(), ahora = Date.now();
  var ok = Number(p.getProperty('PRECIOS_OK_MS') || 0);
  if (ok && ahora - ok < PRECIOS_VIGILA_MIN * 60000) return false;
  var ult = Number(p.getProperty('PRECIOS_VIGILA_MS') || 0);
  if (ult && ahora - ult < PRECIOS_VIGILA_ESPERA_MIN * 60000) return false;
  p.setProperty('PRECIOS_VIGILA_MS', String(ahora));
  var que = ok ? 'llevan ' + Math.round((ahora - ok) / 60000) + ' min sin una corrida completa' : 'no tienen sello de ultima corrida buena';
  return vigilarLanzar_('PRECIOS', 'descargarPrecios', 'los precios ' + que, function () {
    var pres = PRECIOS_PRESUPUESTO_MS;
    PRECIOS_PRESUPUESTO_MS = 150 * 1000;   // plan B corre dentro de otra ejecucion: menos tiempo, sigue donde se quedo (cursor)
    try { descargarPrecios(); } finally { PRECIOS_PRESUPUESTO_MS = pres; }
  });
}

/**
 * Lanza fn en 1 min como ejecucion aparte (activador de una vez). Si Google no deja crear el activador (tope de 20 por cuenta/proyecto, cuenta sin permiso...),
 * deja en el Log CUANTOS activadores ve esta cuenta y de que funcion (para ver cual falta o sobra) y corre planB aqui mismo, para que la corrida no se pierda.
 */
function vigilarLanzar_(etapa, fn, texto, planB) {
  var resumen = '';
  try {
    var por = {}, todos = ScriptApp.getProjectTriggers();
    todos.forEach(function (t) { var h = t.getHandlerFunction(); por[h] = (por[h] || 0) + 1; });
    resumen = ' | activadores de esta cuenta: ' + todos.length + ' (' + Object.keys(por).sort().map(function (h) { return h + ' x' + por[h]; }).join(', ') + ')';
  } catch (eT) { resumen = ' | no pude leer los activadores de esta cuenta'; }
  try {
    tgUnaVez_(fn, 60 * 1000);
    logWarn_(etapa, 'Vigilante: ' + texto + ' (su activador no disparo); lo lanzo en 1 min' + resumen);
    flushLog_();
    return true;
  } catch (e) {
    logWarn_(etapa, 'Vigilante: ' + texto + '; no pude agendar ' + fn + ' (' + String(e.message || e).split('\n')[0].slice(0, 90) + '), lo corro aqui mismo' + resumen);
    flushLog_();
    try { if (planB) planB(); } catch (eB) { try { logErr_(etapa, 'Vigilante: la corrida directa fallo: ' + String(eB.message || eB).split('\n')[0]); flushLog_(); } catch (x) {} }
    return true;
  }
}

/** Revisa precios e inventario. Lo llama una corrida que si esta viva (Walmart, cada 15 min) y tambien la de inventario. Nunca tumba a quien lo llama. */
function corridasVigilar_() {
  try { preciosVigilar_(); } catch (e1) {}
  try { if (typeof stockVigilar_ === 'function') stockVigilar_(); } catch (e2) {}
  try { if (typeof spgVigilar_ === 'function') spgVigilar_(); } catch (e3) {}   // 1-dic: avisa si el envio de las 7:00 / 12:00 / 17:00 no salio
}

function descargarCombinacion_(master, banda) {
  var hoja = hojaPrecios_(master, banda);

  try {
    // La huella incluye los encabezados: si cambiamos el mapeo de columnas,
    // la hoja se reescribe aunque el site devuelva exactamente lo mismo.
    var crudo = traerPrecios_(master, banda);
    var enlaces = leerEnlaces_();
    var huella = sha256_(crudo.texto) + '.' + sha256_(encabezadosPrecios_(master, banda).join('|')) +
                 '.' + sha256_(JSON.stringify(enlaces));

    if (huella === props_().getProperty(PROP_HUELLA + hoja)) {
      logInfo_('PRECIOS', hoja + ': sin cambios, no se reescribio');
      return { hoja: hoja, estado: 'sin cambio' };
    }

    var data = JSON.parse(crudo.texto);
    var items = encontrarLista_(data);

    // Mapeo a las 23 columnas. Si el site cambiara de forma y ya no se
    // reconocieran los campos, cae al volcado generico: mejor una hoja rara
    // que una hoja vacia.
    var filas = (items.length && (items[0].sku || items[0].clave))
      ? filasPrecios_(items, master, banda)
      : aFilas_(data, COLUMNAS_PRECIOS);

    var enl = aplicarEnlaces_(filas, enlaces);
    if (enl.aplicados || enl.sinOrigen.length) {
      logInfo_('PRECIOS', hoja + ': enlaces aplicados ' + enl.aplicados +
               (enl.sinOrigen.length ? ' | sin origen en esta hoja: ' + enl.sinOrigen.join(', ') : ''));
    }

    if (!filas.length) {
      logWarn_('PRECIOS', hoja + ': la respuesta no trajo filas, no se toco la hoja');
      return { hoja: hoja, estado: 'vacia' };
    }

    // Guarda: si viene vacio pero la hoja tiene datos, NO la borramos.
    var actuales = filasDatos_(hoja);
    if (filas.length <= 1 && actuales > 0) {
      logErr_('GUARD', hoja + ': respuesta sin datos pero la hoja tiene ' + actuales +
                       ' filas. Se aborta la escritura para no borrarla.');
      return { hoja: hoja, estado: 'abortada por guarda' };
    }

    escribirTabla_(hoja, filas);
    props_().setProperty(PROP_HUELLA + hoja, huella);

    logOk_('PRECIOS', hoja + ': ' + (filas.length - 1) + ' productos');
    return { hoja: hoja, estado: 'actualizada', filas: filas.length - 1 };

  } catch (e) {
    logErr_('PRECIOS', hoja + ' fallo: ' + e.message);
    return { hoja: hoja, estado: 'error', error: e.message };
  }
}


/* ================ ENLACES DE PRECIO ================ */

/**
 * Hoja "Enlaces": DESTINO | ORIGEN | NOTA.
 *
 * El DESTINO toma de ORIGEN los precios de Walmart Clasica y Walmart Premium,
 * en las seis hojas de precios (EM y CVA, minimo, normal y maximo). Se aplica
 * al bajar los precios del site, antes de escribir la hoja; lo demas del
 * producto (stock, peso, envio, cambio) se queda con lo propio.
 *
 * Si el ORIGEN no esta en la hoja que se esta bajando (por ejemplo, el origen
 * es EM y esta bajando CVA), ese enlace se salta en esa hoja y el destino
 * conserva su precio.
 */
var HOJA_ENLACES = 'Enlaces';

function leerEnlaces_() {
  var ss = getSpreadsheet_();
  var h = ss.getSheetByName(HOJA_ENLACES);
  if (!h) return [];                               // opcional: si no existe la hoja, no se hace nada (ya no se crea sola)
  var n = h.getLastRow();
  if (n < 2) return [];
  var v = h.getRange(2, 1, n - 1, 2).getValues();
  var out = [];
  v.forEach(function (r) {
    var d = String(r[0] || '').trim().toUpperCase();
    var o = String(r[1] || '').trim().toUpperCase();
    if (d && o && d !== o) out.push([d, o]);
  });
  return out;
}

/** Modifica `filas` en el lugar. Devuelve { aplicados, sinOrigen[] }. */
function aplicarEnlaces_(filas, enlaces) {
  var res = { aplicados: 0, sinOrigen: [] };
  if (!enlaces || !enlaces.length || filas.length < 2) return res;

  var H = filas[0];
  var iSku = H.indexOf('SKU');
  var cols = [H.indexOf('Walmart Clásica'), H.indexOf('Walmart Premium')];
  if (iSku < 0 || cols[0] < 0 || cols[1] < 0) return res;

  var pos = {};
  for (var i = 1; i < filas.length; i++) {
    pos[String(filas[i][iSku]).trim().toUpperCase()] = i;
  }

  // Los valores del origen se congelan antes de tocar nada: un enlace no
  // se encadena con otro.
  var copia = enlaces.map(function (e) {
    var dest = pos[e[0]], ori = pos[e[1]];
    if (dest === undefined || ori === undefined) {
      if (dest !== undefined) res.sinOrigen.push(e[0]);
      return null;
    }
    return [dest, cols.map(function (c) { return filas[ori][c]; })];
  });

  copia.forEach(function (x) {
    if (!x) return;
    cols.forEach(function (c, k) { filas[x[0]][c] = x[1][k]; });
    res.aplicados++;
  });
  return res;
}

/* ================ MAPEO A LAS 23 COLUMNAS ================ */

/**
 * El site manda 45 campos por producto; la tabla que tu usas tiene 23 columnas.
 * Aqui se hace la traduccion, y es el UNICO lugar donde vive: si manana quieres
 * una columna mas o menos, se toca esto y nada mas.
 *
 * Los precios por canal vienen anidados en `precios`, asi que hay que
 * aplanarlos a una columna cada uno.
 */

/**
 * Solo los canales que de verdad se usan.
 *
 * El site manda los 12, pero aquí se escriben dos. Ojo con la expectativa:
 * esto NO reduce la llamada al site — la respuesta sigue pesando ~3 MB
 * porque el servidor manda el paquete completo y no acepta pedir menos.
 * Lo que sí baja es lo que se escribe en la hoja y lo que pesa el Sheet,
 * que es donde se sentía lento.
 *
 * Para que la llamada bajara de verdad tendría que existir un parámetro en
 * /precios-em/api/lista que permita pedir solo ciertos canales.
 */
var CANALES_COLUMNAS = [
  ['Walmart Clásica',  'walmart_clasica'],
  ['Walmart Premium',  'walmart_premium']
];

/* Solo la hoja "Precios CVA Minimo" lleva una columna extra de Tienda Nube
   al final (despues de Walmart Premium). Se usa para las cotizaciones. Las
   otras 5 hojas se quedan igual. */
function llevaTiendaNube_(master, banda) {
  return master === 'cva' && banda === 'minimo';
}

function encabezadosPrecios_(master, banda) {
  var h = ['Producto', 'SKU', 'Categoría ML', 'Rango de envío', 'Envío', 'Peso kg',
           'Stock Odoo', 'Cambio de precio %', 'Precio anterior', 'Cambió el'];
  CANALES_COLUMNAS.forEach(function (c) { h.push(c[0]); });
  if (llevaTiendaNube_(master, banda)) h.push('Tienda Nube');
  return h;
}

function filasPrecios_(items, master, banda) {
  if (!items.length) return [];

  var conTN = llevaTiendaNube_(master, banda);
  var filas = [encabezadosPrecios_(master, banda)];
  var formaCambio = null;   // para reportar en el log si viene distinta a lo previsto

  items.forEach(function (it) {
    var precios = it.precios || {};
    var camb = cambioDe_(it.cambio);
    if (!formaCambio && !cambioReconocido_(it.cambio)) {
      formaCambio = JSON.stringify(it.cambio).substring(0, 200);
    }

    var fila = [
      it.nombre     || '',
      it.sku        || it.clave || '',
      it.cat_nombre || '',
      it.rango      || '',
      num_(it.envio),
      num_(it.peso),
      num_(it.stock_odoo),
      camb[0], camb[1], camb[2]
    ];

    CANALES_COLUMNAS.forEach(function (c) { fila.push(num_(precios[c[1]])); });
    if (conTN) fila.push(num_(precios.tienda_nube));

    filas.push(fila);
  });

  if (formaCambio) {
    logWarn_('PRECIOS', 'El campo cambio llego con una forma que no reconozco, ' +
                        'esas 3 columnas van a salir vacias: ' + formaCambio);
  }

  return filas;
}

/** Celda vacia en vez de 0 cuando el dato no existe: un 0 miente. */
function num_(v) {
  if (v === null || v === undefined || v === '') return '';
  var n = Number(v);
  return isNaN(n) ? v : n;
}

/**
 * `cambio` describe el ultimo cambio de precio del producto. Viene null cuando
 * no ha cambiado, y cuando si, con esta forma — confirmada contra el site:
 *
 *   {"pct": -3.62, "antes": 1389, "fecha": "2026-08-18"}
 *
 * Se aceptan tambien nombres alternos por si algun dia le mueven, pero si
 * llega algo que no reconocemos se avisa en el log en vez de escribir vacio
 * en silencio, que es como se pierden columnas sin que nadie se entere.
 */
var CAMBIO_LLAVES = {
  pct:      ['pct', 'porcentaje', 'porc', 'delta'],
  anterior: ['antes', 'anterior', 'previo', 'prev', 'old'],
  fecha:    ['fecha', 'ts', 'cuando', 'dia', 'date']
};

function cambioDe_(c) {
  if (c === null || c === undefined || c === '') return ['', '', ''];
  if (typeof c === 'number') return [c, '', ''];

  if (typeof c === 'object' && !Array.isArray(c)) {
    return [
      num_(buscarLlave_(c, CAMBIO_LLAVES.pct)),
      num_(buscarLlave_(c, CAMBIO_LLAVES.anterior)),
      buscarLlave_(c, CAMBIO_LLAVES.fecha) || ''
    ];
  }

  return [String(c), '', ''];
}

/** True si el objeto trae las tres piezas que esperamos. */
function cambioReconocido_(c) {
  if (!c || typeof c !== 'object' || Array.isArray(c)) return true;   // null y numeros son casos previstos
  var r = cambioDe_(c);
  return r[0] !== '' || r[1] !== '' || r[2] !== '';
}

function buscarLlave_(obj, candidatas) {
  for (var i = 0; i < candidatas.length; i++) {
    if (obj[candidatas[i]] !== undefined && obj[candidatas[i]] !== null) return obj[candidatas[i]];
  }
  return '';
}

/* ================ NORMALIZACION ================ */

/**
 * Convierte lo que sea que haya devuelto el sitio en una tabla con
 * encabezado en la fila 1.
 *
 * `preferidas` da el orden de las columnas conocidas. Los campos que
 * no esten en esa lista se agregan al final: si el servidor manda algo
 * nuevo, aparece en la hoja en vez de perderse en silencio.
 */
function aFilas_(data, preferidas) {
  var lista = encontrarLista_(data);
  if (!lista.length) return [];

  var vistas = [];
  lista.forEach(function (o) {
    for (var k in o) if (vistas.indexOf(k) === -1) vistas.push(k);
  });

  var orden = [];
  (preferidas || []).forEach(function (c) {
    var hit = calzar_(c, vistas);
    if (hit && orden.indexOf(hit) === -1) orden.push(hit);
  });
  vistas.forEach(function (k) { if (orden.indexOf(k) === -1) orden.push(k); });

  var filas = [orden.slice()];
  lista.forEach(function (o) {
    filas.push(orden.map(function (k) {
      var v = o[k];
      if (v === null || v === undefined) return '';
      return (typeof v === 'object') ? JSON.stringify(v) : v;
    }));
  });

  return filas;
}


/**
 * Encuentra la lista de productos dentro de la respuesta.
 *
 * /precios-em/api/lista no devuelve un arreglo pelon: devuelve un objeto con
 * la configuracion de la banda, los canales, y en algun lado la tabla. En vez
 * de adivinar el nombre de la llave, se busca el arreglo de objetos mas grande
 * de la respuesta. Si manana le cambian el nombre, esto sigue funcionando.
 */
function encontrarLista_(data) {
  if (Array.isArray(data)) return data;
  if (!data || typeof data !== 'object') return [];

  var mejor = [];

  function revisar(valor) {
    if (!Array.isArray(valor) || valor.length <= mejor.length) return;
    // Tiene que ser un arreglo de objetos: los canales o las etiquetas no cuentan
    var primero = valor[0];
    if (!primero || typeof primero !== 'object' || Array.isArray(primero)) return;
    mejor = valor;
  }

  for (var k in data) {
    revisar(data[k]);
    // Un nivel mas adentro, por si viene envuelto en algo tipo { datos: { filas: [] } }
    if (data[k] && typeof data[k] === 'object' && !Array.isArray(data[k])) {
      for (var k2 in data[k]) revisar(data[k][k2]);
    }
  }

  return mejor;
}

/** Empata "Categoría ML" con "categoria_ml", "categoriaML", etc. */
function calzar_(deseada, disponibles) {
  var objetivo = normLlave_(deseada);
  for (var i = 0; i < disponibles.length; i++) {
    if (normLlave_(disponibles[i]) === objetivo) return disponibles[i];
  }
  return null;
}

/** Baja a minusculas, quita acentos y deja solo letras y numeros. */
function normLlave_(s) {
  var t = String(s).toLowerCase();
  try { t = t.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); } catch (e) { /* runtime viejo */ }
  return t.replace(/[^a-z0-9]/g, '');
}

/* ================ ESCRITURA ================ */

/**
 * Escribe la tabla completa.
 *
 * El script NO impone formato: no congela filas, no pinta encabezados,
 * no agrupa. El formato de la hoja es tuyo y reimponerlo en cada corrida
 * borra tu trabajo.
 *
 * La unica excepcion son las columnas de SKU o codigo: van en formato
 * texto ANTES de escribir, porque sin `@` Sheets convierte el codigo a
 * numero y se come los ceros de la izquierda. Eso no es estetica.
 *
 * Se escribe primero y se limpia el sobrante despues, nunca al reves:
 * un clearContents() de golpe deja la hoja vacia si el setValues truena
 * a medias, y el downstream lee cero.
 *
 * Por ENCABEZADO (Escritura.gs, reescribirHoja_): cada columna se busca por
 * su nombre donde este; las que falten se crean al final. Las columnas que
 * TU agregues (a la derecha o en medio) no se borran ni se pisan, y solo se
 * limpian las filas sobrantes de las columnas del script. Una columna que el
 * script ya no genera (como BODEGAS al retirarla) se VACIA, no se borra.
 *
 * `filas[0]` son los encabezados. Si no trae datos (solo encabezado) no se
 * vacia la hoja, salvo opts.vacioOk (lista vacia valida, ver Stock.gs).
 */
function escribirTabla_(nombreHoja, filas, opts) {
  var h = getHoja_(nombreHoja);
  opts = opts || {};
  reescribirHoja_(h, filas[0], filas.slice(1), {
    texto: RE_COLUMNA_TEXTO,
    vacioOk: opts.vacioOk === true,
    estiloEnc: false            // el formato de la hoja es tuyo
  });
  SpreadsheetApp.flush();
}

function filasDatos_(nombreHoja) {
  var ss = getSpreadsheet_();
  var h = ss.getSheetByName(nombreHoja);
  if (!h) return 0;
  return Math.max(0, h.getLastRow() - 1);
}

function leerTabla_(nombreHoja) {
  var ss = getSpreadsheet_();
  var h = ss.getSheetByName(nombreHoja);
  if (!h) return { columnas: [], filas: [] };

  var ultima = h.getLastRow(), cols = h.getLastColumn();
  if (ultima < 2 || cols < 1) return { columnas: [], filas: [] };

  var todo = h.getRange(1, 1, ultima, cols).getDisplayValues();
  return { columnas: todo[0], filas: todo.slice(1) };
}

function sha256_(s) {
  return Utilities.base64Encode(
    Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(s), Utilities.Charset.UTF_8)
  );
}

/**
 * De "Precios CVA Maximo" a { master:'cva', banda:'maximo' }.
 * Lo usa el dashboard para refrescar SOLO la hoja que estas viendo:
 * bajar las seis son mas de un minuto de espera con la pagina congelada,
 * y casi siempre te interesa una.
 */
function comboDeHoja_(nombre) {
  var n = String(nombre || '').toLowerCase();
  if (n.indexOf('precios') !== 0) return null;

  var master = null;
  MASTERS.forEach(function (m) {
    var pista = (m.id === 'cva') ? 'cva' : 'em';
    if (n.indexOf(' ' + pista + ' ') !== -1) master = m.id;
  });

  var banda = null;
  BANDAS.forEach(function (b) { if (n.indexOf(b.id) !== -1) banda = b.id; });

  return (master && banda) ? { master: master, banda: banda } : null;
}
