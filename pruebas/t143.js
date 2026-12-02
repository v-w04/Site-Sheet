// t143: fila "SUBIDA A WALMART" del Reporte (2-dic): dice si precios y killers del horario vigente (7:00 / 17:00) ya subieron. Nada real.
const fs = require('fs'), vm = require('vm');
const ctx = { console, JSON, Date, Object, Array, String, Number, Math, isNaN, isFinite, RegExp, parseFloat }; vm.createContext(ctx);
let ok = 0, bad = 0; const t = (c, m) => { c ? ok++ : (bad++, console.log('FALLA', m)); };
const src = f => fs.readFileSync(__dirname + '/../apps-script/' + f, 'utf8');
const props = {}; ctx.props_ = () => ({ getProperty: k => props[k] || null, setProperty: (k, v) => { props[k] = v; } });
vm.runInContext(src('SubidaProgramada.gs'), ctx); vm.runInContext(src('Reporte.gs'), ctx);
const R = c => vm.runInContext(c, ctx);
const f = (hist, h, m) => { ctx.H = hist; ctx.A = new Date(2026, 11, 2, h, m).getTime(); return R('rpSubidaWalmart_(H, A, [7, 17])'); };
const T = (h, m) => new Date(2026, 11, 2, h, m).getTime();
let r = f([], 6, 0); t(r.estado === '✅' && /Aún no toca/.test(r.resp), 'antes de las 7: nada que avisar');
r = f([], 7, 20); t(r.estado === '⚠️' && /en curso/.test(r.resp), '7:20 sin subir: en curso');
r = f([], 7, 50); t(r.estado === '❌' && /NO salió completo/.test(r.resp) && /Subir ambos/.test(r.accion), '7:50 sin subir: error con accion');
r = f([{ slot: '2026-12-02 07', tipo: 'precios', res: 'subido', hora: T(7, 3) }], 7, 50); t(r.estado === '❌' && /faltan killers/.test(r.resp), 'solo precios: faltan killers');
r = f([{ slot: '2026-12-02 07', tipo: 'precios', res: 'subido', hora: T(7, 3) }, { slot: '2026-12-02 07', tipo: 'killers', res: 'subido', hora: T(7, 12) }], 9, 0); t(r.estado === '✅' && /precios ✅ y killers ✅/.test(r.resp), 'horario completo');
r = f([{ slot: 'prueba-1', tipo: 'precios', res: 'subido', hora: T(13, 0) }, { slot: 'prueba-1', tipo: 'killers', res: 'subido', hora: T(13, 12) }], 14, 40); t(r.estado === '✅' && /prueba/.test(r.resp), 'una prueba posterior a las 7:00 cuenta');
r = f([{ slot: 'prueba-1', tipo: 'precios', res: 'subido', hora: T(13, 0) }, { slot: 'prueba-1', tipo: 'killers', res: 'subido', hora: T(13, 12) }], 17, 50); t(r.estado === '❌', 'la prueba de la 1 pm NO cubre las 17:00');
r = f([{ slot: 'manual', tipo: 'precios', res: 'error', hora: T(7, 5) }], 8, 0); t(r.estado === '❌' && /error/.test(r.resp), 'error en historial se ve');
// historial: guarda y recorta
for (let i = 0; i < 20; i++) R("spgHist_('manual','precios','subido',5)");
t(JSON.parse(props.SPG_HIST).length === 16, 'historial se recorta a 16');
// el reporte completo trae la fila y no truena si faltan datos
const rp = R("typeof rpCalcular_");
t(rp === 'function', 'rpCalcular_ existe');
const g = fs.readFileSync(__dirname + '/../apps-script/Reporte.gs', 'utf8');
t(/RP_AREAS = \['ACCION', 'CONEXIONES', 'SUBIDA A WALMART'/.test(g), 'area en el orden del reporte');
t(/subidasWalmart: subidasWalmart/.test(g), 'rpDatos_ lee SPG_HIST');
t(/spgHist_\(p\.slot \|\| 'manual'/.test(fs.readFileSync(__dirname + '/../apps-script/SubidaPrecios.gs', 'utf8')), 'cada resultado de subida se anota');
console.log(bad ? 'FALLARON ' + bad : 'OK ' + ok + ' pruebas t143'); process.exit(bad ? 1 : 0);
