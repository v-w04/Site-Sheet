// t137 (1-dic): hoja "No enviar precio": los SKU que Walmart rechazo no se mandan ni en precios ni en killers; se crea sola la primera vez; si falla no frena el archivo.
const fs = require('fs'), path = require('path'), vm = require('vm');
let ok = 0, mal = 0;
const t = (c, m) => { if (c) ok++; else { mal++; console.log('FALLA ' + m); } };
const src = fs.readFileSync(path.join(__dirname, '..', 'apps-script', 'SubidaPrecios.gs'), 'utf8');
const org = fs.readFileSync(path.join(__dirname, '..', 'apps-script', 'Organizar.gs'), 'utf8');
const quita = n => { const m = src.match(new RegExp('function ' + n + '\\([^)]*\\) \\{[\\s\\S]*?\\n\\}\\n')); if (!m) throw new Error('falta ' + n); return m[0]; };
const codigo = ['spRedondo_', 'spFila_', 'spNoEnviarDe_', 'spNoEnviarAsegurar_', 'spNoEnviarMapa_', 'spFilasPrecios_', 'spFilasKillers_'].map(quita).join('\n') +
  '\n' + src.match(/var SP_HOJA_NOENVIAR[\s\S]*?\];\n/)[0] + src.match(/var SP_NOENVIAR_INICIAL = \[[\s\S]*?\n\];\n/)[0];
const norm = x => String(x).trim().toUpperCase();
function hoja(enc, filas) { return { enc, filas, pos: Object.fromEntries(enc.map((e, i) => [norm(e), i])) }; }
function mundo(o) {
  const logs = [], estado = { hojaNoEnviar: o.hojaNoEnviar, creada: false, escrito: null };
  const ctx = {
    TZ: 'America/Mexico_City', SP_ETAPA: 'SUBIDA', SP_HOJA_EXPORTAR: 'EXPORTAR', SP_HOJA_KACT: 'Killers activos', WM_MULT_TACHADO: 1.3, WM_MIN_ADELANTO: 7,
    Utilities: { formatDate: () => '2026-12-01' }, Date, Number, Math, String, Object, isNaN,
    logOk_: (e, m) => logs.push('OK ' + m), logWarn_: (e, m) => logs.push('WARN ' + m),
    peCol_: (tb, ns) => { for (const n of ns) { const j = tb.pos[norm(n)]; if (j !== undefined) return j; } return -1; },
    peTabla_: nom => nom === 'No enviar precio' ? (estado.hojaNoEnviar === 'falla' ? (() => { throw new Error('Se agoto el tiempo\nmas'); })() : estado.hojaNoEnviar) : null,
    vdLibro_: () => ({ getSheetByName: () => (estado.hojaNoEnviar ? {} : null) }),
    vdHoja_: () => ({ getLastRow: () => 0, getRange: () => ({ setValues() {}, setFontWeight() {} }), getFrozenRows: () => 0, setFrozenRows() {} }),
    vdEscribir_: (h, enc, filas) => { estado.escrito = filas; estado.creada = true; estado.hojaNoEnviar = hoja(enc, filas); },
    getHoja_: nom => ({ getLastRow: () => 1 + o[nom].length, getLastColumn: () => 4, getRange: () => ({ getValues: () => o[nom] }) }),
    colsHoja_: (h, req, opc) => { const m = {}; (req || []).concat(opc || []).forEach(n => { m[n] = o.cols[n] === undefined ? -1 : o.cols[n]; }); return m; },
    exManoLeer_: () => ({ mano: {} }), wmAhoraMasMinutos_: () => new Date(Date.UTC(2026, 11, 1, 16, 0)), spFinPrecios_: () => new Date(Date.UTC(2027, 1, 1, 5, 59)),
    wmAUtc_: d => d,
  };
  vm.createContext(ctx); vm.runInContext(codigo + ';this.P=spFilasPrecios_;this.K=spFilasKillers_;this.D=spNoEnviarDe_;this.M=spNoEnviarMapa_;this.A=spNoEnviarAsegurar_;this.N=SP_NOENVIAR_INICIAL;', ctx);
  return { ctx, logs, estado };
}
const EXP = [['AAA', 1, 1, 100], ['BBB', 1, 1, 200], ['CCC', 1, 1, 300]];
const base = { EXPORTAR: EXP, 'Killers activos': [['AAA', 'x', 80, new Date(Date.UTC(2026, 11, 31, 23, 59))], ['BBB', 'x', 90, new Date(Date.UTC(2026, 11, 31, 23, 59))]],
  cols: { 'SKU WALMART': 0, 'PRECIO CARGA': 3, SKU: 0, 'Precio negociado': 2, 'Fecha formato': 3 } };
// lista inicial
let w = mundo({ ...base, hojaNoEnviar: null });
t(w.ctx.N.length === 16, '16 SKU iniciales (15 de los errores + el OB: ' + w.ctx.N.length + ')');
t(!w.ctx.N.some(x => /HP-14DQ6104DX/.test(x[0])), 'el HP de killers NO esta en la lista');
t(w.ctx.N.some(x => x[0] === 'AMA-FIRETVMAX4K-NEG-7969-OB'), 'el OB despublicado esta en la lista');
t(new Set(w.ctx.N.map(x => x[0].toLowerCase())).size === w.ctx.N.length, 'sin repetidos en la lista inicial');
// primera vez: crea la hoja con los SKU iniciales
let r = w.ctx.P();
t(w.estado.creada && w.estado.escrito.length === 16 && w.estado.escrito[0].length === 3, 'primera vez: crea la hoja con 16 filas [SKU, MOTIVO, FECHA]');
t(r.filas.length === 3 && r.excluidos.length === 0, 'ninguno de AAA/BBB/CCC esta excluido');
// con una hoja del usuario: salta los de la lista (sin importar mayusculas) y no vuelve a sembrar
const lista = hoja(['SKU WALMART', 'MOTIVO', 'FECHA'], [['bbb', 'x', ''], ['ZZZ', 'y', ''], ['', '', '']]);
w = mundo({ ...base, hojaNoEnviar: lista });
r = w.ctx.P();
t(r.filas.map(f => f[3]).join() === 'AAA,CCC' && r.excluidos.join() === 'BBB', 'precios: BBB (minusculas en la lista) no va, AAA y CCC si');
t(!w.estado.creada, 'si la hoja ya existe no se vuelve a sembrar (tu lista manda)');
r = w.ctx.K();
t(r.filas.map(f => f[3]).join() === 'AAA' && r.excluidos.join() === 'BBB', 'killers: BBB no va, AAA si');
// sin encabezado SKU WALMART: no excluye nada
w = mundo({ ...base, hojaNoEnviar: hoja(['OTRA'], [['AAA']]) });
t(w.ctx.P().filas.length === 3, 'hoja sin columna SKU WALMART: no excluye nada');
// la hoja truena: se avisa y el archivo se arma igual
w = mundo({ ...base, hojaNoEnviar: 'falla' });
r = w.ctx.P();
t(r.filas.length === 3 && w.logs.some(l => /^WARN No pude leer la hoja "No enviar precio"/.test(l)), 'si falla la hoja: WARN en el Log y el archivo sale igual');
// la hoja registrada en Organizar y el aviso del menu
t(/\['No enviar precio',\s+'PRECIOS'/.test(org), 'hoja registrada en Organizar (familia PRECIOS)');
t(/SKU no van porque estan en la hoja/.test(src), 'el aviso del menu cuenta los excluidos');
console.log('t137: ' + ok + ' ok' + (mal ? ', ' + mal + ' FALLAN' : ''));
process.exit(mal ? 1 : 0);
