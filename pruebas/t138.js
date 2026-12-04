// t138 (1-dic): envio AUTOMATICO de precios y killers a Walmart (7:00 y 17:00): el Sheet se lo entrega una vez a la computadora con el turno; la extension corre precios, espera y killers.
const fs = require('fs'), path = require('path'), vm = require('vm');
const raiz = path.join(__dirname, '..');
let ok = 0, mal = 0;
const t = (c, m) => { if (c) ok++; else { mal++; console.log('FALLA ' + m); } };
const lee = f => fs.readFileSync(path.join(raiz, f), 'utf8');
const spg = lee('apps-script/SubidaProgramada.gs'), sp = lee('apps-script/SubidaPrecios.gs'), turno = lee('apps-script/ExtTurno.gs'), bg = lee('extension-cookie/background.js');
const props = {}, logs = [], alertas = {};
const ctx = { Date, Number, String, Math, JSON, Object, SP_ETAPA: 'SUBIDA',
  props_: () => ({ getProperty: k => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = String(v); } }),
  logInfo_: (e, m) => logs.push('INFO ' + m), logOk_: (e, m) => logs.push('OK ' + m), logWarn_: (e, m) => logs.push('WARN ' + m), flushLog_() {},
  extAlertaFija_: (k, x) => { alertas[k] = x; }, extAlertaFijaQuitar_: k => { delete alertas[k]; },
  SpreadsheetApp: {}, dlgInfo_() {} };
