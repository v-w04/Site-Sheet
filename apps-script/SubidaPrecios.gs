/**
 * SubidaPrecios.gs · Subida automatica de precios y killers a Walmart (la dispara la extension de Chrome).
 *
 * Flujo (24-nov-2026, ella: "yo te lo indico con un boton de la extension; si pido todo, una sola confirmacion"):
 *   1) La extension (boton Precios / Killers / Todo / Prueba) pide el archivo con la accion sub_preparar.
 *   2) El Sheet arma el archivo AL MOMENTO (inicio = ahora + WM_MIN_ADELANTO min) y lo manda en base64.
 *   3) La extension lo sube en Seller Center (Catalogo > Actualizar articulos > Actualizar con archivo > Precios) y avisa con sub_resultado.
 *   4) Si fue "Todo": la extension espera unos minutos y pide el de killers (se genera entonces, con su propio inicio).
 *
 * Fuentes (las mismas que usa ella a mano):
 *   - Precios normales: hoja EXPORTAR  -> SKU WALMART · PRECIO CARGA   (precio = PRECIO CARGA x 1.3 tachado, promo = PRECIO CARGA)
 *   - Killers:          hoja Killers activos -> SKU · Precio negociado · Fecha formato (fin, YA en UTC; no se le suman 6 h)
 * Nunca se sube sola: solo por el boton de la extension (o, mas adelante, a la hora que ella decida).
 *
 * Acciones del Web App: sub_preparar {clave, tipo:'precios'|'killers'|'prueba'}  y  sub_resultado {clave, job, tipo, resultado, detalle}.
 */

var SP_ETAPA = 'SUBIDA';
var SP_HOJA_EXPORTAR = 'EXPORTAR';
var SP_HOJA_KACT = 'Killers activos';
var SP_PRUEBA_N = 2;                 // la prueba sube solo estos killers (mismo precio que ya tienen: no cambia nada)
var SP_PROP_ULTIMA = 'SP_ULTIMA';
var SP_TIPOS = ['precios', 'killers', 'prueba'];

/** Fin de los precios normales: ultimo dia del mes SIGUIENTE a las 23:59 (hora Mexico). Hoy 24-nov -> 31-dic. */
function spFinPrecios_() {
  var h = new Date();
  var primero = new Date(h.getFullYear(), h.getMonth() + 2, 1, 0, 0, 0, 0);
  return new Date(primero.getTime() - 60 * 1000);
}

function spRedondo_(n) { return Math.round(Number(n) * 100) / 100; }

/** Fila del archivo (A..K) con el mismo formato de wmGenerarArchivo. ini/fin ya en "hora de hoja" (se suman 6 h aqui); finUtc = true si fin ya viene en UTC. */
function spFila_(sku, promo, iniMx, fin, finYaUtc) {
  return ['', '', '', sku, '', spRedondo_(promo * WM_MULT_TACHADO), 'Reemplazar todo', 'Rebaja', spRedondo_(promo),
          wmAUtc_(iniMx), finYaUtc ? fin : wmAUtc_(fin)];
}

/* ================================================================== */
/*  No enviar precio (1-dic-2026): SKU que Walmart rechaza y que no se vuelven a mandar ni en precios ni en killers.      */
/*  Hoja "No enviar precio" (SKU WALMART · MOTIVO · FECHA): la crea la primera vez con los rechazos del 1-dic.             */
/*  Para que un SKU vuelva a mandarse: borra su fila.                                                                      */
/* ================================================================== */

