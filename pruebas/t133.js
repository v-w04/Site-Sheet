// t133 (30-nov): vigilante de precios e inventario. Si el activador por hora deja de disparar, una corrida viva (Walmart, cada 15 min) los relanza.
const fs = require('fs'), path = require('path'), vm = require('vm');
const raiz = path.join(__dirname, '..');
let ok = 0, mal = 0;
const t = (c, m) => { if (c) ok++; else { mal++; console.log('FALLA ' + m); } };
const pre = fs.readFileSync(path.join(raiz, 'apps-script', 'Precios.gs'), 'utf8');
const stk = fs.readFileSync(path.join(raiz, 'apps-script', 'Stock.gs'), 'utf8');
const wal = fs.readFileSync(path.join(raiz, 'apps-script', 'Walmart.gs'), 'utf8');
t(/PRECIOS_OK_MS/.test(pre) && /!todoFallo && resumen\.fallidas === 0 && faltaron === 0/.test(pre), 'descargarPrecios deja el sello solo si la corrida fue completa y sin fallas');
t(/STOCK_OK_MS/.test(stk) && /setProperty\('STOCK_OK_MS'/.test(stk), 'el inventario deja su sello de ultima bajada buena');
t(/corridasVigilar_\(\)/.test(wal) && /try \{ if \(typeof corridasVigilar_/.test(wal), 'la corrida de Walmart (cada 15 min) llama al vigilante en try, no la tumba');
t(/preciosVigilar_\(\)/.test(stk) && stk.indexOf('preciosVigilar_') > stk.indexOf('catVigilar_'), 'la corrida de inventario tambien llama al vigilante de precios');
const grab = (re, n) => { const m = (n || pre).match(re); if (!m) { t(false, 'no encontre ' + re); return ''; } return m[0]; };
const codigo = grab(/var PRECIOS_VIGILA_MIN[\s\S]*?\nfunction preciosVigilar_\(\) \{[\s\S]*?\n\}\n/) + grab(/function vigilarLanzar_[\s\S]*?\n\}\n/) + grab(/function corridasVigilar_[\s\S]*?\n\}\n/) + grab(/function stockVigilar_[\s\S]*?\n\}\n/, stk);
function mundo(props, ahora, extra) {
  const calls = { tg: [], warn: [], err: [], flush: 0, precios: 0, stock: 0, pres: [] };
  const ctx = Object.assign({ props_: () => ({ getProperty: k => props[k] == null ? null : String(props[k]), setProperty: (k, v) => { props[k] = String(v); } }),
    tgUnaVez_: (fn, ms) => calls.tg.push([fn, ms]), logWarn_: (e, mm) => calls.warn.push(mm), logErr_: (e, mm) => calls.err.push(mm), flushLog_: () => calls.flush++,
    ScriptApp: { getProjectTriggers: () => [{ getHandlerFunction: () => 'wmWalmartBajar' }, { getHandlerFunction: () => 'wmWalmartBajar' }] },
    PRECIOS_PRESUPUESTO_MS: 240000,
    descargarPrecios: () => { calls.precios++; calls.pres.push(ctx.PRECIOS_PRESUPUESTO_MS); }, descargarTodoStock: () => { calls.stock++; },
    Date: { now: () => ahora }, Number, Math, String, Object }, extra || {});
  vm.createContext(ctx); vm.runInContext(codigo + ';this.preciosVigilar_=preciosVigilar_;this.stockVigilar_=stockVigilar_;this.corridasVigilar_=corridasVigilar_;', ctx);
  return { ctx, calls };
}
const MIN = 60000, ahora = Date.UTC(2026, 10, 30, 20, 0);
let w = mundo({ PRECIOS_OK_MS: ahora - 20 * MIN }, ahora);
t(w.ctx.preciosVigilar_() === false && !w.calls.tg.length, 'precios de hace 20 min: no hace nada');
w = mundo({ PRECIOS_OK_MS: ahora - 120 * MIN }, ahora);
t(w.ctx.preciosVigilar_() === true && w.calls.tg.length === 1 && w.calls.tg[0][0] === 'descargarPrecios' && w.calls.tg[0][1] === 60000, 'precios de hace 2 h: agenda descargarPrecios en 1 min');
t(/120 min/.test(w.calls.warn[0]) && /activadores de esta cuenta: 2 \(wmWalmartBajar x2\)/.test(w.calls.warn[0]) && w.calls.flush === 1, 'deja en el Log los minutos y cuantos activadores ve la cuenta');
t(w.calls.precios === 0, 'si pudo agendar, no corre precios aqui');
w = mundo({ PRECIOS_OK_MS: ahora - 120 * MIN, PRECIOS_VIGILA_MS: ahora - 10 * MIN }, ahora);
t(w.ctx.preciosVigilar_() === false && !w.calls.tg.length, 'ya lo intento hace 10 min: no insiste (maximo 1 vez cada 30 min)');
w = mundo({ PRECIOS_OK_MS: ahora - 120 * MIN, PRECIOS_VIGILA_MS: ahora - 40 * MIN }, ahora);
t(w.ctx.preciosVigilar_() === true, 'pasaron 40 min desde el ultimo intento: vuelve a intentar');
w = mundo({}, ahora);
t(w.ctx.preciosVigilar_() === true && /no tienen sello/.test(w.calls.warn[0]), 'sin sello (primera vez): lanza una de inmediato');
const pp = {}; w = mundo(pp, ahora); w.ctx.preciosVigilar_();
t(pp.PRECIOS_VIGILA_MS === String(ahora), 'anota cuando lo intento');
// plan B: no se pudo agendar (tope de activadores) -> corre aqui con menos tiempo y devuelve el presupuesto
const w3 = mundo({}, ahora, { tgUnaVez_: () => { throw new Error('demasiados activadores. Detalle'); } });
t(w3.ctx.preciosVigilar_() === true && w3.calls.precios === 1 && w3.calls.pres[0] === 150000 && w3.ctx.PRECIOS_PRESUPUESTO_MS === 240000, 'sin poder agendar: corre precios aqui con 150 s y restituye el presupuesto');
t(/no pude agendar descargarPrecios/.test(w3.calls.warn[0]) && /lo corro aqui mismo/.test(w3.calls.warn[0]), 'el aviso dice que paso y que lo corre aqui');
// plan B que truena: queda en el Log, no tumba a quien llama
const w4 = mundo({}, ahora, { tgUnaVez_: () => { throw new Error('x'); }, descargarPrecios: () => { throw new Error('cookie vencida'); } });
t(w4.ctx.preciosVigilar_() === true && /corrida directa fallo: cookie vencida/.test(w4.calls.err[0]) && w4.ctx.PRECIOS_PRESUPUESTO_MS === 240000, 'plan B que falla: lo deja en el Log y restituye el presupuesto');
// inventario
w = mundo({ STOCK_OK_MS: ahora - 30 * MIN }, ahora);
t(w.ctx.stockVigilar_() === false && !w.calls.tg.length, 'inventario de hace 30 min: no hace nada');
w = mundo({ STOCK_OK_MS: ahora - 4 * 60 * MIN }, ahora);
t(w.ctx.stockVigilar_() === true && w.calls.tg[0][0] === 'descargarTodoStock' && /240 min/.test(w.calls.warn[0]), 'inventario de hace 4 h: agenda descargarTodoStock');
w = mundo({ STOCK_OK_MS: ahora - 4 * 60 * MIN, STOCK_VIGILA_MS: ahora - 5 * MIN }, ahora);
t(w.ctx.stockVigilar_() === false, 'inventario: no insiste antes de 30 min');
w = mundo({}, ahora, { tgUnaVez_: () => { throw new Error('tope'); } });
t(w.ctx.stockVigilar_() === true && w.calls.stock === 1, 'inventario sin poder agendar: corre aqui');
// el vigilante junto: ninguna falla tumba al otro ni a quien llama
w = mundo({}, ahora, { stockVigilar_: undefined });
let sinError = true; try { w.ctx.corridasVigilar_(); } catch (e) { sinError = false; }
t(sinError && w.calls.tg.some(x => x[0] === 'descargarPrecios') && w.calls.tg.some(x => x[0] === 'descargarTodoStock'), 'corridasVigilar_ revisa precios e inventario sin tronar');
console.log('t133: ' + ok + ' ok' + (mal ? ', ' + mal + ' FALLAN' : ''));
process.exit(mal ? 1 : 0);