vm.createContext(ctx); vm.runInContext(spg + ';this.api={slot:spgSlotVigente_,decidir:spgDecidir_,ver:spgVersionOk_,pedido:spgPedido_,resultado:spgResultado_,vigilar:spgVigilar_,H:SPG_HORAS,E:SPG_ESPERA_MIN,leer:spgLeer_};', ctx);
const A = ctx.api;
const D = (h, mi = 0, d = 1) => new Date(2026, 11, d, h, mi, 0);
// --- configuracion
t(JSON.stringify(A.H) === '[7,12,17]', 'horarios 7:00, 12:00 y 17:00');
t(A.E >= 5, 'espera entre precios y killers: minimo 5 min (' + A.E + ')');
// --- version
t(A.ver('1.11.18', '1.11.18') && A.ver('1.12.0', '1.11.18') && !A.ver('1.11.17', '1.11.18') && !A.ver('', '1.11.18') && !A.ver(undefined, '1.11.18'), 'version: 1.11.17 y vacia no; 1.11.18 en adelante si');
// --- slot vigente
t(A.slot(D(6, 59), A.H, 90) === null, 'antes de las 7:00 no hay envio');
let v = A.slot(D(7, 0), A.H, 90);
t(v && v.slot === '2026-12-01 07' && !v.vencido, '7:00 -> slot de la manana');
t(A.slot(D(8, 29), A.H, 90).vencido === false && A.slot(D(8, 31), A.H, 90).vencido === true, 'a los 90 min el envio ya vencio');
v = A.slot(D(17, 5), A.H, 90);
t(v.slot === '2026-12-01 17' && v.hora === 17 && !v.vencido, '17:05 -> slot de la tarde');
t(A.slot(D(11, 59), A.H, 90).slot === '2026-12-01 07' && A.slot(D(11, 59), A.H, 90).vencido, 'a las 11:59 sigue siendo el de las 7 (vencido)');
v = A.slot(D(12, 0), A.H, 90);
t(v.slot === '2026-12-01 12' && v.hora === 12 && !v.vencido, '12:00 -> slot del medio dia (nuevo)');
t(A.slot(D(13, 29), A.H, 90).vencido === false && A.slot(D(13, 31), A.H, 90).vencido === true, 'el de las 12 tambien vence a los 90 min');
t(A.slot(D(16, 59), A.H, 90).slot === '2026-12-01 12', 'a las 16:59 sigue siendo el de las 12');
// --- decidir
const vig = A.slot(D(7, 1), A.H, 90), ms = D(7, 1).getTime();
let d = A.decidir(null, vig, ms, 0, '1.11.18');
t(d.entregar && d.slot === '2026-12-01 07' && d.intento === 1 && !d.prueba, 'sin estado y ya es hora: se entrega');
t(!A.decidir(null, vig, ms, 0, '1.11.17').entregar, 'extension vieja: no se le entrega');
t(!A.decidir({ slot: '2026-12-01 07', estado: 'entregado', hora: ms - 60000, intentos: 1 }, vig, ms, 0, '1.11.18').entregar, 'ya entregado hace 1 min: no se entrega dos veces');
t(!A.decidir({ slot: '2026-12-01 07', estado: 'hecho', hora: ms - 3600000, intentos: 1 }, vig, ms, 0, '1.11.18').entregar, 'hecho: no se repite');
t(!A.decidir({ slot: '2026-12-01 07', estado: 'error', hora: ms - 3600000, intentos: 1 }, vig, ms, 0, '1.11.18').entregar, 'con error no se repite solo (se avisa)');
d = A.decidir({ slot: '2026-12-01 07', estado: 'entregado', hora: ms - 26 * 60000, intentos: 1 }, vig, ms, 0, '1.11.18');
t(d.entregar && d.intento === 2, 'entregado hace 26 min sin terminar: un reintento');
t(!A.decidir({ slot: '2026-12-01 07', estado: 'entregado', hora: ms - 40 * 60000, intentos: 2 }, vig, ms, 0, '1.11.18').entregar, 'maximo 2 intentos');
t(A.decidir({ slot: '2026-11-30 17', estado: 'hecho', hora: 1, intentos: 1 }, vig, ms, 0, '1.11.18').entregar, 'estado de ayer: el de hoy si se entrega');
t(!A.decidir(null, A.slot(D(10, 0), A.H, 90), D(10, 0).getTime(), 0, '1.11.18').entregar, 'vencido: no se manda tarde');
d = A.decidir(null, null, ms, ms - 120000, '1.11.18');
t(d.entregar && d.prueba && d.slot === 'prueba-' + (ms - 120000), 'prueba pedida hace 2 min: se entrega aunque no sea hora');
t(!A.decidir({ slot: 'prueba-' + (ms - 120000), estado: 'entregado', hora: ms, intentos: 1, prueba: ms - 120000 }, null, ms, ms - 120000, '1.11.18').entregar, 'la misma prueba no se entrega dos veces');
t(!A.decidir(null, null, ms, ms - 11 * 60000, '1.11.18').entregar, 'prueba pedida hace 11 min: ya expiro');
// --- pedido (lo que ve ext_turno): hora real simulada con Date
function conHora(f, fecha) { const R = Date; ctx.Date = class extends R { constructor(...a) { if (a.length) super(...a); else super(fecha.getTime()); } static now() { return fecha.getTime(); } }; try { return f(); } finally { ctx.Date = R; } }
vm.runInContext('this.fecha=function(f,hora){var R=Date;Date=class extends R{constructor(){if(arguments.length)super(...arguments);else super(hora)}static now(){return hora}};try{return f()}finally{Date=R}}', ctx);
const pedir = (hora, ver = '1.11.18') => ctx.fecha(() => A.pedido('abc12345', 'DELL', ver), hora.getTime());
Object.keys(props).forEach(k => delete props[k]); logs.length = 0;
t(pedir(D(6, 50)) === null, 'a las 6:50 no entrega nada');
let r = pedir(D(7, 1));
t(r && r.slot === '2026-12-01 07' && r.espera_min === A.E && r.prueba === false, 'a las 7:01 entrega el envio de la manana con la espera');
t(A.leer().estado === 'entregado' && A.leer().pc === 'DELL' && /Envio programado de las 7:00/.test(logs[0]), 'queda anotado (entregado a DELL) y en el Log');
t(pedir(D(7, 2)) === null, 'la siguiente pregunta del turno ya no lo recibe');
// --- resultados
ctx.fecha(() => A.resultado('2026-12-01 07', 'precios', 'subido', ''), D(7, 3).getTime());
t(A.leer().estado === 'precios' && !alertas['spg-2026-12-01 07'], 'precios subidos: sigue esperando los killers');
ctx.fecha(() => A.resultado('2026-12-01 07', 'killers', 'subido', ''), D(7, 12).getTime());
t(A.leer().estado === 'hecho', 'killers subidos: hecho');
// error de precios: alerta y los killers no salen
Object.keys(props).forEach(k => delete props[k]); logs.length = 0;
pedir(D(17, 1)); ctx.fecha(() => A.resultado('2026-12-01 17', 'precios', 'sin_sesion', 'abrio login'), D(17, 3).getTime());
t(A.leer().estado === 'error' && /5:00|17:00|PRECIOS no se confirmaron.*killers no salieron/.test(alertas['spg-2026-12-01 17'] || '') && /2FA/.test(alertas['spg-2026-12-01 17']), 'precios sin sesion: error, alerta con "entra con tu 2FA" y dice que los killers no salieron');
t(logs.some(l => /^WARN/.test(l)), 'el error queda en el Log como WARN');
ctx.fecha(() => A.resultado('2026-12-01 99', 'precios', 'subido', ''), D(17, 4).getTime());
t(A.leer().slot === '2026-12-01 17', 'un resultado de otro slot no pisa el estado');
// --- vigilante
Object.keys(props).forEach(k => delete props[k]); logs.length = 0; Object.keys(alertas).forEach(k => delete alertas[k]);
ctx.fecha(() => A.vigilar(), D(7, 20).getTime());
t(!Object.keys(alertas).length, 'a los 20 min todavia no avisa');
ctx.fecha(() => A.vigilar(), D(7, 30).getTime());
t(/NO salio/.test(alertas['spg-2026-12-01 07'] || '') && logs.some(l => /^WARN.*7:00/.test(l)), 'a los 30 min sin tomar: alerta y Log');
const n = logs.length; ctx.fecha(() => A.vigilar(), D(7, 45).getTime());
t(logs.length === n, 'avisa una sola vez por envio');
// precios salieron pero killers no
Object.keys(props).forEach(k => delete props[k]); logs.length = 0; Object.keys(alertas).forEach(k => delete alertas[k]);
pedir(D(7, 1)); ctx.fecha(() => A.resultado('2026-12-01 07', 'precios', 'subido', ''), D(7, 3).getTime());
ctx.fecha(() => A.vigilar(), D(7, 25).getTime());
t(Object.keys(alertas).length === 0, 'precios salieron a las 7:03: a las 7:25 todavia no es tarde para killers');
ctx.fecha(() => A.vigilar(), D(7, 35).getTime());
t(/KILLERS no/.test(alertas['spg-2026-12-01 07'] || ''), 'a las 7:35 sin killers (8 min de espera + 20 de margen): alerta "Pulsa Subir killers"');
// --- cableado
t(/spgPedido_\(id, nombre, p\.ver\)/.test(turno) && /resp\.prog = prog/.test(turno), 'ext_turno entrega el envio a quien tiene el turno (solo si es lider)');
t(/p\.slot && typeof spgResultado_ === 'function'/.test(sp) && /SPG_PRECIOS_MAX_H/.test(sp) && /precios_viejos/.test(sp), 'sub_preparar / sub_resultado conocen el slot y frenan precios viejos');
t(/spgVigilar_/.test(lee('apps-script/Precios.gs')), 'el vigilante corre desde corridasVigilar_ (cada 15 min)');
t(/\.addItem\('3 · ▶️ Probar el envío programado \(precios, espera y killers\)', 'spMenuProbarProgramado'\)/.test(lee('apps-script/Setup.gs')), 'menu: 3 · Probar el envio programado');
t(/"fn": "spMenuProbarProgramado", "modo": "sheet"/.test(lee('apps-script/Bot.gs')), 'Bot: la prueba abre confirmacion en el Sheet (modo sheet)');
t(/Probar el envío programado/.test(lee('apps-script/Organizar.gs')), 'guia del menu');
// --- extension
const man = JSON.parse(lee('extension-cookie/manifest.json'));
t(man.version === '1.12.6', 'extension 1.12.6');
t(/ver: chrome\.runtime\.getManifest\(\)\.version/.test(bg) && /r\.lider && r\.prog && r\.prog\.slot/.test(bg), 'extension: manda su version y solo el lider recibe el envio');
t(/async function sbProgramado\(prog\)/.test(bg) && /await sbCiclo\('todo', \{ slot, espera: Number\(prog\.espera_min\) \|\| 0 \}\)/.test(bg), 'extension: corre lo mismo que Subir ambos con el slot');
t(/Math\.max\(SB_ESPERA_ENTRE_MIN, Math\.min\(30, Number\(op && op\.espera\) \|\| 0\)\)/.test(bg), 'espera entre precios y killers: la del Sheet, nunca menos de 5 min ni mas de 30');
t(/sbPend: \{ tipo: 'killers', cuando, slot \}/.test(bg) && /sbCiclo\(p\.tipo, p\.slot \? \{ slot: p\.slot \} : undefined\)/.test(bg), 'el paso de killers conserva el slot (aunque Chrome se reinicie)');
t((bg.match(/slot: slot \|\| undefined/g) || []).length === 2, 'preparar y resultado mandan el slot');
t(/if \(!slot \|\| sbProgSlot === slot\) return;/.test(bg), 'un mismo envio no se arranca dos veces en la misma sesion');
t(!/chrome\.alarms\.create\('subida_prog/.test(bg), 'no hay alarmas nuevas: se apoya en el turno que ya existe');
console.log('t138: ' + ok + ' ok' + (mal ? ', ' + mal + ' FALLAN' : ''));
process.exit(mal ? 1 : 0);
