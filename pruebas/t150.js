// t150 (4-dic, ella: "no quiero volver a ver errores asi"): aviso en rojo cuando Walmart rechaza la guia 2 rondas seguidas; el paso "ya tienen guia" siempre deja huella. Nada real.
const fs = require('fs'), vm = require('vm');
let ok = 0, mal = 0; const t = (c, m) => { if (c) ok++; else { mal++; console.log('FALLA ' + m); } };
const ctx = { console, JSON, Object, Array, Number, String, Date, Math, RegExp, Set }; vm.createContext(ctx);
const logs = []; ctx.logOk_ = (e, m) => logs.push(['OK', e, m]); ctx.logWarn_ = (e, m) => logs.push(['WARN', e, m]); ctx.logErr_ = (e, m) => logs.push(['ERR', e, m]); ctx.logInfo_ = () => {}; ctx.flushLog_ = () => {};
const props = {}; ctx.props_ = () => ({ getProperty: k => k in props ? props[k] : null, setProperty: (k, v) => { props[k] = String(v); } });
const alertas = {}; ctx.extAlertaFija_ = (k, x) => { alertas[k] = x; }; ctx.extAlertaFijaQuitar_ = k => { delete alertas[k]; };
ctx.csAutorizar_ = () => null; ctx.ggRecibir_ = () => {}; ctx.ggSincronizar_ = () => {};
const cargar = f => vm.runInContext(fs.readFileSync(__dirname + '/../apps-script/' + f, 'utf8'), ctx);
cargar('Columnas.gs'); cargar('GuiasGrandes.gs'); cargar('GuiasAuto.gs');
const PO1 = '609133913693062', PO2 = '609133913687344';
const ronda = (fallos, extra) => ctx.gaRecibirReporte_({ corrida: Object.assign({ modo: 'real', comprados: [], saltados: {}, sinMedidas: [], grandes: [], resultados: { ok: 0, pend: 0, mal: (fallos || []).length }, error: '', fallos: fallos || [] }, extra || {}) });
const F = (po, e) => ({ po, pagada: false, error: e || 'HTTP 520 en /aurora/v1/shipping/labels/shipment/bulk' });
ronda([F(PO1)]);
t(!alertas['ga-rechazo'] && !logs.some(l => l[0] === 'ERR'), '1a ronda fallida: todavia no es alarma');
ronda([F(PO1), F(PO2)]);
t(/2 pedido/.test(alertas['ga-rechazo'] || '') === false && /PO1|609133913693062/.test(alertas['ga-rechazo'] || ''), '2a ronda del mismo pedido: alerta fija con el pedido: ' + alertas['ga-rechazo']);
t(logs.filter(l => l[0] === 'ERR').length === 1 && /609133913693062/.test(logs.find(l => l[0] === 'ERR')[2]) && /520/.test(logs.find(l => l[0] === 'ERR')[2]), 'Log ERROR una vez, con pedido y error');
t(ctx.gaRechazosActivos_().length === 1 && ctx.gaRechazosActivos_()[0].po === PO1, 'el Reporte ve el pedido rechazado 2+ rondas');
ronda([F(PO1), F(PO2)]);
t(logs.filter(l => l[0] === 'ERR').length === 2 && ctx.gaRechazosActivos_().length === 2, 'el 2o pedido llega a 2 rondas: segundo ERROR, no se repite el del primero');
ronda([F(PO1)]);
t(ctx.gaRechazosActivos_().length === 1 && ctx.gaRechazosActivos_()[0].po === PO1, 'si un pedido ya no falla (se compro/cancelo) sale de la lista');
ronda([], { comprados: [PO1] });
t(!alertas['ga-rechazo'] && ctx.gaRechazosActivos_().length === 0, 'sin rechazos: la alerta se quita sola');
// rondas con error general o en PRUEBA no cuentan ni borran
ronda([F(PO1)]); ronda([F(PO1)]);
t(!!alertas['ga-rechazo'], 'de nuevo 2 rondas: alerta');
ronda([], { error: 'sin_sesion_site' });
t(!!alertas['ga-rechazo'] && ctx.gaRechazosActivos_().length === 1, 'una ronda con error general no borra la alerta');
ronda([F(PO1)], { modo: 'prueba' });
t(!!alertas['ga-rechazo'], 'una ronda de PRUEBA no cambia nada');
// guia pagada sin marcar no es "rechazo"
ronda([{ po: PO2, pagada: true, error: 'x' }]);
t(!alertas['ga-rechazo'] && ctx.gaRechazosActivos_().length === 0, 'pagada sin marcar no cuenta como rechazo');
// ---- Reporte: la fila GUIAS sale en rojo con el pedido
const rpt = fs.readFileSync(__dirname + '/../apps-script/Reporte.gs', 'utf8');
t(/gaRechazosActivos_\(\)/.test(rpt) && /Walmart rechaza la gu/.test(rpt) && /if \(rechG\.length\) malG = true/.test(rpt), 'Reporte: fila GUIAS en rojo con pedido y error');
// ---- paso "ya tienen guia": siempre deja huella (1 vez por hora si no hay novedad)
const GG = ctx; logs.length = 0; delete props.GG_YG_TS;
GG.ggRecibirResultado_({ modo: 'real', tipo: 'yaguia', marcados: [], fallos: [], candidatos: 0, error: '' });
t(logs.some(l => /no hay nada por marcar/.test(l[2])), 'sin novedad: deja una linea en el Log');
logs.length = 0; GG.ggRecibirResultado_({ modo: 'real', tipo: 'yaguia', marcados: [], fallos: [], candidatos: 0, error: '' });
t(!logs.length, 'sin novedad otra vez dentro de la hora: no llena el Log');
logs.length = 0; GG.ggRecibirResultado_({ modo: 'real', tipo: 'yaguia', marcados: [], fallos: [], error: 'Frame with ID 0 was removed.' });
t(logs.some(l => l[0] === 'WARN' && /Frame with ID 0/.test(l[2])), 'si el paso falla, el error queda en el Log (ya no se traga)');
// ---- extension
const bg = fs.readFileSync(__dirname + '/../extension-cookie/background.js', 'utf8'), au = fs.readFileSync(__dirname + '/../extension-cookie/autoguias.js', 'utf8');
const i = bg.indexOf("tipo: 'yaguia'");
t(i > 0 && !/if \(\(gy2\.marcados \|\| \[\]\)\.length \|\| \(gy2\.marcarian/.test(bg) && /candidatos: gy2\.candidatos/.test(bg), 'la extension siempre avisa al Sheet en el paso ya tienen guia');
t(/catch \(eYa\) \{ try \{ await llamarSheet/.test(bg), 'la extension ya no traga el error de ese paso');
t(/R\.candidatos = set\.size/.test(au), 'la pagina cuenta los candidatos');
console.log('t150: ' + ok + ' ok' + (mal ? ', ' + mal + ' FALLAN' : '')); process.exit(mal ? 1 : 0);
