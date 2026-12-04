/**
 * ============================================================
 *  Guias automaticas — lado del Sheet (la extension "Site Sheet - Cookie" hace los clics en la pagina de Guias)
 * ============================================================
 *
 *  La pagina /walmart/guias del site compra las guias y marca "enviado". Aqui el Sheet SOLO dice a la extension
 *  QUE pedidos NO debe enviar (RETENER) y cuales SI aunque la venta este cancelada en Odoo (ENVIAR). Todo lo demas
 *  lo deciden los candados de la propia pagina (precio, medidas, venta en Odoo, relectura del servidor).
 *
 *  Reglas del dueño (15-nov-2026), en este ORDEN: 1) se cancela en Odoo/site, 2) se revisa lo cancelado y lo pendiente (QUE HACER), 3) se envia la guia.
 *   - Un pedido que esta en Cancelaciones solo se envia cuando TODAS sus filas ya dicen CANCELADO EN ODOO / EN SITE. Mientras siga
 *     pendiente, con ERROR u OJO, la guia espera (nunca se manda sin saber su estatus en el Sheet y en Odoo).
 *   - Correo del cliente, FRAUDE y MANUAL (lo que cancelas tu en el site): ya cancelados en Odoo/site, se compra la guia y se envia sola.
 *   - PRECIO ERRONEO (3-5% y mas de 5%): su guia NUNCA sale sola; se queda en Guias de Walmart esperando que tu la envies a mano.
 *   - SOBREVENTA: se cancela en Odoo/site pero su guia NUNCA se manda (la cancelas tu a mano en Walmart).
 *   - Unica excepcion de precio erroneo: un 3-5% con ENVIAR marcado (sin CANCELAR): tu decidiste que si se vaya, y se compra/envia sola.
 *     ENVIAR y CANCELAR a la vez: se avisa en el Log y no se envia.
 *   - Lo que cancelas en el site y no esta en la hoja: la extension lo reporta y aqui se agrega como MANUAL / CANCELADO EN ODOO (gaAgregarManuales_);
 *     la siguiente corrida lo envia (siempre con el candado de precio de la pagina).
 *   - Sin medidas en Odoo: la pagina no deja comprar; la extension los salta y se avisan en el Reporte.
 *   - Sin tope por corrida (decision del dueño): se envia todo lo que pase las reglas.
 *
 *  MUCHAS PIEZAS (24-nov): un pedido con mas de GG_MAX_PIEZAS piezas de un mismo producto NUNCA se compra solo (necesita varias guias):
 *     la extension lo reporta y aqui va a la hoja "Guias grandes" (GuiasGrandes.gs); ella genera las guias en Seller Center y marca la casilla.
 *
 *  Nada de esto cancela NADA en Walmart (ver CancelacionesWalmart.gs / pruebas/t73.js). Comprar guia y marcar enviado es
 *  lo que ya hacia la pagina con una persona; aqui solo se automatizan sus dos clics, apagado por defecto en la extension.
 *
 *  Acciones del Web App (POST, con la misma clave de la extension):
 *    guias_lista    -> { ok, retener:[PO], enviar:[PO], forzados:[PO] (ENVIAR marcado: salta el candado de precio), conflictos:[PO], umbralPct }   (falla cerrado: si no hay lista, la extension NO envia)
 *    guias_reporte  -> la extension cuenta lo que hizo; queda en el Log y en el Reporte.
 */

var GA_ETAPA = 'GUIAS_AUTO';
var GA_PROP_ULTIMA = 'GA_ULTIMA';          // JSON de la ultima corrida (chico)
var GA_PROP_HOY = 'GA_HOY';             // {dia, pos:[...]}: guias compradas HOY en modo REAL (para el Reporte)
var GA_PROP_RECHAZOS = 'GA_RECHAZOS';   // 4-dic: {po:{n,error,ts}} pedidos cuya guia Walmart rechazo en rondas seguidas
var GA_ALERTA_RECHAZO = 'ga-rechazo';
var GA_PROP_SINMED = 'GA_SINMEDIDAS_VISTO'; // SKUs sin medidas ya avisados (para no repetir el aviso cada hora)
var GA_ESPERA_MIN = 30;                    // minutos que un pedido espera antes de comprar su guia (por si llega su cancelacion)
var GA_ENVIAR = 'ENVIAR';                  // casilla de Cancelaciones: tu decides ENVIAR (no cancelar) un precio erroneo de 3-5%

