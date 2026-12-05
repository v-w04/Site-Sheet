/**
 * ============================================================
 *  Guias grandes — pedidos con MUCHAS PIEZAS de un mismo producto (24-nov-2026)
 * ============================================================
 *
 *  Caso real: alguien compro 10 pantallas y el sistema compro UNA sola guia. Un pedido con mas de GG_MAX_PIEZAS piezas de un mismo
 *  producto necesita dos o tres guias, y esas las genera ELLA en Seller Center. Entonces:
 *
 *   1) La extension (autoguias.js) detecta el pedido en la pagina de Guias y NO lo compra jamas (ni en prueba ni en real).
 *      Lo reporta en guias_reporte -> aqui se agrega una fila arriba en la hoja "Guias grandes" (ESTADO POR HACER) + aviso rojo en la extension.
 *   2) Ella entra a Seller Center, genera las guias que necesite y marca la casilla GUIAS LISTAS de esa fila.
 *   3) Aqui la fila pasa a POR ENVIAR y el pedido viaja en guias_lista (grandesListos). En la siguiente ronda la extension, SOLO si la pagina ya
 *      ve el pedido con guia ("ya tiene guia"), usa el mismo boton de la pagina que marca enviados SIN comprar nada, y avisa en
 *      guias_grandes_resultado -> la fila pasa a ENVIADO. Si la pagina todavia no ve las guias, la fila lo dice y se reintenta.
 *
 *  28-nov (ella: "no solo por cantidad sino por peso y volumen"): ademas de las MUCHAS PIEZAS (mas de GG_MAX_PIEZAS), la extension calcula con las medidas
 *  de UNA pieza (largo x ancho x alto x peso que muestra Guias del site) x la cantidad cuantas guias hacen falta segun los limites de la hoja "Reglas de envio"
 *  (nivel activo: 1 = 20 kg y caja de 45x45x45 cm; nivel 2 = 30 kg y 150,000 cm3). Si hace falta mas de una guia, el pedido no sale solo: llega a esta hoja con
 *  el plan ("5 guias de 2 piezas") en las columnas GUIAS NECESARIAS y QUE HACER.
 *
 *  Nada de esto cancela NADA en Walmart. Marcar enviado es lo que la pagina ya hacia; aqui solo se hace cuando ella da la casilla.
 *  La hoja nunca se borra: ella llena GUIAS LISTAS y NOTAS; el script solo escribe sus columnas, ubicadas por encabezado.
 */

var GG_HOJA = 'Guias grandes';
var GG_ETAPA = 'GUIAS_GRANDES';
var GG_MAX_PIEZAS = 5;                 // MAS de esto de un mismo producto: la guia NO sale sola (la extension lo recibe en guias_lista)
var GG_TOPE_FILAS = 40;                // pedidos que se anotan por reporte (si hay mas, algo raro: se anotan 40 y se avisa)
var GG_ENC = ['ESTADO', 'ORDEN DE COMPRA', 'SKU', 'PRODUCTO', 'PIEZAS', 'DETECTADO', 'QUE HACER', 'GUIAS NECESARIAS'];   // las escribe el script
// 28-nov: limites por guia (peso y tamano). Dos niveles guardados; rige el que tenga ACTIVO = SI. Ella los edita en la hoja.
var GG_REGLAS_HOJA = 'Reglas de envio';
var GG_REGLAS_ENC = ['NIVEL', 'ACTIVO', 'PESO MAX KG', 'LADO MAX CM', 'VOLUMEN MAX CM3', 'NOTA'];
var GG_REGLAS_BASE = { nivel: 1, pesoMax: 20, ladoMax: 45, volMax: 0 };   // si la hoja falta o no se entiende: nivel 1
var GG_REGLAS_SEMILLA = [
  [1, 'SI', 20, 45, '', 'Rige hoy: una guia lleva hasta 20 kg y cabe en una caja de 45 x 45 x 45 cm (medidas de UNA pieza de Odoo x cantidad de la compra).'],
  [2, 'NO', 30, '', 150000, 'Para pasar a este si el nivel 1 detiene muchos pedidos: hasta 30 kg y 150,000 cm3 por guia. Pon SI aqui y NO en el nivel 1.']
];
var GG_CASILLA = 'GUIAS LISTAS';       // casilla tuya: ya generaste las guias en Seller Center
var GG_NOTAS = 'NOTAS';                // tuya
var GG_POR_HACER = 'POR HACER', GG_POR_ENVIAR = 'POR ENVIAR', GG_ENVIADO = 'ENVIADO';
var GG_ALERTA = 'gg-pendientes', GG_ALERTA_FALLO = 'gg-fallo';

/** Pura. Texto de QUE HACER segun el estado. */
function ggQueHacer_(estado, piezas, plan) {
  if (estado === GG_ENVIADO) return 'Listo: ya se marco como enviado en Walmart.';
  if (estado === GG_POR_ENVIAR) return 'Casilla marcada: en la siguiente ronda se marca enviado (si la pagina ya ve sus guias).';
  if (plan) return 'Genera ' + plan + ' en Seller Center y marca ' + GG_CASILLA + '. Mientras tanto NO sale sola.';
  return 'Genera las guias en Seller Center' + (piezas > 0 ? ' (' + piezas + ' piezas: varias guias)' : '') + ' y marca ' + GG_CASILLA + '. Mientras tanto NO sale sola.';
}

