// t128: SOBREVENTA WFS cruzada con Seller Center (29-nov, ella): la extension lee el estado real (solo lectura) y el Sheet lo cruza. Nada real.
const fs = require('fs'), vm = require('vm'), path = require('path');
let ok = 0, bad = 0; const t = (c, m) => { c ? ok++ : (bad++, console.log('FALLA', m)); };
const dir = path.join(__dirname, '..'), src = n => fs.readFileSync(path.join(dir, n), 'utf8');
const gs = src('apps-script/SobreventaWfs.gs'), bg = src('extension-cookie/background.js');

// ---- Sheet: puras ----
function ctxNuevo() {
  const props = {};
  const c = { console, Number, String, Object, Array, Math, isFinite, RegExp, JSON, Date, props };
  vm.createContext(c); vm.runInContext(gs, c);
  c.sobProp_ = k => props[k] || ''; c.sobSetProp_ = (k, v) => { props[k] = String(v); };
  c.csAutorizar_ = p => (p && p.clave === 'ok' ? null : { ok: false, error: 'mala_clave' });
  const logs = []; c.logOk_ = (e, m) => logs.push('OK ' + m); c.logWarn_ = (e, m) => logs.push('WARN ' + m); c.flushLog_ = () => {}; c.logs = logs;
  c.LockService = { getScriptLock: () => ({ tryLock: () => true, releaseLock: () => {} }) };
  c.swAnalizar_ = () => ({ n: 3, porQue: { 'WFS la surtio · Odoo sin stock WFS': 3 } });
  return c;
}
const c = ctxNuevo(); const R = x => vm.runInContext(x, c);
t(R("swEstadoSc_(['Delivered'])") === 'DELIVERED' && R("swEstadoSc_(['Delivered','Canceled'])") === 'DELIVERED' && R("swEstadoSc_(['Shipped','Canceled'])") === 'SHIPPED' && R("swEstadoSc_(['Canceled','Canceled'])") === 'CANCELED' && R("swEstadoSc_(['Acknowledged'])") === 'ACKNOWLEDGED' && R("swEstadoSc_([])") === '' && R("swEstadoSc_(null)") === '', 'swEstadoSc_: entregada manda sobre cancelada; todo cancelado = CANCELED; vacio = vacio');

// swRecibirSc_
let r = c.swRecibirSc_({ clave: 'mala', vistos: [{ ref: '600000096234051', canal: 'WFS', estados: ['Delivered'] }] });
t(r.error === 'mala_clave' && !c.props.SW_SC, 'clave mala: no guarda nada');
r = c.swRecibirSc_({ clave: 'ok', vistos: [{ ref: '600000096234051', canal: 'WFS', estados: ['Delivered'] }, { ref: '600000131127099', canal: 'WFS', estados: ['Delivered', 'Canceled'] }, { ref: 'abc', estados: ['Delivered'] }, { ref: '600000000000001', estados: [] }] });
const sc = JSON.parse(c.props.SW_SC || '{}');
t(r.ok && r.guardados === 2 && sc['600000096234051'].e === 'DELIVERED' && sc['600000096234051'].c === 'WFS' && sc['600000131127099'].e === 'DELIVERED' && !sc['600000000000001'] && !sc.abc, 'guarda solo pedidos validos con estado: ' + JSON.stringify(sc));
t(c.logs.some(l => /Seller Center leyo 2 pedido/.test(l)), 'lo anota en el Log y vuelve a cruzar');
// tope de referencias guardadas
const muchos = []; for (let i = 0; i < 60; i++) muchos.push({ ref: '6000000' + String(10000000 + i), canal: 'WFS', estados: ['Delivered'] });
c.swRecibirSc_({ clave: 'ok', vistos: muchos }); c.swRecibirSc_({ clave: 'ok', vistos: muchos.map(x => Object.assign({}, x, { ref: x.ref.replace('6000000', '6000001') })) }); c.swRecibirSc_({ clave: 'ok', vistos: muchos.map(x => Object.assign({}, x, { ref: x.ref.replace('6000000', '6000002') })) });
t(Object.keys(JSON.parse(c.props.SW_SC)).length <= 120 && c.props.SW_SC.length < 9000, 'la propiedad guardada no pasa de 120 referencias ni de 9 KB: ' + Object.keys(JSON.parse(c.props.SW_SC)).length + ' / ' + c.props.SW_SC.length);
// datos viejos (+7 dias) se descartan al leer
c.props.SW_SC = JSON.stringify({ '600000000000010': { e: 'DELIVERED', c: 'WFS', t: Date.now() - 8 * 86400000 }, '600000000000011': { e: 'SHIPPED', c: 'WFS', t: Date.now() } });
t(Object.keys(R('swScLeer_(Date.now())')).join() === '600000000000011', 'swScLeer_: descarta lo de mas de 7 dias');

