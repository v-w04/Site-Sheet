// t135 (1-dic): el archivo de precios para Walmart sale con el aspecto de la plantilla original (colores, combinadas, anchos, filas 1 y 5 ocultas).
const fs = require('fs'), path = require('path'), vm = require('vm');
let ok = 0, mal = 0;
const t = (c, m) => { if (c) ok++; else { mal++; console.log('FALLA ' + m); } };
const src = fs.readFileSync(path.join(__dirname, '..', 'apps-script', 'WalmartPrecios.gs'), 'utf8');
const m = src.match(/function wmFormatoPlantilla_\(price, nFilas\) \{[\s\S]*?\n\}\n/);
t(!!m, 'wmFormatoPlantilla_ presente');
t(/wmFormatoPlantilla_\(price, filas\.length\)/.test(src), 'wmConstruirXlsx_ la llama despues de escribir los datos');
const REALES = new Set(['setFontFamily', 'setFontSize', 'setFontColor', 'setFontWeight', 'merge', 'setBackground', 'setHorizontalAlignment', 'setVerticalAlignment', 'setBorder', 'setWrap']);
const reg = { merges: [], hide: [], widths: {}, heights: {}, fondos: {}, desconocidos: [], datos: [] };
function rango(a) {
  const r = { a };
  return new Proxy(r, { get(o, k) {
    if (k === 'a') return a;
    return (...args) => {
      if (!REALES.has(k)) reg.desconocidos.push(k);
      if (k === 'merge') reg.merges.push(a);
      if (k === 'setBackground') reg.fondos[a] = args[0];
      if (typeof a === 'string' && /^\d+$/.test(a.split('|')[0])) reg.datos.push([a, k, args[0]]);
      return o.__p;
    };
  }, set(o, k, v) { o[k] = v; return true; } });
}
function mk(a) { const p = rango(a); p.__p = p; return p; }
const price = { getRange: (...x) => mk(x.length === 1 ? x[0] : x.join('|')), setColumnWidth: (c, px) => { reg.widths[c] = px; }, setRowHeight: (f, px) => { reg.heights[f] = px; }, hideRows: f => reg.hide.push(f) };
const ctx = { SpreadsheetApp: { BorderStyle: { SOLID_MEDIUM: 'M' } } };
vm.createContext(ctx); vm.runInContext(m[0] + ';this.f=wmFormatoPlantilla_;', ctx);
ctx.f(price, 3);
t(JSON.stringify(reg.merges) === JSON.stringify(['D2:D4', 'E2:K2', 'G3:K3', 'G7:K7']), 'combinadas: D2:D4, E2:K2, G3:K3, G7:K7');
t(reg.hide.join(',') === '1,5', 'filas 1 y 5 ocultas');
t(Object.keys(reg.widths).length === 11 && reg.widths[4] === 340 && reg.widths[1] === 215, 'anchos de las 11 columnas');
t(reg.heights[2] === 67, 'fila 2 alta como la plantilla');
t(reg.fondos['E2:K2'] === '#F5863D' && reg.fondos['D2:D4'] === '#F2F2F2' && reg.fondos['E3:K3'] === '#F9DDCC' && reg.fondos['D7'] === '#D9D9D9', 'colores de la plantilla (naranja, gris, durazno)');
t(reg.desconocidos.length === 0, 'solo usa metodos reales de Range: ' + reg.desconocidos.join(','));
t(reg.datos.some(d => d[0].startsWith('10|4|3|1') && d[1] === 'setFontFamily' && d[2] === 'Arial'), 'datos: SKU en Arial 10 con borde');
ctx.f(price, 0);
t(true, 'sin filas de datos no truena');
console.log('t135: ' + ok + ' ok' + (mal ? ', ' + mal + ' FALLAN' : ''));
process.exit(mal ? 1 : 0);