/** Pura (28-nov). Texto del plan: "5 guias de 2 piezas" / "3 guias de hasta 3 piezas". motivo = que limite manda (peso, tamano...). */
function ggPlanTexto_(piezas, guias, porGuia, motivo) {
  var g = Number(guias), k = Number(porGuia), n = Number(piezas);
  if (!(g > 1) || !(k >= 1)) return '';
  var t = g + ' guias de ' + (n > 0 && n === g * k ? '' : 'hasta ') + k + (k === 1 ? ' pieza' : ' piezas');
  var m = String(motivo == null ? '' : motivo).replace(/[\r\n]+/g, ' ').trim().slice(0, 90);
  return m ? t + ' (' + m + ')' : t;
}

// 28-nov (ella, de lo que le dijeron en el chat: "la 320 solo 2 pza porque luego esta muy pesado; la pantalla de 58 tambien 2"): TOPES POR PRODUCTO.
// Hoja "Topes por producto": si el SKU del pedido contiene el texto de BUSCAR EN SKU, ese tope de piezas por guia manda sobre el calculo general de peso y tamano.
var GG_TOPES_HOJA = 'Topes por producto';
// 3-dic (ella): APILAR = SI -> las piezas del pedido van apiladas en UNA guia por el lado corto: caja final = caja de UNA pieza con su lado corto x piezas, y el peso se suma.
// LARGO/ANCHO/ALTO CM y PESO KG = caja de UNA pieza (si van vacios se usa la de Odoo). PIEZAS MAX POR GUIA = hasta cuantas piezas apiladas caben en una guia.
var GG_TOPES_ENC = ['BUSCAR EN SKU', 'PIEZAS MAX POR GUIA', 'ACTIVO', 'NOTA', 'APILAR', 'LARGO CM', 'ANCHO CM', 'ALTO CM', 'PESO KG'];
var GG_TOPES_SEMILLA = [
  ['PBSTAGE320', 2, 'SI', 'JBL PartyBox Stage 320 (sola y con bateria): solo 2 por guia, pesa mucho.'],
  ['PARTYBOX320', 2, 'SI', 'JBL PartyBox 320 + Battery 400: solo 2 por guia.'],
  ['PARTYBOX', 2, 'SI', 'Bocinas JBL PartyBox (710, 720, Ultimate, On The Go, Go): maximo 3 o 2; empiezo en 2. Sube a 3 si te sirve (la 320 se queda en 2 porque manda el tope mas bajo).'],
  ['PBCLUB120', 2, 'SI', 'JBL PartyBox Club 120 (sola): maximo 2 por guia por ahora.'],
  ['CLUB120CON', 2, 'SI', 'Combo Club 120 + bateria: maximo 2 por guia por ahora.'],
  ['PBENCORE', 2, 'SI', 'JBL PartyBox Encore (Essential, 2, 2 Plus): maximo 2 por guia por ahora.'],
  ['HIS-58QD50R', 2, 'SI', 'Pantalla Hisense 58 pulgadas QD50: 2 por guia.'],
  ['HIS-58R6E3', 2, 'SI', 'Pantalla Hisense 58 pulgadas R6: 2 por guia.'],
  ['QUA-Q58N24', 2, 'SI', 'Television Quaroni 58 pulgadas: 2 por guia.']
].map(function (r) { return r.concat(['', '', '', '', '']); });

// 3-dic (ella): laptops y pantallas que SI se apilan en una sola guia. Lo que ella escriba en la hoja con el mismo BUSCAR EN SKU manda sobre esto.
//  - Laptop HP 14: caja de UNA pieza 40x20x10, 1 kg; 2 = 40x20x20 2 kg; hasta 4 por guia.
//  - Pantallas TCL 40 e Insignia 40: se apilan por su lado corto (medidas y peso de Odoo); hasta 3 por guia, el peso se suma.
//  - Cualquier SKU con MOCHILA: caja de UNA pieza 40x20x10, 1 kg; hasta 5 por guia (4-dic).
//  - Cualquier producto con LAPTOP o TABLET en el nombre (NOMBRE:LAPTOP / NOMBRE:TABLET): hasta 5 por guia, medidas y peso de Odoo (4-dic).
var GG_APILABLES_BASE = [
  { buscar: 'HP-14DQ6101DX', max: 4, apilar: true, L: 40, W: 20, H: 10, KG: 1 },
  { buscar: 'TCL-40Q35F', max: 3, apilar: true, L: 0, W: 0, H: 0, KG: 0 },
  { buscar: 'INS-NS40FEFL26', max: 3, apilar: true, L: 0, W: 0, H: 0, KG: 0 },
  { buscar: 'MOCHILA', max: 5, apilar: true, L: 40, W: 20, H: 10, KG: 1 },   // 4-dic (ella): todo SKU con MOCHILA (laptop con mochila): hasta 5 apiladas en UNA guia (5 = 40x20x50). Peso 1 kg por pieza: es el minimo que acepta Walmart (ella dijo que la mochila no pesa); mas de 5 sigue yendo a Guias grandes.
  // 4-dic (ella: "cualquier laptop o tablet igual"): por NOMBRE del producto, hasta 5 apiladas en UNA guia con las medidas y el peso de Odoo (lado corto x piezas, peso sumado). Va despues de las filas con medidas propias: si coinciden, manda el tope mas bajo y, si empatan, la primera fila.
  { buscar: 'NOMBRE:LAPTOP', max: 5, apilar: true, L: 0, W: 0, H: 0, KG: 0 },
  { buscar: 'NOMBRE:TABLET', max: 5, apilar: true, L: 0, W: 0, H: 0, KG: 0 }
];

