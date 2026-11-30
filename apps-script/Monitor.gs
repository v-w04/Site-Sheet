/**
 * ============================================================
 *  MONITOR  (30-nov-2026)  ·  accion "monitor" del Web App
 * ============================================================
 *  Alimenta la pagina de monitores (docs/monitor.html): en una sola respuesta, SOLO LECTURA,
 *    - reporte: la hoja Reporte (area, pregunta, respuesta, estado, accion, actualizado)
 *    - salud:   la hoja Salud (cada proceso, cuando corrio bien, estado)
 *    - pcs:     las computadoras con extension (quien responde, quien tiene el turno)
 *    - log:     las ultimas lineas del Log (hora, nivel, etapa, mensaje; sin la columna de detalles)
 *    - resumen: cuantos hay en ✅ / ⚠️ / ❌ del Reporte
 *  Exige sesion valida (la misma del dashboard). No escribe nada ni lanza ninguna corrida.
 *  Las columnas se leen por NOMBRE de encabezado (si una cambia de lugar, sigue sirviendo).
 * ============================================================
 */

var MN_LOG_LINEAS = 80;
var MN_MAX_FILAS = 400;   // tope por hoja: la respuesta no crece sin limite

/** De {columnas, filas} a una lista de objetos { ENCABEZADO: valor } (solo los encabezados pedidos). */
function mnObjetos_(tabla, quiero) {
  var cols = (tabla && tabla.columnas) || [], filas = (tabla && tabla.filas) || [];
  var idx = {};
  quiero.forEach(function (q) { idx[q] = cols.indexOf(q); });
  var out = [];
  for (var i = 0; i < filas.length && out.length < MN_MAX_FILAS; i++) {
    var f = filas[i], o = {}, vacia = true;
    quiero.forEach(function (q) {
      var v = idx[q] >= 0 ? String(f[idx[q]] == null ? '' : f[idx[q]]) : '';
      if (v !== '') vacia = false;
      o[q] = v;
    });
    if (!vacia) out.push(o);
  }
  return out;
}

/** Cuenta el ESTADO del Reporte: ✅ ok, ⚠️ aviso, ❌ mal (lo demas, "otro"). */
function mnResumen_(filasReporte) {
  var r = { ok: 0, aviso: 0, mal: 0, otro: 0 };
  (filasReporte || []).forEach(function (f) {
    var e = String(f.ESTADO || '');
    if (e.indexOf('✅') >= 0) r.ok++;
    else if (e.indexOf('⚠') >= 0) r.aviso++;
    else if (e.indexOf('❌') >= 0) r.mal++;
    else r.otro++;
  });
  return r;
}

/** Lo que se muestra de cada computadora (solo lo necesario; nada de ids internos largos ni claves). */
function mnPcs_(resp) {
  var lista = (resp && resp.pcs) || [];
  return lista.map(function (x) {
    return { nombre: String(x.nombre || ''), activa: !!x.activa, turno: !!x.turno, visto: Number(x.visto) || 0 };
  });
}

/** Ultimas N lineas de la hoja Log, de la mas nueva a la mas vieja. Lee solo esas filas. */
function mnLeerLog_(n) {
  var h = getSpreadsheet_().getSheetByName(HOJA.LOG);
  if (!h) return [];
  var ultima = h.getLastRow(), cols = h.getLastColumn();
  if (ultima < 2 || cols < 1) return [];
  var enc = h.getRange(1, 1, 1, cols).getDisplayValues()[0];
  var iH = enc.indexOf('Hora'), iN = enc.indexOf('Nivel'), iE = enc.indexOf('Etapa'), iM = enc.indexOf('Mensaje');
  if (iH < 0 || iM < 0) return [];
  var desde = Math.max(2, ultima - n + 1);
  var datos = h.getRange(desde, 1, ultima - desde + 1, cols).getDisplayValues();
  var out = datos.map(function (f) {
    return { hora: f[iH], nivel: iN >= 0 ? f[iN] : '', etapa: iE >= 0 ? f[iE] : '', mensaje: String(f[iM] || '').slice(0, 400) };
  });
  out.reverse();
  return out;
}

/** Accion "monitor": p = {token}. La sesion ya la valido manejar_. */
function mnAtender_(p) {
  var rep = mnObjetos_(leerTabla_(RP_HOJA), RP_ENC);
  var salud = mnObjetos_(leerTabla_(SALUD.hoja), SALUD.enc);
  var pcs = [];
  try { pcs = mnPcs_(extOrdenResp_(props_(), Date.now())); } catch (e) { pcs = []; }
  var log = [];
  try { log = mnLeerLog_(MN_LOG_LINEAS); } catch (e2) { log = []; }
  return {
    ok: true,
    hora: Date.now(),
    resumen: mnResumen_(rep),
    reporte: rep,
    salud: salud,
    pcs: pcs,
    log: log
  };
}
