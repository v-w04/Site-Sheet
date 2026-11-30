// t133 (30-nov): vigilante de precios. Si el activador por hora de descargarPrecios deja de disparar, la corrida de inventario lo lanza.
const fs = require('fs'), path = require('path'), vm = require('vm');
const raiz = path.join(__dirname, '..');
let ok = 0, mal = 0;
const t = (c, m) => { if (c) ok++; else { mal++; console.log('FALLA ' + m); } };
const pre = fs.readFileSync(path.join(raiz, 'apps-script', 'Precios.gs'), 'utf8');
const stk = fs.readFileSync(path.join(raiz, 'apps-script', 'Stock.gs'), 'utf8');
t(/PRECIOS_OK_MS/.test(pre) && /!todoFallo && resumen\.fallidas === 0 && faltaron === 0/.test(pre), 'descargarPrecios deja el sello solo si la corrida fue completa y sin fallas');
t(/preciosVigilar_\(\)/.test(stk) && stk.indexOf('preciosVigilar_') > stk.indexOf('catVigilar_'), 'la corrida de inventario llama al vigilante (en try, no la tumba)');
const m = pre.match(/var PRECIOS_VIGILA_MIN[\s\S]*?\nfunction preciosVigilar_\(\) \{[\s\S]*?\n\}\n/);
t(!!m, 'preciosVigilar_ presente');
function mundo(props, ahora) {
  const calls = { tg: [], warn: [], flush: 0 };
  const ctx = { props_: () => ({ getProperty: k => props[k] == null ? null : String(props[k]), setProperty: (k, v) => { props[k] = String(v); } }),
    tgUnaVez_: (fn, ms) => calls.tg.push([fn, ms]), logWarn_: (e, mm) => calls.warn.push(mm), flushLog_: () => calls.flush++,
    Date: { now: () => ahora }, Number, Math, String };
  vm.createContext(ctx); vm.runInContext(m[0] + ';this.preciosVigilar_=preciosVigilar_', ctx);
  return { ctx, calls };
}
const MIN = 60000, ahora = Date.UTC(2026, 10, 30, 20, 0);
let w = mundo({ PRECIOS_OK_MS: ahora - 20 * MIN }, ahora);
t(w.ctx.preciosVigilar_() === false && !w.calls.tg.length, 'precios de hace 20 min: no hace nada');
w = mundo({ PRECIOS_OK_MS: ahora - 120 * MIN }, ahora);
t(w.ctx.preciosVigilar_() === true && w.calls.tg.length === 1 && w.calls.tg[0][0] === 'descargarPrecios' && w.calls.tg[0][1] === 60000, 'precios de hace 2 h: agenda descargarPrecios en 1 min');
t(/120 min/.test(w.calls.warn[0]) && w.calls.flush === 1, 'deja el aviso en el Log con los minutos');
const p2 = { PRECIOS_OK_MS: ahora - 120 * MIN, PRECIOS_VIGILA_MS: ahora - 10 * MIN };
w = mundo(p2, ahora);
t(w.ctx.preciosVigilar_() === false && !w.calls.tg.length, 'ya lo agendo hace 10 min: no insiste (maximo 1 vez cada 30 min)');
w = mundo({ PRECIOS_OK_MS: ahora - 120 * MIN, PRECIOS_VIGILA_MS: ahora - 40 * MIN }, ahora);
t(w.ctx.preciosVigilar_() === true, 'pasaron 40 min desde el ultimo intento: vuelve a agendar');
w = mundo({}, ahora);
t(w.ctx.preciosVigilar_() === true && /no tienen sello/.test(w.calls.warn[0]), 'sin sello (primera vez): lanza una de inmediato');
const pp = {}; w = mundo(pp, ahora); w.ctx.preciosVigilar_();
t(pp.PRECIOS_VIGILA_MS === String(ahora), 'anota cuando lo intento');
// si el agendado truena (tope de activadores), no tumba nada
const w3 = mundo({}, ahora); w3.ctx.tgUnaVez_ = () => { throw new Error('demasiados'); };
t(w3.ctx.preciosVigilar_() === false, 'si no se pudo agendar devuelve false sin tronar');
console.log('t133: ' + ok + ' ok' + (mal ? ', ' + mal + ' FALLAN' : ''));
process.exit(mal ? 1 : 0);