// ---- cruce completo: swClasificar_ con lo que viene de Seller Center ----
const sit = { estatus: 'DELIVERED', norm: '', canal: 'fulfillment', envio: 'Seller Center', fecha: '', folio: '', sc: true };
c.sit = sit;
let q = R("swClasificar_(sit, 1, 0, undefined, Date.now())"); t(q[0] === 'WFS la surtio · Odoo sin stock WFS' && /Cargar stock WFS/.test(q[1]), 'entregada en Seller Center y sin stock WFS en Odoo: "WFS la surtio"/cargar stock y validar: ' + JSON.stringify(q));
c.sit2 = { estatus: 'CANCELED', norm: 'cancelada', canal: 'fulfillment', fecha: '' };
q = R("swClasificar_(sit2, 1, 0, undefined, Date.now())"); t(q[0] === 'Cancelada en Walmart' && q[1] === 'Cancelar en Odoo', 'cancelada en Seller Center: cancelar en Odoo');
q = R("swClasificar_(sit, 1, 5, undefined, Date.now())"); t(/hay stock WFS/.test(q[0]), 'entregada y con stock WFS: comprobar y validar');

// ---- swAnalizar_ completa con hoja simulada: la fila "No esta en el site" se resuelve con Seller Center ----
(function () {
  const cc = ctxNuevo();
  const enc = ['Referencia', 'Desde', 'Documento origen', 'SKU', 'Qty demandada', 'Fecha programada', 'ESTADO WM'];
  const filas = [['W-1', 'W-ELE/Existencias', '600000096234051.0', 'SON-A', 1, '2026-06-08', ''], ['W-2', 'W-ELE/Existencias', '600000131127099', 'NIN-B', 2, '2026-11-03', '']];
  let escrito = null;
  delete cc.swAnalizar_; vm.runInContext(gs, cc);   // la real
  cc.colsHoja_ = (h, nombres) => { const o = {}; nombres.forEach(n => { o[n] = enc.indexOf(n); }); return o; };
  const h = { getLastRow: () => 3, getLastColumn: () => enc.length, getRange: () => ({ getValues: () => filas.map(f => f.slice()) }) };
  cc.SpreadsheetApp = { getActive: () => ({ getSheetByName: () => h }) };
  cc.sobNum_ = x => Number(x) || 0; cc.peFecha_ = x => new Date(x); cc.vhFecha_ = x => new Date(x);
  cc.CacheService = { getScriptCache: () => ({ getAll: () => ({}), putAll: () => {} }) };
  cc.cpLeerSitio_ = () => ({ porFolio: {}, ruta: 'x' });   // el site contesta y no tiene nada
  cc.swStockOdoo_ = () => ({ 'SON-A': 0, 'NIN-B': 0 }); cc.swTraslados_ = () => ({});
  cc.sha256_ = x => x; cc.sobProp_ = k => cc.props[k] || ''; cc.sobSetProp_ = (k, v) => { cc.props[k] = String(v); };
  cc.vdEscribir_ = (hh, encs, rows) => { escrito = { encs, rows }; };
  let res = vm.runInContext('swAnalizar_()', cc);
  t(res.porQue['No esta en el site'] === 2, 'sin Seller Center: las 2 salen "No esta en el site": ' + JSON.stringify(res.porQue));
  cc.props.SW_SC = JSON.stringify({ '600000096234051': { e: 'DELIVERED', c: 'WFS', t: Date.now() }, '600000131127099': { e: 'CANCELED', c: 'WFS', t: Date.now() } });
  res = vm.runInContext('swAnalizar_()', cc);
  const iq = escrito.encs.indexOf('QUE PASO'), ia = escrito.encs.indexOf('ACCION'), ie = escrito.encs.indexOf('ESTADO WM');
  t(escrito.rows[0][iq] === 'WFS la surtio · Odoo sin stock WFS' && /Cargar stock WFS/.test(escrito.rows[0][ia]) && escrito.rows[0][ie] === 'DELIVERED' && escrito.rows[1][iq] === 'Cancelada en Walmart' && escrito.rows[1][ia] === 'Cancelar en Odoo', 'con Seller Center: entregada -> cargar stock y validar; cancelada -> cancelar en Odoo: ' + JSON.stringify(escrito.rows.map(r => [r[ie], r[iq], r[ia]])));
  // swRefsParaSc_: lo que ya tiene ESTADO WM no viaja; lo reciente de Seller Center tampoco
  const filas2 = [['W-1', 'u', '600000096234051.0', 'S', 1, 'f', 'Delivered'], ['W-2', 'u', '600000131127099', 'S', 1, 'f', ''], ['W-3', 'u', '600000099999999', 'S', 1, 'f', ''], ['W-4', 'u', 'texto', 'S', 1, 'f', '']];
  h.getRange = () => ({ getValues: () => filas2 }); h.getLastRow = () => 5;
  cc.props.SW_SC = JSON.stringify({ '600000131127099': { e: 'DELIVERED', c: 'WFS', t: Date.now() } });
  t(vm.runInContext('swRefsParaSc_()', cc).join() === '600000099999999', 'swRefsParaSc_: solo lo que no tiene estado ni lectura reciente de Seller Center');
  cc.props.SW_SC = JSON.stringify({ '600000131127099': { e: 'DELIVERED', c: 'WFS', t: Date.now() - 13 * 3600000 } });
  t(vm.runInContext('swRefsParaSc_()', cc).join() === '600000131127099,600000099999999', 'una lectura de mas de 12 h se vuelve a pedir');
})();