/** Pura. filas: [{orden, origen, estado, casilla, enviar}] -> { retener:[PO], enviar:[PO], forzados:[PO], conflictos:[PO] } (PO sin sufijos, solo digitos).
 *  Orden de las cosas (regla del dueño): 1) se cancela en Odoo/site, 2) se revisa lo cancelado y lo pendiente, 3) SOLO entonces se envia la guia.
 *  Un pedido que esta en Cancelaciones se puede enviar unicamente si TODAS sus filas ya dicen CANCELADO (en Odoo o site) o tu marcaste ENVIAR
 *  en un precio erroneo. Si la fila sigue pendiente, con error, OJO o sin estado: se ESPERA (retener). Sobreventa: nunca. */
function gaListas_(filas) {
  var po = {};   // PO -> {ret, forz, conf, filas, lib}
  (filas || []).forEach(function (f) {
    var o = String(f.orden == null ? '' : f.orden).replace(/\.0+$/, '').replace(/\D/g, '');
    if (!o) return;
    var ori = String(f.origen == null ? '' : f.origen).toUpperCase().trim();
    var est = String(f.estado == null ? '' : f.estado).trim();
    var x = po[o] = po[o] || { ret: false, forz: false, conf: false, filas: 0, lib: 0 };
    var cancelar = f.casilla === true, enviar = f.enviar === true, cancelado = /^CANCELADO/i.test(est);
    x.filas++;
    if (/^SOBREVENTA/.test(ori)) { x.ret = true; return; }                       // sobreventa: se cancela en site/Odoo, pero su guia NUNCA se manda
    if (enviar && cancelar) x.conf = true;
    if (/^PRECIO/.test(ori)) {                                                    // precio erroneo: su guia NUNCA sale sola, salvo tu ENVIAR en un 3-5%
      if (enviar && !cancelar && !cancelado) { x.forz = true; x.lib++; } else x.ret = true;
      return;                                                                     // (cancelado = lo cancelas tu en Walmart a mano; su guia se queda en Guias de Walmart)
    }
    if (cancelado) { x.lib++; return; }                                           // ya cancelada en Odoo/site: ahora si se puede enviar su guia
    x.ret = true;                                                                 // todavia no esta cancelada: se espera
  });
  var out = { retener: [], enviar: [], forzados: [], conflictos: [] };
  Object.keys(po).sort().forEach(function (o) {
    var x = po[o];
    if (x.ret || x.lib < x.filas) out.retener.push(o);
    else { out.enviar.push(o); if (x.forz) out.forzados.push(o); }
    if (x.conf) out.conflictos.push(o);
  });
  return out;
}

/** Lee la hoja Cancelaciones y arma las listas. Devuelve null si no se puede leer (la extension no envia nada). */
function gaLeerListas_() {
  var h = getHoja_(CAN_HOJA);
  if (!h || h.getLastRow() < 2) return h ? { retener: [], enviar: [], forzados: [], conflictos: [] } : null;
  var m = canMapaHoja_(h).mapa, n = h.getLastRow() - 1;
  var cOrd = canColOrden_(m);
  if (!cOrd || !m[normEnc_(CAN_ORIGEN)]) return null;
  var ord = canColVals_(h, cOrd, n), ori = canColVals_(h, m[normEnc_(CAN_ORIGEN)], n),
      chk = canColVals_(h, m[normEnc_(CAN_CHECK)], n), env = canColVals_(h, m[normEnc_(GA_ENVIAR)], n),
      est = m[normEnc_(CAN_ESTADO)] ? canColVals_(h, m[normEnc_(CAN_ESTADO)], n) : [];
  var filas = [];
  for (var i = 0; i < n; i++) filas.push({ orden: canTextoOrden_(ord[i]), origen: ori[i], estado: est[i], casilla: chk[i], enviar: env[i] });
  return gaListas_(filas);
}

