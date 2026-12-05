// t126: TOPES POR PRODUCTO (28-nov, ella): PartyBox y pantallas de 58 salen de 2 en 2 aunque el peso/tamano alcance. Hoja "Topes por producto". Nada real.
const fs = require('fs'), vm = require('vm'), path = require('path');
let ok = 0, bad = 0; const t = (c, m) => { c ? ok++ : (bad++, console.log('FALLA', m)); };
const dir = path.join(__dirname, '..'), src = n => fs.readFileSync(path.join(dir, n), 'utf8');
const ga = src('extension-cookie/autoguias.js');
const m = /\/\/ <topeGuias>([\s\S]*?)\/\/ <\/topeGuias>/.exec(ga);
t(!!m, 'topeGuias tiene sus marcas');
const f = new Function('lista', m[1] + '; return { topeDe, planTope };')({ topesProducto: [] });
const TP = [{ buscar: 'PBSTAGE320', max: 2 }, { buscar: 'PARTYBOX', max: 3 }, { buscar: 'HIS-58QD50R', max: 2 }];
t(f.topeDe('JBL-PBSTAGE320AM-NEG-8756-MSI', TP) === 2, 'Stage 320: tope 2');
t(f.topeDe('JBL-PARTYBOX320MASBATTERY400-NEG-1691', TP) === 3 && f.topeDe('JBL-PARTYBOX710AM-NEG-3165', TP) === 3, 'PartyBox: tope 3 si asi lo pone');
t(f.topeDe('jbl-pbstage320am', [{ buscar: 'PBSTAGE320', max: 2 }, { buscar: 'STAGE', max: 1 }]) === 1, 'si coinciden varios manda el menor');
t(f.topeDe('HIS-58QD50R-NEG-6411-OB', TP) === 2 && f.topeDe('HIS-65A7NQ-NEG', TP) === 0 && f.topeDe('JBL-BATTERY400AM-NEG-2354', TP) === 0 && f.topeDe('JBL-PBWIRELESSMICAM-NEG-9975', TP) === 0, 'pantalla 58 si; otras pantallas, baterias y microfono no');
t(f.topeDe('X-ABC', [{ buscar: 'AB', max: 1 }, { buscar: '', max: 1 }, { buscar: 'ABC', max: 0 }, null]) === 0, 'texto corto (<4), vacio o tope 0: se ignora');
let p = f.planTope(5, 2); t(p.guias === 3 && p.porGuia === 2 && /maximo 2 piezas por guia/.test(p.motivo), 'planTope 5 con tope 2 = 3 guias de 2: ' + JSON.stringify(p));
p = f.planTope(4, 1); t(p.guias === 4 && p.porGuia === 1 && /1 pieza por guia/.test(p.motivo), 'planTope tope 1');
// uso dentro de gaEnPagina
const iTope = ga.indexOf('topeDe(p.sku, topes, p.producto)'), iDims = ga.indexOf("const dims = Array.from(row.querySelectorAll('.wg-dim'))"), iSin = ga.indexOf("salta('sin medidas', po)");
t(iTope > 0 && iDims > iTope && iSin > iDims, 'el tope se revisa antes de pedir medidas (no las necesita)');
t(/!row\.classList\.contains\('canc-ok'\)[\s\S]{0,200}lineas\.length === 1/.test(ga.slice(iTope - 400, iTope + 100)), 'solo pedidos no cancelados y de una linea');
t(/if \(!conTope && !row\.classList\.contains\('canc-ok'\)\)/.test(ga), 'con tope del producto no corre el calculo general');
t(/R\.grandes\.push\(\{ po, sku: String\(p\.sku[^}]*guias: pt\.guias, porGuia: pt\.porGuia, motivo: pt\.motivo/.test(ga), 'reporta a Guias grandes con guias, porGuia y motivo');
t(/lista\.topesProducto/.test(ga), 'lee lista.topesProducto (sin el, no hay topes y queda el calculo general)');
// Sheet
const ctx = { console, Number, String, Object, Array, Math, isFinite, RegExp, JSON, Date }; vm.createContext(ctx);
vm.runInContext(src('apps-script/GuiasGrandes.gs'), ctx);
const R = c => vm.runInContext(c, ctx);
ctx.F = [
  { 'BUSCAR EN SKU': 'pbstage320', 'PIEZAS MAX POR GUIA': 2, ACTIVO: 'SI' },
  { 'BUSCAR EN SKU': 'PARTYBOX', 'PIEZAS MAX POR GUIA': '3 pzas', ACTIVO: 'Sí' },
  { 'BUSCAR EN SKU': 'HIS-58QD50R', 'PIEZAS MAX POR GUIA': 2, ACTIVO: 'NO' },
  { 'BUSCAR EN SKU': 'ABC', 'PIEZAS MAX POR GUIA': 2, ACTIVO: 'SI' },
  { 'BUSCAR EN SKU': 'XXXXXX', 'PIEZAS MAX POR GUIA': 0, ACTIVO: 'SI' },
  { 'BUSCAR EN SKU': 'YYYYYY', 'PIEZAS MAX POR GUIA': 'x', ACTIVO: 'SI' }
];
const tl = R('ggTopesLeer_(F)');
t(tl.length === 2 && tl[0].buscar === 'PBSTAGE320' && tl[0].max === 2 && tl[1].buscar === 'PARTYBOX' && tl[1].max === 3, 'ggTopesLeer_: solo activos y legibles, en mayusculas: ' + JSON.stringify(tl));
t(R('ggTopesLeer_([])').length === 0 && R('ggTopesLeer_(null)').length === 0, 'sin filas: lista vacia');
t(Array.isArray(R('ggTopes_()')) && R('ggTopes_()').length === R('GG_APILABLES_BASE.length'), 'ggTopes_ sin hoja o con error: solo la base apilable (3-dic); sin ella queda el calculo general');
const sem = R('GG_TOPES_SEMILLA');
const skus = ['JBL-PBSTAGE320AM-NEG-8756', 'JBL-PBSTAGE320SWAM-BLA-6918-MSI', 'JBL-PARTYBOX320MASBATTERY400-NEG-1691', 'JBL-PARTYBOX710AM-NEG-3165', 'JBL-PARTYBOX720AM-NEG-4289-OB', 'JBL-PARTYBOXGOBAM-NEG-2596', 'JBL-PARTYBOXOTG2BAM-NEG-4692', 'JBL-JBLPARTYBOXULTAM-NEG', 'JBL-PBCLUB120AM-NEG-9517', 'JBL-PBCLUB120SWAM-BLA-7052', 'JBL-CLUB120CONBATERIA200-NEG-7955', 'JBL-JBLPBENCORE2PL2MAM-NEG-7105', 'JBL-JBLPBENCOREESSAM-NEG-8856', 'JBL-PBENCORE22MICAM-NEG-1158', 'JBL-PBENCORE2MICAM-NEG-8771', 'JBL-PBENCOREESS2AM-NEG-1059', 'HIS-58QD50R-NEG-6411', 'HIS-58R6E3-NEG-6819', 'QUA-Q58N24-NEG-7491-CVA'];
const noSkus = ['JBL-BATTERY200AM-NEG-2453', 'JBL-BATTERY400AM-NEG-2354-MSI', 'JBL-PBWIRELESSMICAM-NEG-9975', 'JBL-SB580BLKAM-NEG-9203', 'JBL-CHARGE6REDAM-ROJ-7458', 'QUA-NVME128Z-NEG-5823-CVA'];
const sT = sem.map(r => ({ buscar: String(r[0]).toUpperCase(), max: r[1] }));
t(skus.every(s => f.topeDe(s, sT) >= 1), 'la semilla atrapa los 19 SKU de PartyBox y pantallas de 58 del Sheet: ' + skus.filter(s => !(f.topeDe(s, sT) >= 1)).join(','));
t(noSkus.every(s => f.topeDe(s, sT) === 0), 'la semilla NO toca baterias, microfono, SB580, Charge ni SSD: ' + noSkus.filter(s => f.topeDe(s, sT) !== 0).join(','));
t(f.topeDe('JBL-PBSTAGE320AM-NEG-8756', sT) === 2, 'Stage 320 queda en 2');
t(R('GG_TOPES_ENC.join("|")') === 'BUSCAR EN SKU|PIEZAS MAX POR GUIA|ACTIVO|NOTA|APILAR|LARGO CM|ANCHO CM|ALTO CM|PESO KG' && sem.every(r => r.length === R('GG_TOPES_ENC.length')), 'encabezados y filas de la semilla cuadran');
t(/\['Topes por producto',\s+'WALMART'/.test(src('apps-script/Organizar.gs')) && /'Reglas de envio', 'Topes por producto'\]/.test(src('apps-script/Organizar.gs')), 'registrada en el indice y como hoja que ella llena');
t(/topesProducto: ggTopes_\(\)/.test(src('apps-script/GuiasAuto.gs')), 'guias_lista manda topesProducto');
console.log(bad ? 'FALLAN ' + bad : 't126 ok ' + ok); process.exit(bad ? 1 : 0);