var SP_HOJA_NOENVIAR = 'No enviar precio';
var SP_ENC_NOENVIAR = ['SKU WALMART', 'MOTIVO', 'FECHA'];
var SP_NOENVIAR_INICIAL = [   // rechazos del reporte de errores de Walmart del 1-dic-2026 (precios)
  ['HP-35D67AA-NEG-9383-MSI', 'Walmart 1-dic: SKU y ProductId no coinciden'],
  ['AMA-53034095-NEG-4699', 'Walmart 1-dic: SKU y ProductId no coinciden'],
  ['FUJ-2K0095810-BLA-3765-MSI', 'Walmart 1-dic: SKU y ProductId no coinciden'],
  ['LOG-910007565-NEG-7548-3', 'Walmart 1-dic: SKU y ProductId no coinciden'],
  ['SYL-SYLUS-NEG-8379', 'Walmart 1-dic: SKU y ProductId no coinciden'],
  ['JBL-VFLEX2BLUAM-AZU-4952', 'Walmart 1-dic: SKU y ProductId no coinciden'],
  ['AMA-FIRETVMAX4K-NEG-7969-OB', 'Walmart 1-dic: promocion obsoleta (esta UNPUBLISHED en Bloqueados)'],
  ['ADA-AHD710P2TU31CBK-NEG-0424-CVA-MSI', 'Walmart 1-dic: error del sistema de Walmart'],
  ['ADA-AHD710P2TU31CBK-NEG-0424-CVA', 'Walmart 1-dic: error del sistema de Walmart'],
  ['ADA-AUSDH32GUICL10A1RA1-NEG-1926-CVA-MSI', 'Walmart 1-dic: error del sistema de Walmart'],
  ['ADA-AUSDH32GUICL10A1RA1-NEG-1926-CVA', 'Walmart 1-dic: error del sistema de Walmart'],
  ['KIN-DTXS64GB-NEG-8651-CVA-MSI', 'Walmart 1-dic: error del sistema de Walmart'],
  ['KIN-DTXS64GB-NEG-8651-CVA', 'Walmart 1-dic: error del sistema de Walmart'],
  ['KIN-SDCS3128GB-NEG-8453-CVA-MSI', 'Walmart 1-dic: error del sistema de Walmart'],
  ['KIN-SDCS3128GB-NEG-8453-CVA', 'Walmart 1-dic: error del sistema de Walmart'],
  ['CDP-RUPR508-NEG-0291-CVA', 'Walmart 1-dic: error del sistema de Walmart']
];

/** Mapa { sku en minusculas: true } con los SKU de una tabla leida por peTabla_ (columna SKU WALMART). Sin hoja = vacio. */
function spNoEnviarDe_(tabla) {
  var mapa = Object.create(null);
  if (!tabla) return mapa;
  var iS = peCol_(tabla, ['SKU WALMART']);
  if (iS < 0) return mapa;
  tabla.filas.forEach(function (f) { var k = String(f[iS] == null ? '' : f[iS]).trim().toLowerCase(); if (k) mapa[k] = true; });
  return mapa;
}

/** Crea la hoja la primera vez (con los rechazos del 1-dic). Si ya existe, no se toca: tu lista manda. */
function spNoEnviarAsegurar_() {
  if (vdLibro_().getSheetByName(SP_HOJA_NOENVIAR)) return false;
  var h = vdHoja_(SP_HOJA_NOENVIAR);
  if (h.getLastRow() < 1) {
    h.getRange(1, 1, 1, SP_ENC_NOENVIAR.length).setValues([SP_ENC_NOENVIAR]);
    h.getRange(1, 1, 1, SP_ENC_NOENVIAR.length).setFontWeight('bold');
  }
  var hoy = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
  var filas = SP_NOENVIAR_INICIAL.map(function (x) { return [x[0], x[1], hoy]; });
  vdEscribir_(h, SP_ENC_NOENVIAR, filas, { clave: 'ESCR_COLS|' + SP_HOJA_NOENVIAR, texto: SP_ENC_NOENVIAR, vacioOk: true });
  if (h.getFrozenRows() < 1) h.setFrozenRows(1);
  logOk_(SP_ETAPA, 'Cree la hoja "' + SP_HOJA_NOENVIAR + '" con ' + filas.length + ' SKU que Walmart rechazo el 1-dic. Esos ya no se mandan.');
  return true;
}

/** La lista que se aplica al armar un archivo. Si algo falla con la hoja, se avisa y se arma el archivo igual (nunca frena la subida). */
function spNoEnviarMapa_() {
  try { spNoEnviarAsegurar_(); return spNoEnviarDe_(peTabla_(SP_HOJA_NOENVIAR)); }
  catch (e) { logWarn_(SP_ETAPA, 'No pude leer la hoja "' + SP_HOJA_NOENVIAR + '": ' + String(e && e.message || e).split('\n')[0]); return Object.create(null); }
}