/** Hoja "Topes por producto": se crea con sus filas solo si no existe o esta sin filas; despues es de ella. */
function ggTopesAsegurar_() {
  var h = peHojaAsegurar_(GG_TOPES_HOJA, GG_TOPES_ENC);
  if (h.getLastRow() < 2) {
    reescribirHoja_(h, GG_TOPES_ENC, GG_TOPES_SEMILLA, { vacioOk: true });
    try { h.getRange(2, GG_TOPES_ENC.indexOf('ACTIVO') + 1, GG_TOPES_SEMILLA.length, 1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['SI', 'NO'], true).setAllowInvalid(false).build()); } catch (e) {}
  }
  return h;
}

/** Pura. Topes activos [{buscar, max}] a partir de las filas de la hoja (por encabezado normalizado). Texto de menos de 4 letras o tope raro: se ignora (no vaya a atrapar todo). */
function ggTopesLeer_(filas) {
  var out = [];
  (filas || []).forEach(function (f) {
    var si = /^(SI|SÍ|S|1|X|TRUE)$/i.test(String(f['ACTIVO'] == null ? '' : f['ACTIVO']).trim());
    var b = String(f['BUSCAR EN SKU'] == null ? '' : f['BUSCAR EN SKU']).trim().toUpperCase(), k = Math.floor(Number(String(f['PIEZAS MAX POR GUIA'] == null ? '' : f['PIEZAS MAX POR GUIA']).replace(/[^0-9.]/g, '')));
    var num = function (c) { var v = Math.floor(Number(String(f[c] == null ? '' : f[c]).replace(/[^0-9.]/g, ''))); return v > 0 && v <= 10000 ? v : 0; };
    var ap = /^(SI|SÍ|S|1|X|TRUE)$/i.test(String(f['APILAR'] == null ? '' : f['APILAR']).trim());
    if (si && b.length >= 4 && k >= 1 && k <= 1000) out.push({ buscar: b.slice(0, 60), max: k, apilar: ap, L: num('LARGO CM'), W: num('ANCHO CM'), H: num('ALTO CM'), KG: num('PESO KG') });
  });
  return out;
}

/** Topes que viajan a la extension (guias_lista). Si algo falla, lista vacia: queda el calculo general. */
function ggTopes_() {
  try {
    ggTopesAsegurar_();
    var t = peTabla_(GG_TOPES_HOJA), filas = [];
    if (t) filas = t.filas.map(function (f) { var o = {}; t.enc.forEach(function (e, i) { var k = normEnc_(e); if (k && o[k] === undefined) o[k] = f[i]; }); return o; });
    var out = ggTopesLeer_(filas), hay = {};
    out.forEach(function (x) { hay[x.buscar] = true; });
    GG_APILABLES_BASE.forEach(function (x) { if (!hay[x.buscar]) out.push(x); });   // la hoja manda: si ya hay una fila con ese texto, no se agrega la base
    return out;
  } catch (e) { return GG_APILABLES_BASE.slice(); }
}

/** Hoja "Reglas de envio": se crea con sus dos niveles solo si no existe o esta sin filas; despues es de ella (el script no la reescribe). */
function ggReglasAsegurar_() {
  var h = peHojaAsegurar_(GG_REGLAS_HOJA, GG_REGLAS_ENC);
  if (h.getLastRow() < 2) {
    reescribirHoja_(h, GG_REGLAS_ENC, GG_REGLAS_SEMILLA, { vacioOk: true });
    try { h.getRange(2, GG_REGLAS_ENC.indexOf('ACTIVO') + 1, GG_REGLAS_SEMILLA.length, 1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['SI', 'NO'], true).setAllowInvalid(false).build()); } catch (e) {}
  }
  return h;
}

/** Pura. Nivel activo a partir de las filas de la hoja ({NIVEL, ACTIVO, 'PESO MAX KG', ...} por encabezado normalizado). Sin fila SI o con numeros raros: nivel base. */
function ggReglasLeer_(filas) {
  var num = function (v) { var n = Number(String(v == null ? '' : v).replace(/[^0-9.]/g, '')); return isFinite(n) && n > 0 ? n : 0; };
  var si = (filas || []).filter(function (f) { return /^(SI|SÍ|S|1|X|TRUE)$/i.test(String(f['ACTIVO'] == null ? '' : f['ACTIVO']).trim()); });
  if (!si.length) return { nivel: GG_REGLAS_BASE.nivel, pesoMax: GG_REGLAS_BASE.pesoMax, ladoMax: GG_REGLAS_BASE.ladoMax, volMax: GG_REGLAS_BASE.volMax, base: true };
  var f = si[0], r = { nivel: num(f['NIVEL']) || 1, pesoMax: num(f['PESO MAX KG']), ladoMax: num(f['LADO MAX CM']), volMax: num(f['VOLUMEN MAX CM3']) };
  if (!(r.pesoMax > 0) && !(r.ladoMax > 0) && !(r.volMax > 0)) return { nivel: GG_REGLAS_BASE.nivel, pesoMax: GG_REGLAS_BASE.pesoMax, ladoMax: GG_REGLAS_BASE.ladoMax, volMax: GG_REGLAS_BASE.volMax, base: true };
  return r;
}

