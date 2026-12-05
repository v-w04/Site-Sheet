// t147 (3-dic, ella): laptops (hasta 4) y pantallas (hasta 3) se APILAN en una sola guia: lado corto x piezas, peso sumado. Hoja "Topes por producto" (APILAR, LARGO/ANCHO/ALTO CM, PESO KG). Nada real.
const fs = require('fs'), vm = require('vm'), path = require('path');
let ok = 0, mal = 0; const t = (c, m) => { if (c) ok++; else { mal++; console.log('FALLA ' + m); } };
const dir = path.join(__dirname, '..'), src = n => fs.readFileSync(path.join(dir, n), 'utf8');
const ga = src('extension-cookie/autoguias.js');
const mm = /\/\/ <topeGuias>([\s\S]*?)\/\/ <\/topeGuias>/.exec(ga);
const f = new Function('lista', mm[1] + '; return { topeDe, planTope, topeRegla, apilarCaja };')({ topesProducto: [] });
// ---- caja apilada
let c = f.apilarCaja({ L: 40, W: 20, H: 10, KG: 1 }, 2); t(JSON.stringify(c) === JSON.stringify({ L: 40, W: 20, H: 20, KG: 2 }), 'laptop x2 = 40x20x20, 2 kg: ' + JSON.stringify(c));
c = f.apilarCaja({ L: 40, W: 20, H: 10, KG: 1 }, 3); t(c.H === 30 && c.KG === 3 && c.L === 40 && c.W === 20, 'laptop x3 = 40x20x30, 3 kg');
c = f.apilarCaja({ L: 40, W: 20, H: 10, KG: 1 }, 4); t(c.H === 40 && c.KG === 4, 'laptop x4 = 40x20x40, 4 kg');
c = f.apilarCaja({ L: 80, W: 60, H: 15, KG: 7 }, 2); t(c.L === 80 && c.W === 60 && c.H === 30 && c.KG === 14, 'tele 80x60x15 x2 = 80x60x30 (el lado corto), peso sumado: ' + JSON.stringify(c));
c = f.apilarCaja({ L: 80, W: 60, H: 15, KG: 7 }, 3); t(c.H === 45 && c.KG === 21, 'tele x3 = 80x60x45');
c = f.apilarCaja({ L: 21, W: 89, H: 51, KG: 8 }, 2); t(c.L === 42 && c.W === 89 && c.H === 51 && c.KG === 16, 'tele de Odoo 21x89x51: el corto es el largo (21 x2 = 42): ' + JSON.stringify(c));
c = f.apilarCaja({ L: 13, W: 60, H: 102, KG: 6 }, 2); t(c.L === 26 && c.KG === 12, 'tele 13x60x102: corto = 13');
// ---- regla del producto
const TP = [{ buscar: 'HP-14DQ6101DX', max: 4, apilar: true, L: 40, W: 20, H: 10, KG: 1 }, { buscar: 'TCL-40Q35F', max: 3, apilar: true, L: 0, W: 0, H: 0, KG: 0 }];
t(f.topeRegla('HP-14DQ6101DX-PLA-7770', TP).max === 4 && f.topeRegla('HP-14DQ6101DX-PLA-7770-OB', TP).apilar === true && f.topeRegla('TCL-40Q35F-NEG-8705-MSI', TP).max === 3 && f.topeRegla('JBL-X', TP) === null, 'topeRegla encuentra la fila (y null si no hay)');
// ---- dentro de gaEnPagina: va antes de "sin medidas" y solo con tope + APILAR
const iAp = ga.indexOf('Apilar (3-dic'), iSin = ga.indexOf("salta('sin medidas', po)");
t(iAp > 0 && iSin > iAp, 'apilar va ANTES de retener por sin medidas');
const iFin = ga.indexOf('      if (dims.length < 4 || dims.some', iAp), bloque = ga.slice(ga.indexOf('\n', iAp) + 1, iFin);
function corre(vals, regAp, nAp) {
  const dims = ['L', 'W', 'H', 'KG'].map((k, i) => ({ value: vals[i], getAttribute: () => k, dispatchEvent() {} }));
  global.Event = function () {}; const R = { rellenadas: [] };
  new Function('dims', 'p', 'po', 'R', 'conTope', 'regAp', 'nAp', 'apilarCaja', bloque)(dims, { sku: 'X' }, '1', R, true, regAp, nAp, f.apilarCaja);
  return { v: dims.map(d => d.value), R };
}
let r = corre(['7', '31', '46', ''], TP[0], 3); t(r.v.join('x') === '40x20x30x3' && r.R.rellenadas[0].apilada === 3, 'HP x3 (Odoo 7x31x46 sin peso): se llena 40x20x30 y 3 kg con la caja de la hoja: ' + r.v);
r = corre(['', '', '', ''], TP[0], 2); t(r.v.join('x') === '40x20x20x2', 'HP x2 aunque Odoo no tenga nada: 40x20x20, 2 kg');
r = corre(['20', '89', '51', '8'], TP[1], 2); t(r.v.join('x') === '40x89x51x16', 'TCL x2 con la caja de Odoo (20x89x51, 8 kg): 40x89x51 y 16 kg: ' + r.v);
r = corre(['20', '89', '51', ''], TP[1], 2); t(r.v.join('x') === '20x89x51x', 'TCL sin peso en Odoo: no inventa, queda para "sin medidas"');
r = corre(['20', '89', '51', '8'], { buscar: 'ABCD', max: 3, apilar: false }, 2); t(r.v.join('x') === '20x89x51x8' && r.R.rellenadas.length === 0, 'sin APILAR no toca nada');
// ---- Sheet
const ctx = { console, Number, String, Object, Array, Math, isFinite, RegExp, JSON, Date }; vm.createContext(ctx);
vm.runInContext(src('apps-script/GuiasGrandes.gs'), ctx);
const R = x => vm.runInContext(x, ctx);
t(R('GG_APILABLES_BASE.map(function(x){return x.buscar+":"+x.max}).join()') === 'HP-14DQ6101DX:4,TCL-40Q35F:3,INS-NS40FEFL26:3,MOCHILA:5', 'base: HP 4, TCL 3, Insignia 3, Mochila 5');
ctx.F = [{ 'BUSCAR EN SKU': 'hp-14dq6101dx', 'PIEZAS MAX POR GUIA': 4, ACTIVO: 'SI', APILAR: 'SI', 'LARGO CM': 40, 'ANCHO CM': '20', 'ALTO CM': 10, 'PESO KG': '1 kg' }, { 'BUSCAR EN SKU': 'PARTYBOX', 'PIEZAS MAX POR GUIA': 2, ACTIVO: 'SI' }];
const tl = R('ggTopesLeer_(F)');
t(tl[0].apilar === true && tl[0].L === 40 && tl[0].W === 20 && tl[0].H === 10 && tl[0].KG === 1 && tl[1].apilar === false && tl[1].KG === 0, 'ggTopesLeer_ lee APILAR y la caja de una pieza: ' + JSON.stringify(tl));
t(R('GG_TOPES_SEMILLA.every(function(r){return r.length===GG_TOPES_ENC.length})'), 'la semilla cuadra con los encabezados');
// ---- cierre de comprados
const iC = src('apps-script/GuiasAuto.gs').indexOf('ggCerrarComprados_(limpio.comprados)'), iR = src('apps-script/GuiasAuto.gs').indexOf('cgRegistrarCompras_(limpio.comprados)');
t(iC > 0 && iC < iR, 'guias_reporte cierra de Guias grandes los pedidos que la extension compro (solo REAL)');
t(/GG_ENVIADO\)[\s\S]{0,200}compro su guia sola/.test(src('apps-script/GuiasGrandes.gs')), 'los cierra como ENVIADO con nota');
const bm = JSON.parse(R('JSON.stringify(GG_APILABLES_BASE.filter(function(x){return x.buscar==="MOCHILA"})[0])'));
t(bm.max === 5 && bm.apilar === true && bm.L === 40 && bm.W === 20 && bm.H === 10 && bm.KG === 1, 'mochila: 5 por guia apiladas, caja de una 40x20x10 1 kg (5 = 40x20x50, 5 kg)');
t(R('ggTopes_().filter(function(x){return x.buscar==="MOCHILA"}).length') === 1 && 'GOO-GA03030US-BLA-1392-MOCHILA'.indexOf('MOCHILA') >= 0, 'el tope de MOCHILA viaja a la extension y el SKU del pedido lo contiene');
console.log('t147: ' + ok + ' ok' + (mal ? ', ' + mal + ' FALLAN' : '')); process.exit(mal ? 1 : 0);
