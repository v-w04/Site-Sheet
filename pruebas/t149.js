// t149 (4-dic): un pedido que Walmart rechazo 3 veces (HTTP 520) se vuelve a intentar pasada 1 hora (hasta 2 tandas extra al dia). Nada real.
const fs = require('fs'), vm = require('vm'), path = require('path');
let ok = 0, mal = 0; const t = (c, m) => { if (c) ok++; else { mal++; console.log('FALLA ' + m); } };
const PO1 = '609133913693062';
const dir = path.join(__dirname, '..', 'extension-cookie');
const bgSrc = fs.readFileSync(path.join(dir, 'background.js'), 'utf8'), gaSrc = fs.readFileSync(path.join(dir, 'autoguias.js'), 'utf8');
function mundo(opt) {
  const store = Object.assign({ url: 'https://script.google.com/macros/s/ABC/exec', clave: 'k'.repeat(40), gaActivo: true, gaModo: 'real', gaPruebaOk: true }, opt.store || {});
  const log = { sheet: [], exec: [] };
  const noop = () => {}; const ev = { addListener: noop, removeListener: noop };
  const principal = { ok: true, modo: 'real', comprados: [], saltados: {}, sinMedidas: [], grandes: [{ po: PO1, sku: 'TV-1', producto: 'P', piezas: 10 }], resultados: { ok: 0, pend: 0, mal: 0 }, error: '', vistos: [PO1], intentados: [] };
  const chrome = {
    storage: { local: { get: async keys => { const o = {}; (Array.isArray(keys) ? keys : [keys]).forEach(k => { if (k in store) o[k] = store[k]; }); return o; }, set: async o => { Object.assign(store, o); } } },
    runtime: { onInstalled: ev, onStartup: ev, onMessage: ev, getPlatformInfo: async () => ({}), getManifest: () => ({ version: '1.10.5' }) },
    alarms: { create: noop, onAlarm: ev }, idle: { setDetectionInterval: noop, onStateChanged: ev },
    action: { setBadgeText: noop, setBadgeBackgroundColor: noop, setTitle: noop }, cookies: { get: async () => null, onChanged: ev },
    tabs: { create: async o => ({ id: 7, url: o.url }), get: async () => ({ id: 7, status: 'complete', url: 'https://electronicsmexico.site/walmart/guias' }), remove: async () => {}, query: async () => [], onUpdated: ev },
    scripting: { executeScript: async o => { log.exec.push(o); const n = o.func && o.func.name; if (n === 'gaMarcarListos') return [{ result: opt.marcar || { ok: true, modo: o.args[1].modo, marcados: [PO1], marcarian: [], sinGuia: [], fallos: [], error: '' } }]; return [{ result: opt.principal || principal }]; } }
  };
  const c = { console, chrome, importScripts: noop, setTimeout: f => { f(); return 0; }, clearTimeout: noop, setInterval: () => 0, clearInterval: noop, URL, JSON, Date, Promise, Math, Array, Object, String, Number, Set, RegExp, Error,
    fetch: async (u, o) => { const b = JSON.parse(o.body); log.sheet.push(b); const r = b.accion === 'guias_lista' ? (opt.lista || { ok: true, retener: [], enviar: [], forzados: [], conflictos: [], umbralPct: 3, maxPiezas: 5, grandesListos: [] }) : { ok: true };
      return { status: 200, text: async () => JSON.stringify(r), json: async () => r }; },
    crypto: { subtle: { digest: async () => new ArrayBuffer(8) } }, TextEncoder };
  vm.createContext(c); vm.runInContext(gaSrc, c); c.gaEnPagina = vm.runInContext('gaEnPagina', c); c.gaMarcarListos = vm.runInContext('gaMarcarListos', c);
  vm.runInContext(bgSrc, c);
  return { c, store, log };
}
(async () => {
  const corre = (w) => vm.runInContext('gaCiclo', w.c)(true, false);
  const HOY = new Date().toDateString(), hace = min => Date.now() - min * 60000;
  const lista = { ok: true, retener: [], enviar: [], forzados: [], conflictos: [], umbralPct: 3, maxPiezas: 5, grandesListos: [] };
  const base = { ok: true, modo: 'real', comprados: [], saltados: {}, sinMedidas: [], grandes: [], resultados: { ok: 0, pend: 0, mal: 1 }, error: '', vistos: [PO1], intentados: [PO1], fallos: [{ po: PO1, pagada: false, error: 'HTTP 520' }] };
  const intentadasPag = w => w.log.exec.filter(e => e.func.name === 'gaEnPagina').map(e => e.args[1].yaIntentadas);
  // bloqueado hace 20 min: NO se reabre
  let w = mundo({ lista, principal: base, store: { gaIntentadas: { dia: HOY, pos: [PO1] }, gaFallos: { dia: HOY, n: { [PO1]: 3 } }, gaFalloTs: { dia: HOY, t: { [PO1]: hace(20) } } } });
  await corre(w);
  t(intentadasPag(w)[0].includes(PO1), 'a los 20 min sigue bloqueado');
  // bloqueado hace 70 min: se reabre y se vuelve a mandar a la pagina
  w = mundo({ lista, principal: base, store: { gaIntentadas: { dia: HOY, pos: [PO1] }, gaFallos: { dia: HOY, n: { [PO1]: 3 } }, gaFalloTs: { dia: HOY, t: { [PO1]: hace(70) } } } });
  await corre(w);
  t(!intentadasPag(w)[0].includes(PO1), 'a los 70 min se reabre (ya no va en yaIntentadas)');
  t(w.store.gaFallos.n[PO1] === 1 && w.store.gaDesbloq.n[PO1] === 1, 'nueva tanda: cuenta 1 y una reapertura: ' + JSON.stringify(w.store.gaFallos.n) + JSON.stringify(w.store.gaDesbloq.n));
  t(!w.store.gaIntentadas.pos.includes(PO1), 'tras fallar una vez no queda bloqueado todavia');
  // sin hora guardada (bloqueo anterior a este cambio): se reabre
  w = mundo({ lista, principal: base, store: { gaIntentadas: { dia: HOY, pos: [PO1] }, gaFallos: { dia: HOY, n: { [PO1]: 3 } } } });
  await corre(w);
  t(!intentadasPag(w)[0].includes(PO1), 'bloqueo viejo sin hora: se reabre');
  // ya uso sus 2 reaperturas: no se reabre mas
  w = mundo({ lista, principal: base, store: { gaIntentadas: { dia: HOY, pos: [PO1] }, gaFallos: { dia: HOY, n: { [PO1]: 3 } }, gaFalloTs: { dia: HOY, t: { [PO1]: hace(300) } }, gaDesbloq: { dia: HOY, n: { [PO1]: 2 } } } });
  await corre(w);
  t(intentadasPag(w)[0].includes(PO1), 'tope: 2 tandas extra al dia');
  // un pedido que SI salio (no fallo) nunca se reabre aunque pase el tiempo
  w = mundo({ lista, principal: Object.assign({}, base, { fallos: [], intentados: [] }), store: { gaIntentadas: { dia: HOY, pos: [PO1] }, gaFallos: { dia: HOY, n: {} }, gaFalloTs: { dia: HOY, t: {} } } });
  await corre(w);
  t(intentadasPag(w)[0].includes(PO1), 'comprado/enviado: nunca se reabre');
  // el tercer fallo vuelve a bloquear y guarda hora
  w = mundo({ lista, principal: base, store: { gaIntentadas: { dia: HOY, pos: [] }, gaFallos: { dia: HOY, n: { [PO1]: 2 } } } });
  await corre(w);
  t(w.store.gaIntentadas.pos.includes(PO1) && w.store.gaFalloTs.t[PO1] > hace(1), 'el 3er fallo bloquea y guarda la hora');
  console.log('t149: ' + ok + ' ok' + (mal ? ', ' + mal + ' FALLAN' : '')); process.exit(mal ? 1 : 0);
})();