/** Limites vigentes que viajan a la extension (guias_lista). Si algo falla, el nivel base: nunca se queda sin regla. */
function ggReglas_() {
  try {
    ggReglasAsegurar_();
    var t = peTabla_(GG_REGLAS_HOJA), filas = [];
    if (t) filas = t.filas.map(function (f) { var o = {}; t.enc.forEach(function (e, i) { var k = normEnc_(e); if (k && o[k] === undefined) o[k] = f[i]; }); return o; });
    return ggReglasLeer_(filas);
  } catch (e) {
    return { nivel: GG_REGLAS_BASE.nivel, pesoMax: GG_REGLAS_BASE.pesoMax, ladoMax: GG_REGLAS_BASE.ladoMax, volMax: GG_REGLAS_BASE.volMax, base: true };
  }
}

/** Pura. Pedidos reportados por la extension que SI son nuevos y validos: [{po, sku, producto, piezas, plan}]. existentes = {PO: true}.
 *  Entra si tiene MAS piezas que maxPiezas, o si la extension calculo que hacen falta varias guias (guias > 1, por peso o tamano). */
function ggLimpiar_(grandes, maxPiezas, existentes) {
  var vistos = {}, out = [];
  (grandes || []).forEach(function (g) {
    g = g || {};
    var po = String(g.po == null ? '' : g.po).replace(/\D/g, ''), pz = Number(g.piezas), gu = Math.floor(Number(g.guias)), pg = Math.floor(Number(g.porGuia));
    var variasGuias = gu > 1 && gu <= 200 && pg >= 1 && pz >= 2 && pz <= 100000;
    if (!/^\d{9,20}$/.test(po) || !(pz > maxPiezas || variasGuias) || vistos[po] || (existentes && existentes[po])) return;
    vistos[po] = true;
    out.push({ po: po, sku: String(g.sku || '').slice(0, 60), producto: String(g.producto || '').slice(0, 80), piezas: pz, plan: variasGuias ? ggPlanTexto_(pz, gu, pg, g.motivo) : '' });
  });
  return out;
}

/** Pura. Siguiente estado de una fila segun su casilla: {estado, texto} o null si no cambia nada. ENVIADO ya no se mueve. */
function ggSiguiente_(estado, casilla, piezas, plan) {
  var e = String(estado == null ? '' : estado).trim().toUpperCase();
  if (e === GG_ENVIADO) return null;
  if (casilla === true && e !== GG_POR_ENVIAR) return { estado: GG_POR_ENVIAR, texto: ggQueHacer_(GG_POR_ENVIAR, piezas) };
  if (casilla !== true && e !== GG_POR_HACER) return { estado: GG_POR_HACER, texto: ggQueHacer_(GG_POR_HACER, piezas, plan) };
  return null;
}

/** Crea la hoja si falta y deja sus encabezados (los que falten, al final). Hoja nueva: sin filas ni columnas de sobra. */
function ggAsegurarHoja_() {
  var ss = SpreadsheetApp.getActive(), h = ss.getSheetByName(GG_HOJA), nueva = false;
  if (!h) { h = ss.insertSheet(GG_HOJA); nueva = true; }
  var m = ubicarColumnas_(h, GG_ENC.concat([GG_CASILLA, GG_NOTAS]), 1);
  if (nueva) {
    var lc = Math.max.apply(null, m.pos);
    if (h.getMaxColumns() > lc) h.deleteColumns(lc + 1, h.getMaxColumns() - lc);
    escrRecortarFilas_(h, 2);
    h.setFrozenRows(1);
  }
  return h;
}

/** Lee la hoja por encabezado: [{fila, po, estado, casilla, piezas}]. */
function ggLeer_(h) {
  if (!h || h.getLastRow() < 2) return [];
  var m = escrMapaHoja_(h, GG_ENC.concat([GG_CASILLA]), 1).col, n = h.getLastRow() - 1;
  var cPo = m[normEnc_('ORDEN DE COMPRA')];
  if (!cPo) return [];
  var leer = function (enc) { var c = m[normEnc_(enc)]; return c ? h.getRange(2, c, n, 1).getValues() : null; };
  var po = leer('ORDEN DE COMPRA'), es = leer('ESTADO'), ca = leer(GG_CASILLA), pz = leer('PIEZAS'), pl = leer('GUIAS NECESARIAS'), out = [];
  for (var i = 0; i < n; i++) {
    var o = String(po[i][0] == null ? '' : po[i][0]).replace(/\.0+$/, '').replace(/\D/g, '');   // col-fija: lectura de UNA columna ya ubicada por encabezado
    if (!o) continue;
    out.push({ fila: i + 2, po: o, estado: es ? String(es[i][0] || '').trim().toUpperCase() : '',   // col-fija: idem
      casilla: ca ? (ca[i][0] === true || String(ca[i][0]).trim().toUpperCase() === 'TRUE') : false, piezas: pz ? Number(pz[i][0]) || 0 : 0,   // col-fija: idem
      plan: pl ? String(pl[i][0] == null ? '' : pl[i][0]).trim() : '' });   // col-fija: idem
  }
  return out;
}