/** Precios normales desde EXPORTAR. Devuelve {filas, saltadas:[texto], excluidos:[sku]}. */
function spFilasPrecios_() {
  var h = getHoja_(SP_HOJA_EXPORTAR);
  if (!h || h.getLastRow() < 2) throw new Error('No hay datos en la hoja "' + SP_HOJA_EXPORTAR + '".');
  var c = colsHoja_(h, ['SKU WALMART', 'PRECIO CARGA']);
  var d = h.getRange(2, 1, h.getLastRow() - 1, h.getLastColumn()).getValues();
  var ini = wmAhoraMasMinutos_(WM_MIN_ADELANTO), fin = spFinPrecios_();
  var mano = {};   // 27-nov: hoja Precios a mano (SKU sin precio del site). Se lee aqui tambien por si EXPORTAR aun no se recalculo despues de que pusiste el precio.
  try { if (typeof exManoLeer_ === 'function') mano = exManoLeer_().mano; } catch (eM) { mano = {}; }
  var filas = [], saltadas = [], excluidos = [], vistos = {}, noEnviar = spNoEnviarMapa_();
  d.forEach(function (r) {
    var sku = String(r[c['SKU WALMART']] || '').trim();
    if (!sku || vistos[sku]) return;
    vistos[sku] = true;
    if (noEnviar[sku.toLowerCase()]) { excluidos.push(sku); return; }
    var promo = Number(r[c['PRECIO CARGA']]);
    if (!(promo > 0) && mano[sku.toLowerCase()] > 0) promo = mano[sku.toLowerCase()];   // tu precio, tal cual
    if (!(promo > 0)) { saltadas.push(sku + ' (sin precio: ponlo en la hoja Precios a mano)'); return; }
    filas.push(spFila_(sku, promo, ini, fin, false));
  });
  return { filas: filas, saltadas: saltadas, excluidos: excluidos };
}

/** Killers vigentes desde Killers activos. Devuelve {filas, saltadas:[texto], excluidos:[sku]}. */
function spFilasKillers_() {
  var h = getHoja_(SP_HOJA_KACT);
  if (!h || h.getLastRow() < 2) throw new Error('No hay datos en la hoja "' + SP_HOJA_KACT + '".');
  var c = colsHoja_(h, ['SKU', 'Precio negociado', 'Fecha formato'], ['Inicio de la oferta']);
  var d = h.getRange(2, 1, h.getLastRow() - 1, h.getLastColumn()).getValues();
  var ini0 = wmAhoraMasMinutos_(WM_MIN_ADELANTO);
  var filas = [], saltadas = [], excluidos = [], vistos = {}, noEnviar = spNoEnviarMapa_();
  d.forEach(function (r) {
    var sku = String(r[c.SKU] || '').trim();
    if (!sku || vistos[sku]) return;
    vistos[sku] = true;
    if (noEnviar[sku.toLowerCase()]) { excluidos.push(sku); return; }
    var neg = Number(r[c['Precio negociado']]);
    if (!(neg > 0)) { saltadas.push(sku + ' (sin precio negociado)'); return; }
    var fin = r[c['Fecha formato']];
    if (!(fin instanceof Date) || isNaN(fin.getTime())) { saltadas.push(sku + ' (sin Fecha formato)'); return; }
    // Inicio: ahora + 7 min; si el killer arranca mas adelante, respeta su inicio.
    var ini = ini0;
    var i0 = c['Inicio de la oferta'] >= 0 ? r[c['Inicio de la oferta']] : null;
    if (i0 instanceof Date && !isNaN(i0.getTime()) && i0.getTime() > ini0.getTime()) ini = i0;
    if (fin.getTime() <= wmAUtc_(ini).getTime()) { saltadas.push(sku + ' (ya vencio)'); return; }
    filas.push(spFila_(sku, neg, ini, fin, true));   // Fecha formato ya es UTC
  });
  return { filas: filas, saltadas: saltadas, excluidos: excluidos };
}