// ---- rutas ----
t(/accion === 'sobreventa_sc_vistos'\) return json_\(swRecibirSc_\(cuerpo\)\)/.test(src('apps-script/WebAPI.gs')), 'ruta sobreventa_sc_vistos en el Web App');
t(/sobreventaRefs: \(typeof swRefsParaSc_ === 'function' \? swRefsParaSc_\(\) : \[\]\)/.test(src('apps-script/GuiasAuto.gs')), 'guias_lista entrega sobreventaRefs');

// ---- extension: enWfsEstados simulada ----
const mf = /async function enWfsEstados\(refs\) \{[\s\S]*?\n\}\n/.exec(bg);
t(!!mf, 'enWfsEstados existe');
function correr(refs, respuestas, opts) {
  opts = opts || {};
  const llamadas = [];
  const fetchSim = async (u, o) => { llamadas.push({ u, o }); const x = respuestas.shift() || { cuerpo: { data: { get_orders_getAllOrders: { orderInfo: { purchaseOrders: [] } } } } }; return { status: x.status || 200, text: async () => typeof x.cuerpo === 'string' ? x.cuerpo : JSON.stringify(x.cuerpo) }; };
  const env = { document: { cookie: opts.sinCookie ? '' : 'XSRF-TOKEN=abc' }, localStorage: { getItem: () => JSON.stringify({ ev1: { tmxId: 'TM1' } }) }, crypto: { randomUUID: () => 'u', getRandomValues: a => a }, fetch: fetchSim, setTimeout: (f) => { f(); return 0; }, Set, JSON, Array, Object, String, Number, Date, RegExp, Promise };
  const fn = new Function(...Object.keys(env), mf[0] + '; return enWfsEstados;')(...Object.values(env));
  return fn(refs).then(res => ({ res, llamadas }));
}
const orden = (ref, lines) => ({ data: { get_orders_getAllOrders: { orderInfo: { purchaseOrders: [{ purchaseOrderId: '609116155353449', customerOrderId: ref, poLines: lines }] } } } });
(async () => {
  let x = await correr(['600000096234051'], [{ cuerpo: orden('600000096234051', [{ poLineStatus: 'Delivered', quantity: 1 }]) }]);
  t(x.res.sesion && x.res.resultados[0].canal === 'WFS' && x.res.resultados[0].estados.join() === 'Delivered' && x.llamadas.length === 1, 'pedido WFS entregado: 1 consulta, canal WFS: ' + JSON.stringify(x.res));
  const b = JSON.parse(x.llamadas[0].o.body);
  t(b.variables.params.orderNumber === '600000096234051' && b.variables.params.fulfilmentType[0] === 'WFS' && /^query get_orders_getAllOrders/.test(b.query) && !/mutation|update_|ship|cancel_/i.test(b.query.replace(/poLineStatus/g, '')) && x.llamadas[0].o.headers.pxqueryname === 'get_orders_getAllOrders', 'solo consulta de LECTURA por orderNumber + WFS, sin mutaciones');
  x = await correr(['600000140235528'], [{ cuerpo: { data: { get_orders_getAllOrders: { orderInfo: { purchaseOrders: [] } } } } }, { cuerpo: orden('600000140235528', [{ poLineStatus: 'Shipped', quantity: 1 }]) }]);
  t(x.llamadas.length === 2 && JSON.parse(x.llamadas[1].o.body).variables.params.fulfilmentType[0] === 'Seller' && x.res.resultados[0].canal === 'SELLER' && x.res.resultados[0].estados.join() === 'Shipped', 'si WFS no lo tiene, prueba como Seller');
  x = await correr(['600000000000123'], []);
  t(x.res.resultados[0].error === 'no_encontrado' && x.res.resultados[0].canal === '', 'no existe en ninguno: no_encontrado');
  x = await correr(['600000131127099'], [{ cuerpo: { data: { get_orders_getAllOrders: { orderInfo: { purchaseOrders: [{ purchaseOrderId: '1', customerOrderId: '600000999999999', poLines: [{ poLineStatus: 'Delivered' }] }] } } } } }, { cuerpo: { data: { get_orders_getAllOrders: { orderInfo: { purchaseOrders: [] } } } } }]);
  t(x.res.resultados[0].error === 'no_encontrado', 'solo toma pedidos cuyo customerOrderId es el pedido buscado');
  x = await correr(['600000096234051', 'abc', '12345'], [{ cuerpo: orden('600000096234051', [{ poLineStatus: 'Delivered' }]) }]);
  t(x.res.resultados.length === 1, 'referencias mal formadas se descartan');
  x = await correr(['600000096234051', '600000096402896'], [{ status: 403, cuerpo: 'Request Rejected' }, { cuerpo: orden('600000096402896', [{ poLineStatus: 'Delivered' }]) }]);
  t(x.res.antibot === true && x.res.resultados.length === 1 && x.llamadas.length === 1, 'antibot (403): se detiene sin insistir');
  x = await correr(['600000096234051'], [], { sinCookie: true });
  t(x.res.sesion === false && x.llamadas.length === 0, 'sin sesion de Seller Center: no consulta');
  // ---- gaCiclo: lee sobreventaRefs, corre enWfsEstados y manda sobreventa_sc_vistos ----
  t(/lista\.sobreventaRefs[\s\S]{0,1500}func: enWfsEstados[\s\S]{0,1800}accion: 'sobreventa_sc_vistos'/.test(bg), 'gaCiclo lee sobreventaRefs, corre enWfsEstados en Seller Center y avisa al Sheet');
  t(!/accion: 'sobreventa_sc_vistos'[^\n]*(cancel|ship|mutation)/i.test(bg), 'el aviso al Sheet no lleva acciones de escritura');
  console.log('t128 ok ' + ok + (bad ? ' FALLAS ' + bad : '')); process.exit(bad ? 1 : 0);
})();