/** Pasa la casilla a estado, cuenta lo pendiente y mantiene el aviso rojo de la extension. Devuelve {porHacer, porEnviar, enviados}. */
function ggSincronizar_() {
  var res = { porHacer: 0, porEnviar: 0, enviados: 0 };
  var h = SpreadsheetApp.getActive().getSheetByName(GG_HOJA);
  if (!h) { try { extAlertaFijaQuitar_(GG_ALERTA); } catch (e0) {} return res; }
  var filas = ggLeer_(h), m = escrMapaHoja_(h, GG_ENC, 1).col, cE = m[normEnc_('ESTADO')], cQ = m[normEnc_('QUE HACER')];
  filas.forEach(function (f) {
    var s = ggSiguiente_(f.estado, f.casilla, f.piezas, f.plan);
    if (s) { f.estado = s.estado; if (cE) h.getRange(f.fila, cE).setValue(s.estado); if (cQ) h.getRange(f.fila, cQ).setValue(s.texto); }
    if (f.estado === GG_ENVIADO) res.enviados++; else if (f.estado === GG_POR_ENVIAR) res.porEnviar++; else res.porHacer++;
  });
  try {
    if (res.porHacer > 0) extAlertaFija_(GG_ALERTA, res.porHacer + ' pedido(s) con MUCHAS PIEZAS esperan tus guias: genera las guias en Seller Center y marca GUIAS LISTAS en la hoja "' + GG_HOJA + '"');
    else extAlertaFijaQuitar_(GG_ALERTA);
  } catch (e1) {}
  return res;
}

/** POs que ella ya marco (estado POR ENVIAR): viajan a la extension para que los marque enviados si la pagina ya ve sus guias. */
function ggListosPorEnviar_() {
  try {
    var h = SpreadsheetApp.getActive().getSheetByName(GG_HOJA);
    return ggLeer_(h).filter(function (f) { return f.estado === GG_POR_ENVIAR && f.casilla; }).map(function (f) { return f.po; }).slice(0, 40);
  } catch (e) { return []; }
}

/** Lo llama guias_reporte con lo que la extension encontro: agrega arriba lo nuevo. Devuelve los PO agregados. */
function ggRecibir_(grandes) {
  var h = SpreadsheetApp.getActive().getSheetByName(GG_HOJA), existentes = {};
  if (h) ggLeer_(h).forEach(function (f) { existentes[f.po] = true; });
  var nuevas = ggLimpiar_(grandes, GG_MAX_PIEZAS, existentes), agregadas = [];
  if (nuevas.length > GG_TOPE_FILAS) {
    logErr_(GG_ETAPA, nuevas.length + ' pedidos con muchas piezas en una sola ronda (maximo ' + GG_TOPE_FILAS + '): se anotan los primeros ' + GG_TOPE_FILAS + '. Revisa la pagina de Guias.');
    nuevas = nuevas.slice(0, GG_TOPE_FILAS);
  }
  if (nuevas.length) {
    h = ggAsegurarHoja_();
    var m = ubicarColumnas_(h, GG_ENC.concat([GG_CASILLA, GG_NOTAS]), 1).col, n = nuevas.length;
    var ini = escrInsertarArriba_(h, n), ahora = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm');
    var poner = function (enc, vals, texto) {
      var c = m[normEnc_(enc)]; if (!c) return;
      var rg = h.getRange(ini, c, n, 1);
      if (texto) rg.setNumberFormat('@');
      rg.setValues(vals.map(function (v) { return [v]; }));
    };
    poner('ESTADO', nuevas.map(function () { return GG_POR_HACER; }));
    poner('ORDEN DE COMPRA', nuevas.map(function (x) { return x.po; }), true);
    poner('SKU', nuevas.map(function (x) { return x.sku; }), true);
    poner('PRODUCTO', nuevas.map(function (x) { return x.producto; }));
    poner('PIEZAS', nuevas.map(function (x) { return x.piezas; }));
    poner('DETECTADO', nuevas.map(function () { return ahora; }), true);
    poner('QUE HACER', nuevas.map(function (x) { return ggQueHacer_(GG_POR_HACER, x.piezas, x.plan); }));
    poner('GUIAS NECESARIAS', nuevas.map(function (x) { return x.plan; }));
    var cC = m[normEnc_(GG_CASILLA)];
    if (cC) { var rc = h.getRange(ini, cC, n, 1); rc.setNumberFormat('0'); rc.insertCheckboxes(); rc.setValues(nuevas.map(function () { return [false]; })); rc.setHorizontalAlignment('center'); }
    SpreadsheetApp.flush();
    agregadas = nuevas.map(function (x) { return x.po; });
    logWarn_(GG_ETAPA, 'Pedidos con MUCHAS PIEZAS (mas de ' + GG_MAX_PIEZAS + ' de un mismo producto): su guia NO sale sola. Genera sus guias en Seller Center y marca ' + GG_CASILLA + ' en la hoja "' + GG_HOJA + '": ' +
      nuevas.map(function (x) { return x.po + ' (' + x.piezas + ' pzs ' + x.sku + (x.plan ? ' · ' + x.plan : '') + ')'; }).join(', '), { ordenes: agregadas });
    flushLog_();
  }
  ggSincronizar_();
  return agregadas;
}

