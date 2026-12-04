/**
 * SubidaProgramada.gs · Envio AUTOMATICO de precios y killers a Walmart, 7:00, 12:00 y 17:00 (hora Mexico). 1-dic-2026.
 *
 * Ella: "que se mande en las mananas y en las tardes, 7 am y 5 pm, con sus tiempos para que cargue, y luego los killers
 * despues de precios generales. Ponle un boton de enviar pruebas".
 *
 * Como funciona (el Sheet NO sube nada: solo la extension de Chrome puede, con la sesion de Seller Center):
 *   1) La computadora con el TURNO ya le pregunta al Sheet (ext_turno) cada ~1 min. Si hay un envio por hacer, el Sheet le contesta
 *      "prog": {slot, espera_min}. Se le entrega UNA sola vez (con el candado del turno) y queda anotado en SPG_ESTADO.
 *   2) La extension corre lo mismo que "Subir ambos": arma y sube PRECIOS, espera SPG_ESPERA_MIN min y arma y sube KILLERS
 *      (el de killers se genera hasta entonces, con su propio inicio). Cada paso avisa con sub_resultado + el slot.
 *   3) Si precios falla, los killers NO salen y se avisa. Si ninguna computadora lo toma en SPG_AVISO_MIN, se avisa (extension + Log).
 *   Un envio que se tarda mas de SPG_VENTANA_MIN en tomarse se salta (precios de hace horas): se avisa, no se manda tarde.
 *   Si los precios del site tienen mas de SPG_PRECIOS_MAX_H horas, el envio programado NO se hace (se avisa).
 * Prueba: menu "Subir a Walmart (a mano) > 3 · Probar el envio programado" pide el mismo envio YA (la computadora con el turno lo toma en ~1 min).
 * Solo se entrega a extensiones con version >= SPG_VER_MIN (las anteriores no saben hacerlo).
 */

var SPG_HORAS = [7, 12, 17];          // horas (Mexico) de los envios automaticos
var SPG_VENTANA_MIN = 90;         // despues de esto, ese envio ya no se hace
var SPG_AVISO_MIN = 25;           // si nadie lo tomo (o quedo a medias) en este tiempo, se avisa y se reintenta una vez
var SPG_ESPERA_MIN = 8;           // entre precios y killers (ella pidio 5 como minimo; con 8 Walmart alcanza a procesar los precios del mismo SKU)
var SPG_PRECIOS_MAX_H = 3;        // precios del site mas viejos que esto: no se manda
var SPG_PRUEBA_VIGENTE_MIN = 10;  // la prueba pedida desde el menu se puede tomar durante este tiempo
var SPG_VER_MIN = '1.11.18';
var SPG_PROP = 'SPG_ESTADO';      // { slot, estado: entregado|precios|hecho|error|incierto|sin_tomar, hora, pc, intentos, prueba }
var SPG_PROP_PRUEBA = 'SPG_PRUEBA';

function spgDos_(n) { return (n < 10 ? '0' : '') + n; }

/** Pura. Version "1.11.18" >= minima. */
function spgVersionOk_(ver, min) {
  var a = String(ver || '').split('.').map(Number), b = String(min).split('.').map(Number);
  for (var i = 0; i < 3; i++) { var x = a[i] || 0, y = b[i] || 0; if (x !== y) return x > y; }
  return true;
}

/** Pura. El envio de hoy que ya toca: { slot:'2026-12-01 07', hora:7, inicio:Date, vencido:bool } o null (todavia no es la primera hora). */
function spgSlotVigente_(ahora, horas, ventanaMin) {
  var h = null;
  for (var i = 0; i < horas.length; i++) if (horas[i] <= ahora.getHours()) h = horas[i];
  if (h === null) return null;
  var inicio = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate(), h, 0, 0, 0);
  return { slot: ahora.getFullYear() + '-' + spgDos_(ahora.getMonth() + 1) + '-' + spgDos_(ahora.getDate()) + ' ' + spgDos_(h), hora: h, inicio: inicio,
           vencido: ahora.getTime() - inicio.getTime() > ventanaMin * 60000 };
}

/**
 * Pura. Decide si se le entrega un envio a la computadora que tiene el turno.
 * estado = lo anotado en SPG_PROP (o null); vig = spgSlotVigente_; pruebaMs = cuando se pidio la prueba (0 = ninguna).
 * Devuelve { entregar:bool, slot, prueba:bool, intento } .
 */