/**
 * Killers vigentes hoy que el Sheet ya valido como NO erroneos (misma regla del detector de precios erroneos): { SKU: precio killer }.
 * La pagina de Guias no cuenta el cupon en pedidos de varias piezas (x2, x3) y los marca 'abajo del minimo'; la extension usa esta lista
 * SOLO si el precio unitario vendido es el del killer. Un killer que pierde mas del tope (hoja Killers bajo minimo) NO entra. Si algo falla, {} (no exime a nadie).
 */
function gaKillersOk_() {
  var out = {};
  try {
    var kil = peKillers_(), ac = peAceptables_(), hoy = new Date();
    Object.keys(kil).forEach(function (sku) {
      var per = ac.ex[sku] !== undefined ? ac.ex[sku] : ac.base[peBase_(sku)];
      if (per !== undefined && !isNaN(per) && per > ac.tope + 0.0001) return;   // killer bajo minimo que pierde mas del tope: es precio erroneo
      (kil[sku] || []).forEach(function (e) {
        if (e && e.precio > 0 && peEnVentana_(e, hoy)) { out[sku] = out[sku] || []; if (out[sku].indexOf(e.precio) < 0) out[sku].push(e.precio); }   // TODOS los precios vigentes del SKU
      });
    });
  } catch (e) { return {}; }
  return out;
}

/**
 * Hora REAL en que entro cada pedido (hoja Ventas Walmart, columna CREADO; si falta, FECHA): { PO: epochMs }, solo de los ultimos 4 dias.
 * La espera de 30 min se cuenta desde la entrada del pedido, no desde que la extension lo vio por primera vez (si la PC estuvo apagada, nada se acumula).
 * Si no se puede leer devuelve {} y la extension usa su propia hora de "visto".
 */
function gaLlegadas_() {
  var out = {};
  try {
    var t = peTabla_(typeof VH_HOJA !== 'undefined' ? VH_HOJA : 'Ventas Walmart');
    if (!t) return out;
    var iO = peCol_(t, ['ORDEN ID', 'FOLIO']), iC = peCol_(t, ['CREADO']), iF = peCol_(t, ['FECHA']), iE = peCol_(t, ['ESTATUS']);
    if (iO < 0 || (iC < 0 && iF < 0)) return out;
    var ahora = new Date().getTime(), tope = 4 * 86400000;
    t.filas.forEach(function (r) {
      var est = iE < 0 ? '' : String(r[iE] || '').trim();
      if (est && est !== 'Created') return;                        // solo lo que aun no sale (Created)
      var po = String(r[iO] == null ? '' : r[iO]).replace(/\.0+$/, '').replace(/\D/g, ''); if (!/^\d{9,20}$/.test(po)) return;
      var f = (iC >= 0 && r[iC]) ? peFecha_(r[iC]) : ''; if (!(f instanceof Date) && iF >= 0) f = peFecha_(r[iF]);
      if (!(f instanceof Date)) return;
      var ms = f.getTime(); if (!(ms > 0) || ms > ahora + 60000 || ahora - ms > tope) return;
      out[po] = ms;
    });
  } catch (e) { return {}; }
  return out;
}

/**
 * 20-nov, PRIMER BLOQUEO (ella: "blinda el sistema"): justo cuando la extension va a comprar guias, se revisa Gmail AL MOMENTO
 * (ultimas 24 h) por correos de cancelacion del cliente, aunque la lectura de cada hora todavia no los haya pasado a la hoja.
 * Asi no se repite lo del 18 y 19-nov (el cliente cancelo a los 2 y 12 min y la guia se compro antes de la lectura de la hora).
 * Devuelve los numeros de orden (609... y 6000...) que aparecen en esos correos. Cache de 2 min. Solo lee Gmail.
 */
function gaPedidosEnCorreoCancel_() {
  var c = CacheService.getScriptCache(), k = 'GA_CANCEL_CORREO';
  try { var hit = c.get(k); if (hit !== null) return JSON.parse(hit); } catch (e0) {}
  var out = {}, desde = Date.now() - 24 * 3600000;
  var qs = ['from:' + CAN_REMITENTE + ' subject:"Solicitud del Cliente" newer_than:2d',
            'label:' + CAN_ETIQUETA.toLowerCase().replace(/\s+/g, '-') + ' newer_than:2d'];
  qs.forEach(function (q) {
    GmailApp.search(q, 0, 100).forEach(function (hilo) {
      hilo.getMessages().forEach(function (m) {
        if (m.getDate().getTime() < desde) return;
        var t = (m.getSubject() || '') + ' ' + (m.getPlainBody() || '');
        (t.match(/\b(609\d{12}|6000\d{11})\b/g) || []).forEach(function (n) { out[n] = true; });
      });
    });
  });
  var lista = Object.keys(out);
  try { c.put(k, JSON.stringify(lista), 120); } catch (e1) {}
  return lista;
}