/** 3-dic: pedidos de Guias grandes que la extension YA COMPRO (ahora cabian en una guia apilada o por tope): se cierran como ENVIADO. Devuelve los PO cerrados. */
function ggCerrarComprados_(comprados) {
  var cerrados = [];
  try {
    var set = {}; (comprados || []).forEach(function (x) { set[String(x).replace(/\D/g, '')] = true; });
    var h = SpreadsheetApp.getActive().getSheetByName(GG_HOJA);
    if (!h || !Object.keys(set).length) return cerrados;
    var m = escrMapaHoja_(h, GG_ENC, 1).col, cE = m[normEnc_('ESTADO')], cQ = m[normEnc_('QUE HACER')], cuando = Utilities.formatDate(new Date(), TZ, 'dd/MM HH:mm');
    if (!cE) return cerrados;
    ggLeer_(h).forEach(function (f) {
      if (!set[f.po] || f.estado === GG_ENVIADO) return;
      h.getRange(f.fila, cE).setValue(GG_ENVIADO);
      if (cQ) h.getRange(f.fila, cQ).setValue('Listo: la extension compro su guia sola (' + cuando + ').');
      cerrados.push(f.po);
    });
    if (cerrados.length) { SpreadsheetApp.flush(); ggSincronizar_(); logOk_(GG_ETAPA, 'Pedidos de Guias grandes cuya guia compro la extension sola (se cierran): ' + cerrados.join(', ')); flushLog_(); }
  } catch (e) { try { logWarn_(GG_ETAPA, 'No pude cerrar los pedidos comprados: ' + String(e.message || e).split('\n')[0]); } catch (e2) {} }
  return cerrados;
}

/** Web App guias_grandes_resultado: la extension cuenta que paso con los pedidos marcados LISTOS. */
function ggRecibirResultado_(p) {
  var err = csAutorizar_(p); if (err) return err;
  var limpia = function (a) { return (a || []).map(function (x) { return String(x == null ? '' : x).replace(/\D/g, ''); }).filter(function (x) { return /^\d{9,20}$/.test(x); }).slice(0, 60); };
  var marcados = limpia(p.marcados), sinGuia = limpia(p.sinGuia), fallos = [];
  (p.fallos || []).slice(0, 40).forEach(function (f) { f = f || {}; var po = limpia([f.po])[0]; if (po) fallos.push({ po: po, error: String(f.error || '').replace(/[\r\n]+/g, ' ').slice(0, 140) }); });
  var real = p.modo === 'real', errG = String(p.error || '').replace(/[\r\n]+/g, ' ').slice(0, 160);
  if (p.tipo === 'yaguia') {   // 4-dic: pedidos que ya tenian guia y se marcaron enviados solos (no son de Guias grandes)
    if (!real) { var sim2 = limpia(p.marcarian); if (sim2.length) logOk_(GG_ETAPA, 'PRUEBA (no marca nada): con guia sin marcar, se marcarian enviados ' + sim2.join(', ')); }
    if (real && !marcados.length && !fallos.length && !errG) {   // 4-dic: siempre deja huella; sin novedad solo 1 vez por hora
      try {
        var ult = Number(props_().getProperty('GG_YG_TS') || 0), ahoraT = Date.now();
        if (!ult || ahoraT - ult > 55 * 60000) { props_().setProperty('GG_YG_TS', String(ahoraT)); logOk_(GG_ETAPA, 'Pedidos que ya tienen guia: reviso cada ronda y no hay nada por marcar enviado (' + (Number(p.candidatos) || 0) + ' con guia pendientes).'); }
      } catch (eYg) {}
    }
    if (real && marcados.length) logOk_(GG_ETAPA, 'Pedidos que ya tenian guia: marcados como enviados solos ' + marcados.join(', '), { ordenes: marcados });
    if (real && fallos.length) logWarn_(GG_ETAPA, 'No pude marcar enviados (ya tenian guia): ' + fallos.map(function (f) { return f.po + (f.error ? ' (' + f.error + ')' : ''); }).join('; ') + '. Se reintenta; maximo 3 veces al dia.');
    if (errG) logWarn_(GG_ETAPA, 'No pude revisar los pedidos con guia sin marcar: ' + errG);
    flushLog_();
    return { ok: true };
  }
  if (!real) {
    var simul = limpia(p.marcarian);
    if (simul.length) logOk_(GG_ETAPA, 'PRUEBA (no marca nada): se marcarian enviados ' + simul.join(', '));
    if (errG) logWarn_(GG_ETAPA, 'PRUEBA: no pude revisar los pedidos con guias listas: ' + errG);
    flushLog_();
    return { ok: true };
  }
  var h = SpreadsheetApp.getActive().getSheetByName(GG_HOJA);
  if (h) {
    var filas = ggLeer_(h), m = escrMapaHoja_(h, GG_ENC, 1).col, cE = m[normEnc_('ESTADO')], cQ = m[normEnc_('QUE HACER')];
    var cuando = Utilities.formatDate(new Date(), TZ, 'dd/MM HH:mm');
    var escribe = function (po, estado, texto) {
      filas.forEach(function (f) {
        if (f.po !== po) return;
        if (estado && cE) h.getRange(f.fila, cE).setValue(estado);
        if (texto && cQ) h.getRange(f.fila, cQ).setValue(texto);
      });
    };
    marcados.forEach(function (po) { escribe(po, GG_ENVIADO, 'Listo: marcado como enviado en Walmart el ' + cuando + '.'); });
    sinGuia.forEach(function (po) { escribe(po, '', 'Marcaste ' + GG_CASILLA + ' pero la pagina de Guias todavia no ve las guias de este pedido (' + cuando + '). Revisa en Seller Center que se generaron; se reintenta solo.'); });
    fallos.forEach(function (f) { escribe(f.po, '', 'No pude marcarlo enviado (' + cuando + '): ' + (f.error || 'sin detalle') + '. Se reintenta; si sigue, marcalo en Seller Center.'); });
  }
  if (marcados.length) logOk_(GG_ETAPA, 'Pedidos con muchas piezas marcados como enviados: ' + marcados.join(', '), { ordenes: marcados });
  if (sinGuia.length) logWarn_(GG_ETAPA, 'Marcaste GUIAS LISTAS pero la pagina todavia no ve las guias de: ' + sinGuia.join(', ') + '. Revisa en Seller Center.');
  if (fallos.length) {
    logWarn_(GG_ETAPA, 'No pude marcar enviados: ' + fallos.map(function (f) { return f.po + (f.error ? ' (' + f.error + ')' : ''); }).join('; '));
    try { extAlertaFija_(GG_ALERTA_FALLO, 'No se pudo marcar enviado un pedido con muchas piezas (' + fallos[0].po + '): ' + (fallos[0].error || 'revisa Guias')); } catch (e) {}
  } else if (marcados.length) { try { extAlertaFijaQuitar_(GG_ALERTA_FALLO); } catch (e2) {} }
  if (errG) logWarn_(GG_ETAPA, 'No pude revisar los pedidos con guias listas: ' + errG);
  flushLog_();
  ggSincronizar_();
  return { ok: true };
}