function spgDecidir_(estado, vig, ahoraMs, pruebaMs, ver) {
  var no = { entregar: false };
  if (!spgVersionOk_(ver, SPG_VER_MIN)) return no;
  if (pruebaMs && ahoraMs - pruebaMs <= SPG_PRUEBA_VIGENTE_MIN * 60000 && !(estado && estado.prueba === pruebaMs)) {
    return { entregar: true, slot: 'prueba-' + pruebaMs, prueba: true, intento: 1 };
  }
  if (!vig || vig.vencido) return no;
  if (!estado || estado.slot !== vig.slot) return { entregar: true, slot: vig.slot, prueba: false, intento: 1 };
  if (estado.estado === 'entregado' && ahoraMs - Number(estado.hora) > SPG_AVISO_MIN * 60000 && Number(estado.intentos) < 2) {
    return { entregar: true, slot: vig.slot, prueba: false, intento: Number(estado.intentos) + 1 };   // la computadora lo tomo pero no termino: un reintento
  }
  return no;
}

function spgLeer_() { try { return JSON.parse(props_().getProperty(SPG_PROP) || 'null'); } catch (e) { return null; } }
function spgGuardar_(o) { props_().setProperty(SPG_PROP, JSON.stringify(o)); }
function spgTextoSlot_(slot) { var m = String(slot).match(/ (\d\d)$/); return m ? Number(m[1]) + ':00' : String(slot); }

/**
 * Lo llama extTurno_ (ya con el candado del turno) para la computadora que tiene el turno.
 * Devuelve { slot, espera_min, prueba } o null. Nunca truena: si algo falla, el turno sigue como siempre.
 */
function spgPedido_(id, nombre, ver) {
  try {
    var ahora = new Date(), estado = spgLeer_();
    var prueba = Number(props_().getProperty(SPG_PROP_PRUEBA) || 0);
    var d = spgDecidir_(estado, spgSlotVigente_(ahora, SPG_HORAS, SPG_VENTANA_MIN), ahora.getTime(), prueba, ver);
    if (!d.entregar) return null;
    var nuevo = { slot: d.slot, estado: 'entregado', hora: ahora.getTime(), pc: nombre, intentos: d.intento };
    if (d.prueba) nuevo.prueba = prueba; else if (estado && estado.prueba) nuevo.prueba = estado.prueba;
    spgGuardar_(nuevo);
    logInfo_(SP_ETAPA, (d.prueba ? 'PRUEBA del envio programado' : 'Envio programado de las ' + spgTextoSlot_(d.slot)) + ': se lo entregue a ' + nombre + (d.intento > 1 ? ' (reintento ' + d.intento + ')' : '') + '. Precios, ' + SPG_ESPERA_MIN + ' min de espera y luego killers.');
    flushLog_();
    return { slot: d.slot, espera_min: SPG_ESPERA_MIN, prueba: !!d.prueba };
  } catch (e) { return null; }
}

var SPG_PROP_HIST = 'SPG_HIST';   // ultimas subidas a Walmart: [{ slot, tipo, res, hora }]  (slot: 'AAAA-MM-DD HH' | 'prueba-...' | 'manual')
/** Anota en el historial (para el Reporte) cada resultado de subida, sea del horario, de la prueba o a mano. Nunca truena. */
function spgHist_(slot, tipo, res, n) {
  try {
    var h = []; try { h = JSON.parse(props_().getProperty(SPG_PROP_HIST) || '[]') || []; } catch (e0) { h = []; }
    h.push({ slot: String(slot || 'manual').slice(0, 40), tipo: String(tipo || '').slice(0, 10), res: String(res || '').slice(0, 12), hora: Date.now(), n: Number(n) || 0 });
    props_().setProperty(SPG_PROP_HIST, JSON.stringify(h.slice(-16)));
  } catch (e) {}
}

