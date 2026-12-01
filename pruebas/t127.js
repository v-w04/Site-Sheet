// t127: LIBERACION AUTOMATICA de Guias grandes (28-nov, ella): Seller Center ya muestra las guias -> se marca sola la casilla. + puente de solo lectura de Rastreo. Nada real.
const fs = require('fs'), vm = require('vm'), path = require('path');
let ok = 0, bad = 0; const t = (c, m) => { c ? ok++ : (bad++, console.log('FALLA', m)); };
const dir = path.join(__dirname, '..'), src = n => fs.readFileSync(path.join(dir, n), 'utf8');
const gs = src('apps-script/GuiasGrandes.gs'), bg = src('extension-cookie/background.js');

// ---- Sheet: funciones puras ----
const ctx = { console, Number, String, Object, Array, Math, isFinite, RegExp, JSON, Date, TZ: 'America/Mexico_City' }; vm.createContext(ctx);
vm.runInContext(gs, ctx);
const R = c => vm.runInContext(c, ctx);
t(R("ggNecesarias_('3 guias de hasta 4 piezas (peso)')") === 3 && R("ggNecesarias_('5 guias de 2 piezas')") === 5 && R("ggNecesarias_('')") === 0 && R("ggNecesarias_(null)") === 0 && R("ggNecesarias_('genera guias')") === 0, 'ggNecesarias_ lee el numero del plan');
let d = R("ggGuiasSuficientes_({guias:3,cubiertas:10},10,3)"); t(d.ok === true && /3 guias que cubren 10 de 10/.test(d.motivo), 'su pedido real: 3 guias (4+3+3) cubren 10 de 10: ' + JSON.stringify(d));
d = R("ggGuiasSuficientes_({guias:2,cubiertas:10},10,3)"); t(d.ok === false && /2 de 3 guias/.test(d.motivo), 'faltan guias: no libera');
d = R("ggGuiasSuficientes_({guias:3,cubiertas:8},10,3)"); t(d.ok === false && /cubren 8 de 10/.test(d.motivo), 'las guias no cubren todas las piezas: no libera');
d = R("ggGuiasSuficientes_({guias:1,cubiertas:10},10,0)"); t(d.ok === false, 'una sola guia nunca basta (minimo 2) aunque el plan no diga cuantas');
d = R("ggGuiasSuficientes_({guias:2,cubiertas:6},6,0)"); t(d.ok === true, 'plan sin numero: 2 guias que cubren todo bastan');
d = R("ggGuiasSuficientes_({guias:4,cubiertas:10},10,3)"); t(d.ok === true, 'mas guias de las necesarias que cubren todo: libera');
d = R("ggGuiasSuficientes_({guias:3,cubiertas:10},0,3)"); t(d.ok === false, 'fila sin piezas: no libera');