/** Para el Reporte: contadores de la hoja (o ceros si no existe). */
function ggResumen_() {
  var res = { porHacer: 0, porEnviar: 0, enviados: 0 };
  try {
    var h = SpreadsheetApp.getActive().getSheetByName(GG_HOJA);
    ggLeer_(h).forEach(function (f) { if (f.estado === GG_ENVIADO) res.enviados++; else if (f.casilla) res.porEnviar++; else res.porHacer++; });
  } catch (e) {}
  return res;
}

// ---- 28-nov (ella: "que Seller Center lea que ya hay mas guias y entonces se libere la venta de ventas grandes") ----
// La extension lee en Seller Center (SOLO LECTURA) cuantas guias tiene ya cada pedido de la hoja que sigue en POR HACER y lo manda aqui (guias_grandes_vistas).
// Si las guias son las necesarias (minimo 2), cubren TODAS las piezas del pedido y llevan 10 min sin cambiar (la extension lo mide), se marca sola la casilla
// GUIAS LISTAS: de ahi sigue el camino de siempre (POR ENVIAR -> la pagina ve las guias -> ENVIADO). Marcar la casilla a mano sigue funcionando igual.

/** Pura. "5 guias de 2 piezas" -> 5; vacio o ilegible -> 0. */
function ggNecesarias_(plan) {
  var m = /^\s*(\d+)\s*gu/i.exec(String(plan == null ? '' : plan));
  return m ? Number(m[1]) : 0;
}

/** Pura. obs = {guias, cubiertas}: ya hay guias suficientes? Piden: al menos las necesarias (minimo 2) y que cubran todas las piezas. */
function ggGuiasSuficientes_(obs, piezas, necesarias) {
  var g = Number(obs && obs.guias) || 0, c = Number(obs && obs.cubiertas) || 0, p = Number(piezas) || 0, n = Math.max(2, Number(necesarias) || 0);
  if (!(p > 0)) return { ok: false, motivo: 'la fila no dice cuantas piezas son' };
  if (g < n) return { ok: false, motivo: 'Seller Center ve ' + g + ' de ' + n + ' guias' };
  if (c < p) return { ok: false, motivo: 'las ' + g + ' guias cubren ' + c + ' de ' + p + ' piezas' };
  return { ok: true, motivo: g + ' guias que cubren ' + c + ' de ' + p + ' piezas' };
}

/** Pedidos que siguen en POR HACER (sin casilla): viajan a la extension para que lea sus guias en Seller Center. */
function ggPendientes_() {
  try {
    var h = SpreadsheetApp.getActive().getSheetByName(GG_HOJA);
    // 29-nov: tambien los POR ENVIAR (ya liberados): la extension los lee para ver si Seller Center ya los muestra enviados (se marcaron a mano o por otro lado) y cerrarlos.
    return ggLeer_(h).filter(function (f) { return f.estado !== GG_ENVIADO && f.piezas > 0 && (f.estado === GG_POR_ENVIAR || !f.casilla); })
      .map(function (f) { return { po: f.po, piezas: f.piezas, necesarias: ggNecesarias_(f.plan), porEnviar: f.estado === GG_POR_ENVIAR }; }).slice(0, 20);
  } catch (e) { return []; }
}