/** Web App: la extension pide la lista de pedidos que NO debe enviar. */
function gaEntregarLista_(p) {
  var err = csAutorizar_(p); if (err) return err;
  var l = null;
  try { l = gaLeerListas_(); } catch (e) { l = null; }
  if (!l) return { ok: false, error: 'sin_hoja_cancelaciones' };   // falla cerrado
  if (l.conflictos.length) {
    try { logWarn_(GA_ETAPA, 'Marcaste ENVIAR y CANCELAR EN ODOO a la vez en: ' + l.conflictos.join(', ') + '. Se retienen: deja solo una casilla.'); flushLog_(); } catch (e2) {}
  }
  // PRIMER BLOQUEO: correos de cancelacion revisados al momento. Si Gmail no responde: falla cerrado (no se compra nada esta vuelta).
  var enCorreo = null;
  try { enCorreo = gaPedidosEnCorreoCancel_(); } catch (eG) { enCorreo = null; }
  if (!enCorreo) return { ok: false, error: 'no_pude_revisar_correos_de_cancelacion' };
  var ret = {}; l.retener.forEach(function (o) { ret[o] = true; }); enCorreo.forEach(function (o) { ret[o] = true; });
  try { ggSincronizar_(); } catch (eGg) {}   // casillas de Guias grandes -> estado, y el aviso rojo de pedidos por atender
  var lect = Number(props_().getProperty('CAN_LECT_OK_TS') || 0);
  return { ok: true, retener: Object.keys(ret), retenerCorreo: enCorreo, enviar: l.enviar, forzados: l.forzados, conflictos: l.conflictos, umbralPct: CANP_ENTRA_PCT,
    maxPiezas: GG_MAX_PIEZAS, reglasEnvio: ggReglas_(), topesProducto: ggTopes_(), grandesListos: ggListosPorEnviar_(), grandesPendientes: ggPendientes_(), sobreventaRefs: (typeof swRefsParaSc_ === 'function' ? swRefsParaSc_() : []), killersOk: gaKillersOk_(), llegadas: gaLlegadas_(), alertas: (typeof extAlertas_ === 'function' ? extAlertas_() : []), esperaMin: GA_ESPERA_MIN, lecturaMin: lect ? Math.max(0, Math.round((Date.now() - lect) / 60000)) : 9999, ts: new Date().getTime() };
}

/** Pura. Texto corto de una corrida para el Log. c = {modo, comprados, saltados, sinMedidas, resultados, error}. */
function gaTextoCorrida_(c) {
  c = c || {};
  var comp = (c.comprados || []).length, partes = [];
  var res = c.resultados || {};
  partes.push((c.modo === 'real' ? 'REAL' : 'PRUEBA (no se compro nada)') + ': ' + (c.modo === 'real' ? (res.ok || 0) + ' con guia y enviados' : comp + ' se enviarian'));
  if (c.modo === 'real' && (res.pend || res.mal)) partes.push((res.pend || 0) + ' con guia pagada sin marcar, ' + (res.mal || 0) + ' sin guia');
  if ((c.killerOk || []).length) partes.push((c.killerOk.length) + ' pasaron por killer vigente (precio bien aunque la pagina los marque abajo)');
  var dg = c.diag || [];
  if (dg.length) partes.push('bajo minimo: ' + dg.slice(0, 3).map(function (d) { return d.po + ' vendido ' + d.vendido + ' / killers recibidos [' + (d.killers || []).join(',') + ']' + (d.killerOk ? ' ok' : ''); }).join('; '));
  var fl = c.fallos || [];
  if (fl.length) partes.push('FALLARON: ' + fl.slice(0, 4).map(function (x) { return x.po + (x.error ? ' (' + x.error + ')' : ''); }).join('; '));
  var sal = c.saltados || {}, mot = Object.keys(sal).filter(function (k) { return (sal[k] || []).length; });
  if (mot.length) partes.push('no se envian: ' + mot.map(function (k) { return sal[k].length + ' ' + k; }).join(', '));
  var sm = c.sinMedidas || [];
  if (sm.length) partes.push('SIN MEDIDAS (' + sm.length + '): ' + sm.slice(0, 5).map(function (x) { return String(x.sku || '?'); }).join(', ') + (sm.length > 5 ? ' y ' + (sm.length - 5) + ' mas' : ''));
  if (c.error) partes.push('ERROR: ' + c.error);
  return partes.join(' · ');
}