// ---- Sheet: ggRecibirVistas_ con hoja simulada ----
function montar(filas, modo) {
  const calls = { set: [], log: [], sinc: 0 };
  const c2 = { console, Number, String, Object, Array, Math, isFinite, RegExp, JSON, Date, TZ: 'x', GG_HOJA: undefined };
  vm.createContext(c2); vm.runInContext(gs, c2);
  c2.csAutorizar_ = () => null; c2.normEnc_ = x => String(x).toUpperCase();
  c2.escrMapaHoja_ = () => ({ col: { 'GUIAS LISTAS': 9, 'QUE HACER': 7, 'ESTADO': 1 } });
  c2.ggLeer_ = () => filas.map(f => Object.assign({}, f));
  c2.ggSincronizar_ = () => { calls.sinc++; };
  c2.Utilities = { formatDate: () => '28/11 22:00' };
  const h = { getRange: (r, c) => ({ setValue: v => calls.set.push([r, c, v]) }) };
  c2.SpreadsheetApp = { getActive: () => ({ getSheetByName: () => h }), flush() {} };
  c2.logOk_ = (e, m) => calls.log.push(['ok', m]); c2.logWarn_ = (e, m) => calls.log.push(['warn', m]); c2.logErr_ = (e, m) => calls.log.push(['err', m]); c2.flushLog_ = () => {};
  return { c2, calls };
}
const fila = (o) => Object.assign({ fila: 5, po: '609133311228293', estado: 'POR HACER', casilla: false, piezas: 10, plan: '3 guias de hasta 4 piezas' }, o);
let M = montar([fila()]);
let r = M.c2.ggRecibirVistas_({ modo: 'real', vistos: [{ po: '609133311228293', guias: 3, cubiertas: 10, estable: true }] });
t(r.ok && r.liberados === 1 && M.calls.set.some(x => x[0] === 5 && x[1] === 9 && x[2] === true), 'REAL + estable + suficientes: marca la casilla GUIAS LISTAS');
t(M.calls.sinc === 1 && M.calls.set[M.calls.set.length - 1][1] === 7 && /Liberado solo/.test(M.calls.set[M.calls.set.length - 1][2]), 'sincroniza y deja la nota en QUE HACER despues');
t(M.calls.log.some(x => x[0] === 'ok' && /Liberados solos/.test(x[1])), 'queda en el Log');
M = montar([fila()]); r = M.c2.ggRecibirVistas_({ modo: 'prueba', vistos: [{ po: '609133311228293', guias: 3, cubiertas: 10, estable: true }] });
t(r.liberados === 1 && M.calls.set.length === 0 && M.calls.log.some(x => /PRUEBA \(no libera nada\)/.test(x[1])), 'PRUEBA: solo avisa, no escribe nada en la hoja');
M = montar([fila()]); r = M.c2.ggRecibirVistas_({ modo: 'real', vistos: [{ po: '609133311228293', guias: 3, cubiertas: 10, estable: false }] });
t(r.liberados === 0 && !M.calls.set.some(x => x[1] === 9) && M.calls.set.some(x => x[1] === 7 && /se libera solo/.test(x[2])), 'suficientes pero NO estables (menos de 10 min): espera y lo dice');
M = montar([fila()]); r = M.c2.ggRecibirVistas_({ modo: 'real', vistos: [{ po: '609133311228293', guias: 1, cubiertas: 10, estable: true }] });
t(r.liberados === 0 && !M.calls.set.some(x => x[1] === 9) && M.calls.set.some(x => /1 de 3 guias/.test(String(x[2]))), 'solo 1 de 3 guias: no libera y dice cuantas ve');
M = montar([fila({ estado: 'POR ENVIAR', casilla: true })]); r = M.c2.ggRecibirVistas_({ modo: 'real', vistos: [{ po: '609133311228293', guias: 3, cubiertas: 10, estable: true }] });
t(r.liberados === 0 && M.calls.set.length === 0, 'fila que ya tiene la casilla (o ya esta POR ENVIAR): no la toca');
M = montar([fila()]); r = M.c2.ggRecibirVistas_({ modo: 'real', vistos: [{ po: '600000000000999', guias: 3, cubiertas: 10, estable: true }, { po: 'abc', guias: 9 }] });
t(r.liberados === 0 && M.calls.set.length === 0, 'pedido que no esta en la hoja o PO mal formado: se ignora');
M = montar([fila()]); r = M.c2.ggRecibirVistas_({ modo: 'real', vistos: [], error: 'antibot' });
t(M.calls.log.some(x => x[0] === 'warn' && /antibot/.test(x[1])), 'error de la extension: queda como aviso en el Log');
M = montar([fila()]); M.c2.csAutorizar_ = () => ({ ok: false, error: 'mala_clave' });
t(M.c2.ggRecibirVistas_({ modo: 'real', vistos: [{ po: '609133311228293', guias: 3, cubiertas: 10, estable: true }] }).error === 'mala_clave' && M.calls.set.length === 0, 'sin clave valida no hace nada');
// 29-nov: si Seller Center ya muestra todo enviado, la fila se cierra sola
M = montar([fila({ estado: 'POR ENVIAR', casilla: true })]); r = M.c2.ggRecibirVistas_({ modo: 'real', vistos: [{ po: '609133311228293', guias: 3, cubiertas: 10, lineas: 3, enviadas: 3, estable: true }] });
t(M.calls.set.some(x => x[0] === 5 && x[1] === 1 && x[2] === 'ENVIADO') && M.calls.set.some(x => x[1] === 7 && /Seller Center ya muestra las 3 guias enviadas/.test(String(x[2]))) && M.calls.sinc >= 1 && M.calls.log.some(l => /Cerrados como ENVIADO/.test(l[1])), 'POR ENVIAR con las 3 guias ya enviadas en Seller Center: pasa a ENVIADO y lo anota');
M = montar([fila({ estado: 'POR ENVIAR', casilla: true })]); r = M.c2.ggRecibirVistas_({ modo: 'real', vistos: [{ po: '609133311228293', guias: 3, cubiertas: 10, lineas: 3, enviadas: 2, estable: true }] });
t(!M.calls.set.some(x => x[2] === 'ENVIADO'), 'si falta una guia por enviar: no cierra');
M = montar([fila({ estado: 'POR ENVIAR', casilla: true })]); r = M.c2.ggRecibirVistas_({ modo: 'real', vistos: [{ po: '609133311228293', guias: 2, cubiertas: 7, lineas: 2, enviadas: 2, estable: true }] });
t(!M.calls.set.some(x => x[2] === 'ENVIADO'), 'enviadas pero no cubren todas las piezas: no cierra');
M = montar([fila({ estado: 'POR ENVIAR', casilla: true })]); r = M.c2.ggRecibirVistas_({ modo: 'prueba', vistos: [{ po: '609133311228293', guias: 3, cubiertas: 10, lineas: 3, enviadas: 3, estable: true }] });
t(M.calls.set.length === 0 && M.calls.log.some(l => /PRUEBA \(no cierra nada\)/.test(l[1])), 'PRUEBA: solo avisa que cerraria, no escribe');
M = montar([fila({ estado: 'ENVIADO', casilla: true })]); r = M.c2.ggRecibirVistas_({ modo: 'real', vistos: [{ po: '609133311228293', guias: 3, cubiertas: 10, lineas: 3, enviadas: 3, estable: true }] });
t(M.calls.set.length === 0, 'fila ya ENVIADO: no se toca');
// ggPendientes_
const cP = { console, Number, String, Object, Array, Math, isFinite, RegExp, JSON, Date }; vm.createContext(cP); vm.runInContext(gs, cP);
cP.SpreadsheetApp = { getActive: () => ({ getSheetByName: () => ({}) }) };
cP.ggLeer_ = () => [fila(), fila({ po: '609000000000001', estado: 'POR ENVIAR', casilla: true }), fila({ po: '609000000000002', estado: 'ENVIADO' }), fila({ po: '609000000000003', piezas: 0 }), fila({ po: '609000000000004', plan: '' })];
const pe = vm.runInContext('ggPendientes_()', cP);
t(pe.length === 3 && pe[0].po === '609133311228293' && pe[0].necesarias === 3 && pe[0].porEnviar === false && pe[1].po === '609000000000001' && pe[1].porEnviar === true && pe[2].necesarias === 0, 'ggPendientes_: POR HACER sin casilla + los POR ENVIAR, con piezas, sin los ENVIADO: ' + JSON.stringify(pe));