function spFmtUtc_(d) { return Utilities.formatDate(d, TZ, 'yyyy-MM-dd HH:mm'); }

/** Arma el archivo del tipo pedido. Sin tocar Drive ni lock: lo usan las pruebas. */
function spArmar_(tipo) {
  var r = tipo === 'precios' ? spFilasPrecios_() : spFilasKillers_();
  if (tipo === 'prueba') r.filas = r.filas.slice(0, SP_PRUEBA_N);
  return r;
}

/** Accion sub_preparar: arma el archivo AHORA y lo entrega en base64. */
function spPreparar_(p) {
  var err = csAutorizar_(p); if (err) return err;
  var tipo = String(p.tipo || '');
  if (SP_TIPOS.indexOf(tipo) < 0) return { ok: false, error: 'tipo_no_valido' };
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(60000)) return { ok: false, error: 'ocupado' };
  try {
    if (p.slot && tipo === 'precios' && typeof SPG_PRECIOS_MAX_H !== 'undefined') {   // envio programado: nada de mandar precios viejos
      var okMs = Number(props_().getProperty('PRECIOS_OK_MS') || 0);
      if (okMs && Date.now() - okMs > SPG_PRECIOS_MAX_H * 3600000) {
        logErr_(SP_ETAPA, 'Envio programado: los precios del site tienen mas de ' + SPG_PRECIOS_MAX_H + ' h (' + Math.round((Date.now() - okMs) / 3600000) + ' h). No se mando nada. Corre Actualizar precios y killers.'); flushLog_();
        if (typeof spgResultado_ === 'function') spgResultado_(String(p.slot), 'precios', 'error', 'precios del site viejos');
        return { ok: false, error: 'precios_viejos' };
      }
    }
    var r = spArmar_(tipo === 'prueba' ? 'killers' : tipo);
    if (tipo === 'prueba') r.filas = r.filas.slice(0, SP_PRUEBA_N);
    if (!r.filas.length) {
      logErr_(SP_ETAPA, 'No hay filas para subir (' + tipo + '). Saltadas: ' + r.saltadas.length, { saltadas: r.saltadas.slice(0, 20) }); flushLog_();
      return { ok: false, error: 'sin_filas', saltadas: r.saltadas.slice(0, 30) };
    }
    var archivo = wmConstruirXlsx_(r.filas);
    var bytes = archivo.getBlob().getBytes();
    var job = 'sp' + Date.now();
    var info = { job: job, tipo: tipo, n: r.filas.length, saltadas: r.saltadas.length, inicio_utc: spFmtUtc_(r.filas[0][9]), fin_utc: spFmtUtc_(r.filas[0][10]), archivo: archivo.getName(), hora: Date.now(), estado: 'entregado' }; // col-fija: fila armada por spFila_ en este archivo (J=9, K=10)
    props_().setProperty(SP_PROP_ULTIMA, JSON.stringify(info));
    logInfo_(SP_ETAPA, 'Archivo de ' + tipo + ' listo para la extension: ' + info.n + ' SKUs, inicio ' + info.inicio_utc + ' UTC' + (r.saltadas.length ? ', ' + r.saltadas.length + ' saltados' : '') + (r.excluidos && r.excluidos.length ? ', ' + r.excluidos.length + ' en No enviar precio' : ''), { job: job, archivo: info.archivo, saltadas: r.saltadas.slice(0, 20) });
    flushLog_();
    return { ok: true, job: job, tipo: tipo, nombre: archivo.getName(), n: info.n, saltadas: r.saltadas.slice(0, 30), nSaltadas: r.saltadas.length,
             inicio_utc: info.inicio_utc, fin_utc: info.fin_utc, base64: Utilities.base64Encode(bytes) };
  } catch (e) {
    logErr_(SP_ETAPA, 'No pude armar el archivo de ' + tipo + ': ' + (e && e.message ? e.message : e)); flushLog_();
    return { ok: false, error: 'armar: ' + String(e && e.message ? e.message : e).slice(0, 120) };
  } finally { lock.releaseLock(); }
}