/** Guias compradas hoy (modo REAL): se suman sin repetir y se reinician cada dia. Solo para el Reporte. */
function gaSumarHoy_(pos, ms) {
  var dia = Utilities.formatDate(new Date(ms || Date.now()), TZ, 'yyyy-MM-dd'), o = { dia: dia, pos: [] };
  try { var j = JSON.parse(props_().getProperty(GA_PROP_HOY) || 'null'); if (j && j.dia === dia && Array.isArray(j.pos)) o = j; } catch (e) {}
  (pos || []).forEach(function (x) { x = String(x); if (o.pos.indexOf(x) < 0) o.pos.push(x); });
  o.pos = o.pos.slice(-300);
  props_().setProperty(GA_PROP_HOY, JSON.stringify(o));
  return o.pos.length;
}
function gaHoy_() {
  try {
    var j = JSON.parse(props_().getProperty(GA_PROP_HOY) || 'null');
    var dia = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
    return (j && j.dia === dia && Array.isArray(j.pos)) ? j.pos.length : 0;
  } catch (e) { return 0; }
}

/** Resumen corto para el Reporte: enviadas hoy, por salir (esperan sus 30 min) y retenidas. Pura salvo gaHoy_. */
function gaResumenReporte_(c) {
  c = c || {};
  var sal = c.saltados || {}, porSalir = 0, ret = 0;
  Object.keys(sal).forEach(function (k) {
    var n = (sal[k] || []).length;
    if (/espera|recien llegado/i.test(k)) porSalir += n; else if (!/sin medidas/i.test(k)) ret += n;
  });
  var sm = (c.sinMedidas || []).length;
  var partes = [(c.modo === 'real' ? 'REAL' : 'PRUEBA (no compra)'), 'enviadas hoy ' + gaHoy_(), 'por salir ' + porSalir, 'retenidas ' + ret];
  if (sm) partes.push('sin medidas ' + sm);
  if (c.error) partes.push('ERROR: ' + c.error);
  return partes.join(' · ');
}

/** 4-dic (ella: "no quiero volver a ver errores asi"): si Walmart rechaza la guia de un pedido en 2 rondas seguidas se avisa EN ROJO al momento
 *  (Log ERROR + alerta fija + Reporte), con el pedido y el error. Se quita sola cuando el pedido ya no falla (se compro, se cancelo o salio de la lista).
 *  Solo cuenta rondas REALES sin error general; el rechazo "pagada" (guia pagada sin marcar) no entra aqui. */
