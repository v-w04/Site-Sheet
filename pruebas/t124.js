// t124: "Quitar cancelaciones de ESTA cuenta" (28-nov, ella: "si a todo"): quita las corridas de cancelaciones de la cuenta soporte y se niega en la cuenta duena del Sheet. Nada real.
const fs = require('fs'), vm = require('vm');
let ok = 0, bad = 0; const t = (c, m) => { c ? ok++ : (bad++, console.log('FALLA', m)); };
const src = fs.readFileSync(__dirname + '/../apps-script/Cancelaciones.gs', 'utf8');
const m = src.match(/function cancelacionesQuitarTrigger\(\) \{[\s\S]*?\n\}\n/);
t(!!m, 'existe cancelacionesQuitarTrigger');
const mk = (quien, dueno, fns) => {
  const borrados = [], info = [], logs = [];
  const ctx = { console, String, Object, CAN_ETAPA: 'CANCELACIONES' }; vm.createContext(ctx);
  ctx.SpreadsheetApp = { getUi: () => ({}), getActive: () => ({ getOwner: () => ({ getEmail: () => dueno }) }) };
  ctx.Session = { getEffectiveUser: () => ({ getEmail: () => quien }) };
  const trig = fns.map(f => ({ getHandlerFunction: () => f }));
  ctx.ScriptApp = { getProjectTriggers: () => trig.filter(x => borrados.indexOf(x) < 0), deleteTrigger: x => borrados.push(x) };
  ctx.dlgInfo_ = (a, b, c) => info.push(c + ': ' + b); ctx.logInfo_ = (e, x) => logs.push(x); ctx.logWarn_ = (e, x) => logs.push(x); ctx.flushLog_ = () => {};
  vm.runInContext(m[0], ctx); vm.runInContext('cancelacionesQuitarTrigger()', ctx);
  return { borrados: borrados.map(x => x.getHandlerFunction()), info, logs };
};
const todos = ['descargarTodoStock', 'cancelacionesLeerSiempre', 'cancelacionesProgramado_', 'cancelacionesAutoProgramado_', 'ventasProgramado'];
let r = mk('soporte@x.com', 'victor@x.com', todos);
t(r.borrados.join() === 'cancelacionesLeerSiempre,cancelacionesProgramado_,cancelacionesAutoProgramado_' && r.info.length === 1 && /quité 3/.test(r.info[0]) && r.logs.length === 1, 'cuenta soporte: quita solo las 3 de cancelaciones, deja las demas, avisa y deja Log: ' + JSON.stringify(r));
r = mk('victor@x.com', 'Victor@x.com', todos);
t(r.borrados.length === 0 && /dueña del Sheet/.test(r.info[0]), 'cuenta duena del Sheet: no quita nada y explica por que: ' + JSON.stringify(r));
r = mk('soporte@x.com', 'victor@x.com', ['ventasProgramado']);
t(r.borrados.length === 0 && /no tenía/.test(r.info[0]), 'sin corridas de cancelaciones: no hace nada');
const setup = fs.readFileSync(__dirname + '/../apps-script/Setup.gs', 'utf8'), bot = fs.readFileSync(__dirname + '/../apps-script/Bot.gs', 'utf8');
t(/Quitar cancelaciones de ESTA cuenta', 'cancelacionesQuitarTrigger'/.test(setup) && /"fn": "cancelacionesQuitarTrigger", "modo": "sheet"/.test(bot), 'esta en el menu y el bot lo deja solo para el Sheet');
console.log(bad ? 'FALLAN ' + bad : 't124 ok ' + ok); process.exit(bad ? 1 : 0);