/** Accion sub_resultado: la extension cuenta como le fue en Seller Center. resultado: subido | incierto | error | sin_sesion. */
function spRecibirResultado_(p) {
  var err = csAutorizar_(p); if (err) return err;
  var res = String(p.resultado || ''), tipo = String(p.tipo || '');
  if (['subido', 'incierto', 'error', 'sin_sesion'].indexOf(res) < 0) return { ok: false, error: 'resultado_no_valido' };
  var detalle = String(p.detalle === null || p.detalle === undefined ? '' : p.detalle).replace(/[\r\n]+/g, ' ').slice(0, 600);
  var ult = {};
  try { ult = JSON.parse(props_().getProperty(SP_PROP_ULTIMA) || '{}') || {}; } catch (e) { ult = {}; }
  ult.estado = res; ult.detalle = detalle; ult.horaResultado = Date.now();
  try { props_().setProperty(SP_PROP_ULTIMA, JSON.stringify(ult)); } catch (e2) {}
  var que = (tipo === 'prueba' ? 'PRUEBA' : tipo) + (ult.n ? ' (' + ult.n + ' SKUs)' : '');
  if (typeof spgHist_ === 'function') spgHist_(p.slot || 'manual', tipo, res, ult.n);   // historial para el Reporte (horario, prueba o a mano)
  if (p.slot && typeof spgResultado_ === 'function') spgResultado_(String(p.slot), tipo, res, detalle);   // envio programado: anota como va (ver SubidaProgramada.gs)
  if (res === 'subido') {
    logOk_(SP_ETAPA, 'Subida a Walmart enviada: ' + que + '. ' + detalle, { job: p.job });
  } else if (res === 'incierto') {
    logWarn_(SP_ETAPA, 'Subida de ' + que + ' SIN confirmar: revisa Seller Center > Actividad de carga. ' + detalle, { job: p.job });
    if (typeof extAlertaFija_ === 'function') extAlertaFija_('sp-incierto', 'Subida de ' + que + ' sin confirmar: revisa Actividad de carga en Seller Center');
  } else if (res === 'sin_sesion') {
    logWarn_(SP_ETAPA, 'No pude subir ' + que + ': Seller Center sin sesion. Entra con tu codigo 2FA y vuelve a pulsar el boton. ' + detalle, { job: p.job });
  } else {
    logErr_(SP_ETAPA, 'NO se subio ' + que + ': ' + detalle, { job: p.job });
    if (typeof extAlertaFija_ === 'function') extAlertaFija_('sp-error', 'No se pudo subir ' + que + ' a Walmart: ' + detalle.slice(0, 120));
  }
  flushLog_();
  return { ok: true };
}

/* ================================================================== */
/*  A MANO desde el menu (1-dic-2026): arma el mismo archivo que sube la extension, lo deja en Drive y da el enlace.      */
/*  Ella lo baja y lo sube en Seller Center; la subida automatica sigue siendo el boton de la extension.                 */
/* ================================================================== */

function spMenuArchivoPrecios() { spMenuArchivo_('precios'); }
function spMenuArchivoKillers() { spMenuArchivo_('killers'); }