function gaActualizarRechazos_(limpio) {
  try {
    if (!limpio || limpio.modo !== 'real' || limpio.error) return;
    var prev = {}; try { prev = JSON.parse(props_().getProperty(GA_PROP_RECHAZOS) || '{}') || {}; } catch (e0) { prev = {}; }
    var nuevo = {}, recien = [];
    (limpio.fallos || []).forEach(function (f) {
      if (!f || f.pagada || !f.po) return;
      var n = ((prev[f.po] && prev[f.po].n) || 0) + 1;
      nuevo[f.po] = { n: n, error: String(f.error || '').slice(0, 120), ts: limpio.ts || Date.now() };
      if (n === 2) recien.push(f.po);
    });
    props_().setProperty(GA_PROP_RECHAZOS, JSON.stringify(nuevo));
    var rep = Object.keys(nuevo).filter(function (po) { return nuevo[po].n >= 2; });
    recien.forEach(function (po) { logErr_(GA_ETAPA, 'Walmart rechazo la guia del pedido ' + po + ' 2 rondas seguidas (' + (nuevo[po].error || 'sin detalle') + '). Creala a mano en Seller Center (Enviar articulos) o cancela el pedido.', { orden: po }); });
    if (rep.length) {
      try { extAlertaFija_(GA_ALERTA_RECHAZO, 'Walmart rechaza la guia de ' + rep.length + ' pedido(s): ' + rep.slice(0, 3).join(', ') + ' (' + (nuevo[rep[0]].error || 'sin detalle') + ')'); } catch (e1) {}
    } else { try { extAlertaFijaQuitar_(GA_ALERTA_RECHAZO); } catch (e2) {} }
  } catch (e) {}
}
/** Pedidos con guia rechazada 2+ rondas seguidas ahora mismo (para el Reporte). */
function gaRechazosActivos_() {
  try {
    var o = JSON.parse(props_().getProperty(GA_PROP_RECHAZOS) || '{}') || {};
    return Object.keys(o).filter(function (po) { return o[po].n >= 2; }).map(function (po) { return { po: po, error: o[po].error || '' }; });
  } catch (e) { return []; }
}