/** Lo llama spRecibirResultado_ cuando la extension manda el slot. tipo: precios | killers. */
function spgResultado_(slot, tipo, res, detalle) {
  try {
    var e = spgLeer_();
    if (!e || e.slot !== slot) return;
    var hora = spgTextoSlot_(slot), que = e.prueba ? 'La PRUEBA del envio programado' : 'El envio de las ' + hora;
    var clave = 'spg-' + slot;
    if (res === 'subido') {
      e.estado = tipo === 'killers' ? 'hecho' : 'precios'; e.hora = Date.now();
      if (tipo === 'killers') extAlertaFijaQuitar_(clave);
      logOk_(SP_ETAPA, que + ': ' + (tipo === 'killers' ? 'precios y killers enviados a Walmart. Listo.' : 'precios enviados; los killers salen en ' + SPG_ESPERA_MIN + ' min.'));
    } else {
      e.estado = res === 'incierto' ? 'incierto' : 'error'; e.hora = Date.now();
      var txt = que + ': ' + (tipo === 'precios' ? 'los PRECIOS no se confirmaron' : 'los KILLERS no se confirmaron') + (tipo === 'precios' ? ' (los killers no salieron)' : '') + '. Revisa Actividad de carga en Seller Center' + (res === 'sin_sesion' ? ' (entra con tu codigo 2FA)' : '') + '.';
      logWarn_(SP_ETAPA, txt + (detalle ? ' ' + String(detalle).slice(0, 200) : ''));
      extAlertaFija_(clave, txt);
    }
    spgGuardar_(e); flushLog_();
  } catch (e2) {}
}

/** Cada 15 min (corridasVigilar_): avisa si un envio no salio (nadie lo tomo, quedo a medias, o los killers no salieron). */
function spgVigilar_() {
  try {
    var ahora = new Date(), vig = spgSlotVigente_(ahora, SPG_HORAS, 8 * 60), e = spgLeer_();
    if (!vig) return;
    var pasaron = ahora.getTime() - vig.inicio.getTime();
    if (pasaron < SPG_AVISO_MIN * 60000) return;
    var clave = 'spg-' + vig.slot, hora = spgTextoSlot_(vig.slot), txt = '';
    // 2-dic: una subida hecha DESPUES de las 7:00 (prueba del menu, o la del turno con otro slot) ya cubre el horario: no avisar "nadie lo tomo" ni dejar la alerta vieja puesta.
    if (e && e.slot !== vig.slot && Number(e.hora) >= vig.inicio.getTime()) { try { extAlertaFijaQuitar_(clave); } catch (e9) {} return; }
    if (!e || e.slot !== vig.slot) { txt = 'El envio de precios de las ' + hora + ' NO salio: ninguna computadora lo tomo (revisa que la del turno este prendida con Chrome). Pulsa Subir ambos en la extension.'; }
    else if (e.estado === 'entregado' && ahora.getTime() - Number(e.hora) > SPG_AVISO_MIN * 60000 && Number(e.intentos) >= 2) { txt = 'El envio de las ' + hora + ' se entrego a ' + e.pc + ' pero no termino. Revisa Seller Center y pulsa Subir ambos si falta.'; }
    else if (e.estado === 'precios' && ahora.getTime() - Number(e.hora) > (SPG_ESPERA_MIN + 20) * 60000) { txt = 'Los precios de las ' + hora + ' salieron pero los KILLERS no. Pulsa Subir killers en la extension.'; }
    if (!txt) return;
    if (e && e.slot === vig.slot && e.avisado) return;
    var n = e && e.slot === vig.slot ? e : { slot: vig.slot, estado: 'sin_tomar', hora: ahora.getTime(), pc: '', intentos: 0 };
    n.avisado = true; spgGuardar_(n);
    logWarn_(SP_ETAPA, txt); extAlertaFija_(clave, txt); flushLog_();
  } catch (e) {}
}

/** Menu: pide el envio programado AHORA (prueba). La computadora con el turno lo toma en ~1 min. */
function spMenuProbarProgramado() {
  var ui = SpreadsheetApp.getUi();
  var r = ui.alert('Probar el envio programado',
    'Esto manda DE VERDAD a Walmart: sube los precios, espera ' + SPG_ESPERA_MIN + ' min y sube los killers (lo mismo que sale a las 7:00 y 5:00 pm).\n\n' +
    'Lo hace la computadora que tiene el turno (con Chrome prendido y Seller Center con sesion). ¿Lo mando ahora?', ui.ButtonSet.YES_NO);
  if (r !== ui.Button.YES) return;
  props_().setProperty(SPG_PROP_PRUEBA, String(Date.now()));
  logInfo_(SP_ETAPA, 'Pediste la PRUEBA del envio programado desde el menu. La computadora con el turno la toma en ~1 min.'); flushLog_();
  dlgInfo_('Prueba pedida', 'Listo. En 1 o 2 minutos la computadora con el turno empieza: precios, ' + SPG_ESPERA_MIN + ' min de espera y luego killers.\nMira el avance en la hoja Log (etapa SUBIDA) o en el panel de la extension.\nSi en 5 minutos no empezo, abre la extension y pulsa Subir ambos.', 'ok');
}