function spMenuArchivo_(tipo) {
  var ui = SpreadsheetApp.getUi();
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(60000)) { dlgInfo_('Archivo de ' + tipo, 'Otra corrida tiene el candado. Intenta en un minuto.', 'aviso'); return; }
  var res;
  try {
    res = spMenuArmar_(tipo);
  } catch (e) {
    logErr_(SP_ETAPA, 'No pude armar el archivo de ' + tipo + ' (a mano): ' + (e && e.message ? e.message : e)); flushLog_();
    lock.releaseLock();
    dlgInfo_('Archivo de ' + tipo, 'No se pudo armar el archivo.\n\n' + String(e && e.message ? e.message : e), 'error');
    return;
  }
  lock.releaseLock();
  if (!res.ok) { dlgInfo_('Archivo de ' + tipo, res.texto, 'error'); return; }
  var html = HtmlService.createHtmlOutput(
    '<style>body{font-family:Arial,sans-serif;margin:16px;color:#222;line-height:1.45}a.b{display:inline-block;background:#0071DC;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none;font-weight:bold;margin:8px 0}' +
    '.w{color:#8a5a00;margin-top:10px}.s{color:#555;font-size:13px;margin-top:12px}</style>' +
    '<b>' + dhEsc_(res.titulo) + '</b><br>' + dhEsc_(res.n + ' SKUs') + '<br>' +
    '<a class="b" href="' + dhEsc_(res.url) + '" target="_blank">⬇️ Descargar ' + dhEsc_(res.nombre) + '</a><br>' +
    '<div><b>Súbelo antes de las ' + dhEsc_(res.limite) + '</b> (el archivo empieza a esa hora; si pasa, vuelve a generarlo).</div>' +
    (res.aviso ? '<div class="w">' + dhEsc_(res.aviso) + '</div>' : '') +
    '<div class="s">Seller Center › Catálogo › Actualizar artículos › Actualizar con archivo › Precios.<br>Copia en Drive › ' + dhEsc_(WM_CARPETA) + '</div>'
  ).setWidth(500).setHeight(res.aviso ? 300 : 250);
  ui.showModalDialog(html, '📄 ' + res.titulo);
}

/** Arma y guarda el archivo. Devuelve {ok, titulo, n, url, nombre, limite, aviso} o {ok:false, texto}. Lo usan el menu y las pruebas. */
function spMenuArmar_(tipo) {
  var r = spArmar_(tipo);
  if (!r.filas.length) {
    logErr_(SP_ETAPA, 'No hay filas para el archivo de ' + tipo + ' (a mano). Saltadas: ' + r.saltadas.length, { saltadas: r.saltadas.slice(0, 20) }); flushLog_();
    return { ok: false, texto: 'No hay filas para el archivo.' + (r.saltadas.length ? '\n\nSaltadas (' + r.saltadas.length + '):\n' + r.saltadas.slice(0, 15).join('\n') : '') };
  }
  var archivo = wmConstruirXlsx_(r.filas);
  var limite = Utilities.formatDate(new Date(Date.now() + WM_MIN_ADELANTO * 60000), TZ, 'HH:mm');
  var aviso = '';
  try {
    var ok = Number(props_().getProperty('PRECIOS_OK_MS') || 0);
    if (tipo === 'precios' && ok && Date.now() - ok > 120 * 60000) aviso = 'Los precios del site son de hace ' + Math.round((Date.now() - ok) / 3600000) + ' h. Corre antes "💲 Actualizar precios y killers".';
  } catch (eA) {}
  if (r.saltadas.length) aviso += (aviso ? ' ' : '') + r.saltadas.length + ' SKU saltados por no tener precio (no van en el archivo).';
  if (r.excluidos && r.excluidos.length) aviso += (aviso ? ' ' : '') + r.excluidos.length + ' SKU no van porque estan en la hoja "' + SP_HOJA_NOENVIAR + '".';
  var iniUtc = spFmtUtc_(r.filas[0][9]);   // col-fija: la fila la armo spFila_ en este mismo archivo (J = inicio)
  logOk_(SP_ETAPA, 'Archivo de ' + tipo + ' (a mano): ' + r.filas.length + ' SKUs, inicio ' + iniUtc + ' UTC, ' + archivo.getName() + (r.saltadas.length ? ', ' + r.saltadas.length + ' saltados' : '') + (r.excluidos && r.excluidos.length ? ', ' + r.excluidos.length + ' en No enviar precio' : ''), { saltadas: r.saltadas.slice(0, 20), excluidos: (r.excluidos || []).slice(0, 30) });
  flushLog_();
  return { ok: true, titulo: tipo === 'precios' ? 'Archivo de precios para Walmart' : 'Archivo de killers para Walmart', n: r.filas.length,
           url: archivo.getDownloadUrl(), nombre: archivo.getName(), limite: limite, aviso: aviso };
}