/** Web App: la extension cuenta lo que hizo. Se guarda la ultima corrida y se deja en el Log. */
function gaRecibirReporte_(p) {
  var err = csAutorizar_(p); if (err) return err;
  var c = p.corrida || {};
  var limpio = {
    modo: c.modo === 'real' ? 'real' : 'prueba',
    comprados: (c.comprados || []).map(String).filter(function (x) { return /^\d{9,20}$/.test(x); }).slice(0, 60),
    saltados: {}, sinMedidas: [], resultados: { ok: Number((c.resultados || {}).ok) || 0, pend: Number((c.resultados || {}).pend) || 0, mal: Number((c.resultados || {}).mal) || 0 },
    error: String(c.error || '').slice(0, 200), fallos: [], diag: [], killerOk: (c.killerOk || []).map(String).filter(function (x) { return /^\d{9,20}$/.test(x); }).slice(0, 60), ts: new Date().getTime()
  };
  (c.diag || []).slice(0, 10).forEach(function (x) {   // diagnostico del killer: que lista recibio la extension para un pedido bajo el minimo
    x = x || {};
    limpio.diag.push({ po: String(x.po || '').replace(/\D/g, '').slice(0, 20), sku: String(x.sku || '').slice(0, 50), vendido: Number(x.vendido) || 0, lineas: Number(x.lineas) || 0,
      killers: (x.killers || []).slice(0, 6).map(Number), killerOk: !!x.killerOk });
  });
  (c.fallos || []).slice(0, 20).forEach(function (x) { limpio.fallos.push({ po: String((x || {}).po || '').replace(/\D/g, '').slice(0, 20), pagada: !!(x || {}).pagada, error: String((x || {}).error || '').slice(0, 140) }); });
  Object.keys(c.saltados || {}).slice(0, 12).forEach(function (k) {
    limpio.saltados[String(k).slice(0, 60)] = (c.saltados[k] || []).map(String).filter(function (x) { return /^\d{9,20}$/.test(x); }).slice(0, 60);
  });
  (c.sinMedidas || []).slice(0, 60).forEach(function (x) {
    limpio.sinMedidas.push({ po: String(x.po || '').replace(/\D/g, '').slice(0, 20), sku: String(x.sku || '').slice(0, 60), producto: String(x.producto || '').slice(0, 80) });
  });
  // Pedidos con MUCHAS PIEZAS que la extension no compro: van a la hoja Guias grandes (ella genera sus guias en Seller Center)
  try { if (Array.isArray(c.grandes) && c.grandes.length) ggRecibir_(c.grandes); else ggSincronizar_(); }
  catch (eGg2) { try { logWarn_(GA_ETAPA, 'No pude anotar los pedidos con muchas piezas: ' + String(eGg2.message || eGg2).split('\n')[0]); } catch (eGg3) {} }
  // 3-dic: un pedido que estaba en Guias grandes y ahora la extension SI compro (guia apilada o tope) se cierra solo
  try { if (limpio.modo === 'real' && limpio.comprados.length && typeof ggCerrarComprados_ === 'function') ggCerrarComprados_(limpio.comprados); } catch (eCc) {}
  // Guias que acaban de comprarse: si el pedido ya tenia cancelacion fue DESPUES de cancelar (normal); si no, se recuerda por si su cancelacion llega despues (CancelacionesGuia.gs)
  try { if (limpio.modo === 'real' && limpio.comprados.length && typeof cgRegistrarCompras_ === 'function') { cgRegistrarCompras_(limpio.comprados); canQueHacerSync_(); } } catch (eCg) { try { logWarn_(GA_ETAPA, 'No pude anotar las guias compradas: ' + String(eCg.message || eCg).split('\n')[0]); } catch (eL) {} }
  try { if (limpio.modo === 'real' && limpio.comprados.length) gaSumarHoy_(limpio.comprados); } catch (eH) {}
  var texto = gaTextoCorrida_(limpio);
  var hayProblema = !!limpio.error || limpio.resultados.mal > 0 || limpio.resultados.pend > 0;
  // La extension corre cada 5 min: si no se compro nada, no fallo nada y no hay error, solo se anota una vez por hora (latido) para no llenar el Log.
  var sinNovedad = limpio.modo === 'real' && !hayProblema && !limpio.comprados.length && !limpio.sinMedidas.length;
  var anotar = true;
  if (sinNovedad) {
    try { var ult = Number(props_().getProperty('GA_LOG_TS') || 0); anotar = !ult || (limpio.ts - ult) > 55 * 60000; } catch (eT) { anotar = true; }
  }
  if (anotar) {
    try { props_().setProperty('GA_LOG_TS', String(limpio.ts)); } catch (eT2) {}
    if (hayProblema) logWarn_(GA_ETAPA, texto, limpio); else logOk_(GA_ETAPA, texto, limpio);
  }
  try { props_().setProperty(GA_PROP_ULTIMA, JSON.stringify(limpio)); } catch (e) {}
  gaActualizarRechazos_(limpio);
  // Sin medidas: se avisa en Warn solo cuando cambia la lista de SKUs (no cada hora)
  try {
    var skus = limpio.sinMedidas.map(function (x) { return x.sku; }).filter(Boolean).sort().filter(function (v, i, a) { return a.indexOf(v) === i; });
    var visto = String(props_().getProperty(GA_PROP_SINMED) || '');
    var ahora = skus.join('|');
    if (ahora !== visto) {
      props_().setProperty(GA_PROP_SINMED, ahora);
      if (skus.length) logWarn_(GA_ETAPA, 'Pedidos SIN MEDIDAS en Odoo (no se pueden enviar solos). Escribe la caja una vez por SKU en la pagina de Guias: ' +
        limpio.sinMedidas.slice(0, 10).map(function (x) { return x.sku + ' (pedido ' + x.po + ')'; }).join(', '));
    }
  } catch (e2) {}
  // Cancelados en el site que no estan en Cancelaciones (los cancelaste tu): se anotan como MANUAL para que la siguiente corrida envie su guia
  try {
    var sinFila = (c.canceladasSinFila || []).map(String).filter(function (x) { return /^\d{9,20}$/.test(x); });
    if (sinFila.length) {
      var ag = gaAgregarManuales_(sinFila);
      if (ag.agregadas.length) logWarn_(GA_ETAPA, 'Pedidos cancelados en el site que NO estaban en Cancelaciones (los cancelaste tu): se anotaron como MANUAL y su guia se enviara en la siguiente corrida: ' + ag.agregadas.join(', ') +
        '. Si alguno era precio erroneo o sobreventa y no lo cancelaste en Walmart, borra la fila ANTES de la siguiente hora.', { ordenes: ag.agregadas });
    }
  } catch (e3) { try { logWarn_(GA_ETAPA, 'No pude anotar los cancelados a mano: ' + String(e3.message || e3).split('\n')[0]); } catch (e4) {} }
  flushLog_();
  return { ok: true };
}

var GA_TOPE_MANUALES = 40;   // maximo de filas MANUAL que se anotan por reporte (si hay mas, algo raro: no se anota ninguna y se avisa)