/** Web App guias_grandes_vistas: la extension cuenta cuantas guias ve Seller Center por pedido. En PRUEBA solo avisa; en REAL marca la casilla. */
function ggRecibirVistas_(p) {
  var err = csAutorizar_(p); if (err) return err;
  var real = p.modo === 'real', errG = String(p.error || '').replace(/[\r\n]+/g, ' ').slice(0, 160), vistos = [];
  (Array.isArray(p.vistos) ? p.vistos : []).slice(0, 40).forEach(function (v) {
    v = v || {};
    var po = String(v.po == null ? '' : v.po).replace(/\D/g, '');
    if (/^\d{9,20}$/.test(po)) vistos.push({ po: po, guias: Math.max(0, Math.floor(Number(v.guias) || 0)), cubiertas: Math.max(0, Math.floor(Number(v.cubiertas) || 0)), lineas: Math.max(0, Math.floor(Number(v.lineas) || 0)), enviadas: Math.max(0, Math.floor(Number(v.enviadas) || 0)), estable: v.estable === true });
  });
  var liberados = [], pos = [], notas = [], enviados = [], h = SpreadsheetApp.getActive().getSheetByName(GG_HOJA);
  if (h && vistos.length) {
    var filas = ggLeer_(h), m = escrMapaHoja_(h, GG_ENC.concat([GG_CASILLA]), 1).col, cC = m[normEnc_(GG_CASILLA)], cQ = m[normEnc_('QUE HACER')];
    var cuando = Utilities.formatDate(new Date(), TZ, 'dd/MM HH:mm');
    var cE = m[normEnc_('ESTADO')];
    vistos.forEach(function (v) {
      // 29-nov: Seller Center ya muestra TODAS las guias enviadas (y cubren las piezas): se cierra la fila como ENVIADO.
      var g = null;
      filas.forEach(function (x) { if (x.po === v.po && x.estado !== GG_ENVIADO) g = x; });
      if (g && v.lineas > 0 && v.enviadas === v.lineas && v.cubiertas >= g.piezas && g.piezas > 0) {
        enviados.push(v.po);
        if (real && cE) {
          h.getRange(g.fila, cE).setValue(GG_ENVIADO);
          if (cQ) h.getRange(g.fila, cQ).setValue('Listo: Seller Center ya muestra las ' + v.guias + ' guias enviadas (' + cuando + ').');
        }
        return;
      }
      var f = null;
      filas.forEach(function (x) { if (x.po === v.po && x.estado !== GG_ENVIADO && x.estado !== GG_POR_ENVIAR && !x.casilla) f = x; });
      if (!f) return;
      var d = ggGuiasSuficientes_(v, f.piezas, ggNecesarias_(f.plan));
      if (d.ok && v.estable) {
        liberados.push(v.po + ' (' + d.motivo + ')'); pos.push(v.po);
        if (real && cC) {
          h.getRange(f.fila, cC).setValue(true);
          notas.push({ fila: f.fila, texto: 'Liberado solo ' + cuando + ': Seller Center ya muestra ' + d.motivo + ' sin cambios. En la siguiente ronda se marca enviado (si la pagina ya ve sus guias).' });
        }
      } else if (real && cQ && v.guias > 0) {
        h.getRange(f.fila, cQ).setValue(d.ok ? 'Seller Center ya muestra ' + d.motivo + ' (' + cuando + '). Si no cambia en unos 10 min, se libera solo.'
          : d.motivo + ' (' + cuando + '). Cuando esten todas y pasen unos minutos se libera solo; o marca ' + GG_CASILLA + '.');
      }
    });
    if (real && enviados.length) { SpreadsheetApp.flush(); ggSincronizar_(); }
    if (real && notas.length) {
      SpreadsheetApp.flush();
      ggSincronizar_();   // la casilla pasa a POR ENVIAR y el aviso rojo se actualiza
      if (cQ) notas.forEach(function (n) { h.getRange(n.fila, cQ).setValue(n.texto); });
    }
  }
  if (enviados.length) {
    if (real) { logOk_(GG_ETAPA, 'Cerrados como ENVIADO (Seller Center ya los muestra enviados): ' + enviados.join(', '), { ordenes: enviados }); try { extAlertaFijaQuitar_(GG_ALERTA_FALLO); } catch (eq) {} }
    else logOk_(GG_ETAPA, 'PRUEBA (no cierra nada): se cerrarian como ENVIADO ' + enviados.join(', '));
  }
  if (liberados.length) {
    if (real) logOk_(GG_ETAPA, 'Liberados solos (Seller Center ya muestra las guias): ' + liberados.join(', '), { ordenes: pos });
    else logOk_(GG_ETAPA, 'PRUEBA (no libera nada): se liberarian ' + liberados.join(', '));
  }
  if (errG) logWarn_(GG_ETAPA, 'No pude leer las guias de los pedidos con muchas piezas en Seller Center: ' + errG);
  flushLog_();
  return { ok: true, liberados: liberados.length };
}
