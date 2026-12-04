// t148 (4-dic, ella: "que lo haga el sistema"): pedidos que YA tienen guia pero Walmart los sigue en Nuevo se marcan enviados solos (sin comprar nada). Nada real.
const fs = require('fs'), vm = require('vm'), path = require('path');
let ok = 0, mal = 0; const t = (c, m) => { if (c) ok++; else { mal++; console.log('FALLA ' + m); } };
const dir = path.join(__dirname, '..'), src = n => fs.readFileSync(path.join(dir, n), 'utf8');
const ga = src('extension-cookie/autoguias.js'), bg = src('extension-cookie/background.js');
// ---- simulacion de la pagina
function corre(pedidos, rowsCls, opts, extra) {
  const marcadoCon = [];
  const rows = pedidos.map((p, i) => ({ getAttribute: () => String(i), classList: { contains: c => (rowsCls[i] || []).includes(c) } }));
  const ctx = { console, Date, Set, Array, Object, String, Number, parseInt, setTimeout, Promise, JSON, Math, document: { querySelectorAll: () => rows, getElementById: () => ({ textContent: '' }) } };
  ctx.WG = Object.assign({ corriendo: false, odooOk: true, pedidos, odooEst: {}, ultimoRes: [] }, extra || {});
  pedidos.forEach(p => { ctx.WG.odooEst[p.po] = 'sale'; });
  ctx.wgReintentarMarcar = async () => { marcadoCon.push(ctx.WG.porMarcar.slice()); ctx.WG.ultimoRes = ctx.WG.porMarcar.map(po => ({ purchaseOrderId: po, ok: true })); };
  vm.createContext(ctx); vm.runInContext(ga + '\nthis.__f = gaMarcarListos;', ctx);
  return ctx.__f([], opts).then(R => ({ R, marcadoCon }));
}
(async () => {
  const P = [{ po: '609133913708645', yaTieneGuia: true }, { po: '609133913817093', yaTieneGuia: false }, { po: '609133913663739', yaTieneGuia: true }, { po: '609133913721899', yaTieneGuia: true }, { po: '609133913439212', yaTieneGuia: true }];
  let r = await corre(P, { 2: ['canc-ok'] }, { modo: 'real', todas: true, excluir: ['609133913439212'], esperaMs: 10, marcarMs: 10 });
  t(JSON.stringify(r.marcadoCon) === JSON.stringify([['609133913708645', '609133913721899']]), 'marca solo los que tienen guia, no cancelados y no excluidos: ' + JSON.stringify(r.marcadoCon));
  t(r.R.marcados.length === 2 && r.R.ok === true, 'reporta los 2 marcados');
  r = await corre(P, {}, { modo: 'prueba', todas: true, esperaMs: 10 });
  t(r.marcadoCon.length === 0 && r.R.marcarian.length === 4, 'en PRUEBA no marca, solo dice cuales marcaria: ' + r.R.marcarian.length);
  r = await corre([{ po: '609133913817093', yaTieneGuia: false }], {}, { modo: 'real', todas: true, esperaMs: 10 });
  t(r.marcadoCon.length === 0 && r.R.ok === true, 'sin pedidos con guia: no hace nada');
  r = await corre(P, {}, { modo: 'real', esperaMs: 10 });
  t(r.marcadoCon.length === 0 && r.R.ok === true, 'sin todas ni lista: no marca nada (comportamiento de siempre)');
  r = await corre(P, {}, { modo: 'real', todas: true, esperaMs: 10, marcarMs: 10 }, { odooOk: false });
  t(r.R.error === 'odoo_no_contesto' && r.marcadoCon.length === 0, 'si Odoo no contesta no marca nada');
  // ---- background.js y Sheet
  const iAp = bg.indexOf('se marcan enviados con el boton de la pagina. NO compra ninguna guia. Hasta 3'), iGr = bg.indexOf('28-nov: pedidos con MUCHAS PIEZAS / mucho peso'), iGm = bg.indexOf('gaMarcarListos, args: [listosG');
  t(iAp > iGm && iAp < iGr, 'se corre despues de la compra y de marcar los pedidos grandes');
  t(/gaYaFallos/.test(bg) && />= 3/.test(bg.slice(iAp, iAp + 900)) && /todas: true/.test(bg.slice(iAp, iAp + 1500)), 'maximo 3 intentos al dia por pedido');
  t(/!res\.error/.test(bg.slice(iAp, iAp + 900)), 'solo si la compra de la ronda no tuvo error');
  const ctx = { console, Number, String, Object, Array, Math, isFinite, RegExp, JSON, Date }; vm.createContext(ctx);
  const gg = src('apps-script/GuiasGrandes.gs'); vm.runInContext(gg, ctx);
  t(/p\.tipo === 'yaguia'/.test(gg) && /marcados como enviados solos/.test(gg), 'el Sheet los anota en el Log con su propio texto (no como "muchas piezas")');
  console.log('t148: ' + ok + ' ok' + (mal ? ', ' + mal + ' FALLAN' : '')); process.exit(mal ? 1 : 0);
})();