/** Agrega a Cancelaciones una fila MANUAL / CANCELADO EN ODOO por cada pedido (solo digitos) que no este ya en la hoja. Devuelve {agregadas:[PO], yaEstaban:n}. */
function gaAgregarManuales_(pos) {
  var res = { agregadas: [], yaEstaban: 0 };
  var h = getHoja_(CAN_HOJA);
  if (!h) return res;
  var vistos = {}, lista = [];
  (pos || []).forEach(function (o) { o = String(o || '').replace(/\D/g, ''); if (o && !vistos[o]) { vistos[o] = true; lista.push(o); } });
  if (!lista.length) return res;
  if (lista.length > GA_TOPE_MANUALES) { logErr_(GA_ETAPA, lista.length + ' pedidos cancelados sin fila en una sola corrida (maximo ' + GA_TOPE_MANUALES + '): no se anoto ninguno, revisa que paso.'); return res; }
  canAsegurarColumnas_(h, CAN_FIJAS); canAsegurarControl_(h); canAsegurarOrigen_(h);
  var m = canMapaHoja_(h).mapa, cOrd = canColOrden_(m);
  if (!cOrd) cOrd = canAsegurarColumnas_(h, ['Orden de compra#'])[normEnc_('Orden de compra#')];
  canAsegurarColumnas_(h, [CAN_OBS]);
  m = canMapaHoja_(h).mapa;
  var existentes = {};
  if (h.getLastRow() > 1) canColVals_(h, cOrd, h.getLastRow() - 1).forEach(function (v) { var o = canTextoOrden_(v); if (o) existentes[o] = true; });
  var ancho = Math.max(h.getLastColumn(), 1), ahora = new Date(), hoyD = Utilities.parseDate(hoy_(), TZ, 'yyyy-MM-dd');
  var poner = function (fila, enc, v) { var c = m[normEnc_(enc)]; if (c) fila[c - 1] = v; };
  var filas = [];
  lista.forEach(function (o) {
    if (existentes[o]) { res.yaEstaban++; return; }
    var f = new Array(ancho).fill('');
    poner(f, CAN_ORIGEN, CAN_ORI_MANUAL);
    poner(f, 'FECHA LECTURA', hoyD); poner(f, 'FECHA CORREO', ahora);
    poner(f, 'ID CORREO', 'MANUAL-SITE-' + o);
    f[cOrd - 1] = o;
    poner(f, CAN_ESTADO, 'CANCELADO EN ODOO');
    poner(f, CAN_OBS, 'Ya estaba cancelado en Odoo/site (lo cancelaste tu); la extension lo encontro en Guias y lo anoto.');
    poner(f, CAN_CHECK, false);
    filas.push(f); res.agregadas.push(o);
  });
  if (!filas.length) return res;
  canAsegurarOrden_(h);
  canNuevasPrimero_(filas, m[normEnc_('FECHA CORREO')]);
  var ini = escrInsertarArriba_(h, filas.length);
  h.getRange(ini, 1, filas.length, ancho).setNumberFormat('@');
  h.getRange(ini, 1, filas.length, ancho).setValues(filas);
  canFijarCasillas_(h, ini, filas);
  SpreadsheetApp.flush();
  try { canFormato_(h); } catch (e) {}
  try { canQueHacerSync_(h); } catch (e2) {}
  return res;
}

/** Para el Reporte: devuelve la ultima corrida (o null). */
function gaUltima_() {
  try { var j = props_().getProperty(GA_PROP_ULTIMA); return j ? JSON.parse(j) : null; } catch (e) { return null; }
}

/** Casillas de verdad en ENVIAR (la columna se crea al final si falta; la mueves donde quieras). Conserva lo ya marcado. */
function gaCasillas_(h) {
  var m = canMapaHoja_(h).mapa;
  if (m[normEnc_(GA_ENVIAR)] === undefined) { canAsegurarColumnas_(h, [GA_ENVIAR]); m = canMapaHoja_(h).mapa; }
  var c = m[normEnc_(GA_ENVIAR)], n = h.getLastRow() - 1;
  if (!c || n < 1) return 0;
  var rg = h.getRange(2, c, n, 1);
  var vals = rg.getValues().map(function (f) { var v = f[0]; return [v === true || String(v).trim().toUpperCase() === 'TRUE']; });
  rg.setNumberFormat('0');
  rg.insertCheckboxes();
  rg.setValues(vals);
  rg.setHorizontalAlignment('center');
  return n;
}