// ---- rutas y campos ----
t(/accion === 'guias_grandes_vistas'\) return json_\(ggRecibirVistas_\(cuerpo\)\)/.test(src('apps-script/WebAPI.gs')), 'ruta guias_grandes_vistas en el Web App');
t(/grandesPendientes: ggPendientes_\(\)/.test(src('apps-script/GuiasAuto.gs')), 'guias_lista entrega grandesPendientes');

// ---- extension: enGuiasGrandes simulada ----
const mf = /async function enGuiasGrandes\(ordenes\) \{[\s\S]*?\n\}\n/.exec(bg);
t(!!mf, 'enGuiasGrandes existe');
function correr(po, respuestas, opts) {
  opts = opts || {};
  const llamadas = [];
  const fetchSim = async (u, o) => { llamadas.push({ u, o }); const x = respuestas.shift(); return { status: x.status || 200, text: async () => typeof x.cuerpo === 'string' ? x.cuerpo : JSON.stringify(x.cuerpo) }; };
  const env = { document: { cookie: opts.sinCookie ? '' : 'XSRF-TOKEN=abc' }, localStorage: { getItem: () => JSON.stringify({ ev1: { tmxId: 'TM1' } }) }, crypto: { randomUUID: () => 'u', getRandomValues: a => a }, fetch: fetchSim, setTimeout: (f) => { f(); return 0; }, Set, JSON, Array, Object, String, Number, Date, RegExp, Promise };
  const fn = new Function(...Object.keys(env), mf[0] + '; return enGuiasGrandes;')(...Object.values(env));
  return fn(po).then(res => ({ res, llamadas }));
}
const ordenOk = lines => ({ data: { get_orders_getAllOrders: { orderInfo: { purchaseOrders: [{ purchaseOrderId: '609133311228293', poLines: lines }] } } } });
(async () => {
  let x = await correr(['609133311228293'], [{ cuerpo: ordenOk([{ poLineStatus: 'Acknowledged', quantity: 4, shipmentInfo: { trackingNo: '276' } }, { poLineStatus: 'Acknowledged', quantity: 3, shipmentInfo: { trackingNo: '210' } }, { poLineStatus: 'Acknowledged', quantity: 3, shipmentInfo: { trackingNo: '243' } }]) }]);
  t(x.res.sesion && x.res.resultados[0].guias === 3 && x.res.resultados[0].cubiertas === 10 && !x.res.resultados[0].error, 'su pedido: 3 guias que cubren 10 piezas: ' + JSON.stringify(x.res));
  const b = JSON.parse(x.llamadas[0].o.body);
  t(b.variables.params.isDetailPage === true && b.variables.params.poNumber === '609133311228293' && /^query get_orders_getAllOrders/.test(b.query) && !/mutation|update_/.test(b.query) && x.llamadas[0].o.headers.pxqueryname === 'get_orders_getAllOrders' && x.llamadas.length === 1, 'solo una consulta de LECTURA (isDetailPage), sin mutaciones');
  x = await correr(['609133311228293'], [{ cuerpo: ordenOk([{ poLineStatus: 'Acknowledged', quantity: 10, shipmentInfo: { trackingNo: null } }]) }]);
  t(x.res.resultados[0].guias === 0 && x.res.resultados[0].cubiertas === 0, 'sin guias todavia: 0');
  x = await correr(['609133311228293'], [{ cuerpo: ordenOk([{ poLineStatus: 'Acknowledged', quantity: 10, shipmentInfo: { trackingNo: '243' } }]) }]);
  t(x.res.resultados[0].guias === 1 && x.res.resultados[0].cubiertas === 10, 'una guia que cubre todo: 1');
  x = await correr(['609133311228293'], [{ cuerpo: ordenOk([{ poLineStatus: 'Acknowledged', quantity: 5, shipmentInfo: { trackingNo: '1' } }, { poLineStatus: 'Acknowledged', quantity: 5, shipmentInfo: { trackingNo: '1' } }, { poLineStatus: 'Canceled', quantity: 2, shipmentInfo: { trackingNo: '2' } }]) }]);
  t(x.res.resultados[0].guias === 1 && x.res.resultados[0].cubiertas === 10, 'misma guia en 2 lineas cuenta una; lineas canceladas no cuentan');
  x = await correr(['609133311228293'], [{ cuerpo: ordenOk([{ poLineStatus: 'Shipped', quantity: 3, shipmentInfo: { trackingNo: '243' } }, { poLineStatus: 'Shipped', quantity: 4, shipmentInfo: { trackingNo: '276' } }, { poLineStatus: 'Acknowledged', quantity: 3, shipmentInfo: { trackingNo: '210' } }, { poLineStatus: 'Canceled', quantity: 1, shipmentInfo: { trackingNo: '999' } }]) }]);
  t(x.res.resultados[0].lineas === 3 && x.res.resultados[0].enviadas === 2, 'cuenta lineas y cuantas ya estan Shipped/Delivered (las canceladas no cuentan): ' + JSON.stringify(x.res.resultados[0]));
  x = await correr(['609133311228293', 'abc', '12'], [{ cuerpo: { data: { get_orders_getAllOrders: { orderInfo: { purchaseOrders: [] } } } } }]);
  t(x.llamadas.length === 1 && x.res.resultados.length === 1 && x.res.resultados[0].error === 'no_encontrado', 'ordenes mal formadas se descartan; pedido que no aparece: no_encontrado');
  x = await correr(['609133311228293'], [{ status: 403, cuerpo: '<html>Request Rejected</html>' }]);
  t(x.res.antibot === true && x.res.resultados[0].error === 'antibot', '403 / pagina de rechazo: antibot y se detiene');
  x = await correr(['609133311228293'], [], { sinCookie: true });
  t(x.res.sesion === false && x.res.resultados.length === 0, 'sin sesion de Seller Center: no consulta nada');
  // ---- extension: ciclo, constantes y puente ----
  t(/const GG_ESTABLE_MIN = 10;/.test(bg), 'espera de 10 min configurable en una constante');
  t(/lista\.grandesPendientes[\s\S]{0,1800}func: enGuiasGrandes[\s\S]{0,1800}accion: 'guias_grandes_vistas'/.test(bg), 'gaCiclo lee grandesPendientes, corre enGuiasGrandes y reporta guias_grandes_vistas');
  t(/pv\.n === x\.guias && pv\.cub === x\.cubiertas\) \? pv\.desde : ahoraG/.test(bg) && /estable: ahoraG - desde >= GG_ESTABLE_MIN \* 60000/.test(bg), 'estable = mismas guias y piezas durante GG_ESTABLE_MIN minutos');
  const mn = JSON.parse(src('extension-cookie/manifest.json'));
  t(mn.version === '1.11.18', 'version 1.11.18');
  t(mn.content_scripts.some(c => c.matches.includes('https://em-rastreo-pruebas.pages.dev/*') && c.js.includes('rastreo-espejo.js') && c.run_at === 'document_start'), 'manifest: content script del puente de Rastreo');
  t(mn.host_permissions.includes('https://electronicsmexico.site/*'), 'manifest: permiso del site');
  const esp = src('extension-cookie/rastreo-espejo.js');
  t(/e\.origin !== ORIGEN/.test(esp) && /emRastreoCopiaApi/.test(esp), 'puente: solo acepta mensajes de su propia pagina');
  // puente background: probar el listener con chrome simulado
  const mb = /const EMR_SITIO[\s\S]*$/.exec(bg)[0];
  const oyentes = []; const fetches = [];
  const fakeChrome = { runtime: { onMessage: { addListener: f => oyentes.push(f) } } };
  const fetchB = async (u, o) => { fetches.push({ u, o }); return { type: 'basic', status: 200, text: async () => '{"ok":true}' }; };
  new Function('chrome', 'fetch', mb)(fakeChrome, fetchB);
  const L = oyentes[0];
  const pedir = (m, url) => new Promise(res => { const ret = L(m, url === undefined ? { url: 'https://em-rastreo-pruebas.pages.dev/x' } : { url }, res); if (ret !== true) setTimeout(() => res('sin_respuesta_async'), 5); });
  let rr = await pedir({ type: 'emRastreoCopiaApi', ruta: '/rastreo/api/unidades?mes=2026-11' });
  t(rr.status === 200 && fetches.length === 1 && fetches[0].o.method === 'GET' && fetches[0].u === 'https://electronicsmexico.site/rastreo/api/unidades?mes=2026-11' && fetches[0].o.redirect === 'manual', 'puente: GET a /rastreo/api con la sesion, redirect manual');
  rr = await pedir({ type: 'emRastreoCopiaApi', ruta: '/rastreo/api/unidades' }, 'https://otra-pagina.com/'); t(rr.status === 403 && fetches.length === 1, 'puente: pedido de otra pagina: 403');
  rr = await pedir({ type: 'emRastreoCopiaApi', ruta: '/walmart/guias' }); t(rr.status === 400 && fetches.length === 1, 'puente: ruta fuera de /rastreo/api: 400');
  rr = await pedir({ type: 'emRastreoCopiaApi', ruta: '/rastreo/api/borrar/uno' }); t(rr.status === 400 && fetches.length === 1, 'puente: ruta con "borrar": 400');
  rr = await pedir({ type: 'emRastreoCopiaApi', ruta: '/rastreo/api/../../x' }); t(rr.status === 400, 'puente: ruta con ..: 400');
  rr = await pedir({ type: 'otra', ruta: '/rastreo/api/x' }); t(rr === 'sin_respuesta_async', 'puente: otros mensajes no los contesta');
  console.log('t127: ' + ok + ' ok, ' + bad + ' fallas'); process.exit(bad ? 1 : 0);
})();
