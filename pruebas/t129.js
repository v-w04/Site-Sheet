// t129: combos de fotografia/videojuegos (29-nov): el stock vive en el SKU base; las variantes -MSI lo comparten. Datos simulados.
const fs = require('fs'), vm = require('vm');
let ok = 0, bad = 0; const t = (c, m) => { c ? ok++ : (bad++, console.log('FALLA', m)); };
const mk = () => { const c = { console, JSON, Date, Object, Array, String, Number, Math, isNaN, isFinite, RegExp }; vm.createContext(c);
  c.normEnc_ = x => String(x === null || x === undefined ? '' : x).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim().toUpperCase();
  vm.runInContext(fs.readFileSync(__dirname + '/../apps-script/Combos.gs', 'utf8'), c); return c; };
const ctx = mk(), R = c => vm.runInContext(c, ctx);
const st = { 'CAN-A-NEG-1': 5, 'X-Y-NEG-9': 0 };
ctx.st = st;
t(R('cmbStockDe_(st,"CAN-A-NEG-1")') === 5 && R('cmbStockDe_(st,"CAN-A-NEG-1-MSI")') === 5 && R('cmbStockDe_(st,"CAN-A-NEG-1-MSI-2")') === 5 && R('cmbStockDe_(st,"X-Y-NEG-9-MSI-3")') === 0, 'variantes -MSI usan el stock del SKU base');
t(R('cmbStockDe_(st,"NO-EXISTE-1-MSI")') === undefined && R('cmbStockDe_(null,"A")') === undefined, 'sin dato: undefined');
t(R('cmbStockDe_({"A-MSI":3,"A":9},"A-MSI")') === 3, 'si la variante tiene su propia fila, manda esa');
const cat = {}, ventas = {}, stock = {};
const add = (sku, c, pz, base) => { cat[sku] = { cat: c, nombre: 'P ' + sku, precio: 100, publicado: true }; ventas[sku] = pz; if (base) stock[base] = 10; };
// camaras: ventas en -MSI, stock en base
add('CAN-C1-NEG-1-MSI', 'Cámaras Digitales', 39, 'CAN-C1-NEG-1'); add('CAN-C2-NEG-2-MSI-2', 'Cámaras Digitales', 12, 'CAN-C2-NEG-2');
add('CAN-L1-NEG-3-MSI', 'Lentes de Cámara', 80, 'CAN-L1-NEG-3'); add('CAN-L2-NEG-4-MSI-2', 'Lentes de Cámara', 5, 'CAN-L2-NEG-4');
add('SON-K1-NEG-5-MSI', 'Consolas', 71, 'SON-K1-NEG-5'); add('NIN-K2-NEG-6-MSI', 'Consolas', 12, 'NIN-K2-NEG-6');
add('SIN-S1-NEG-7-MSI', 'Consolas', 50, null);   // vende pero no hay stock en ningun lado
ctx.cat = cat; ctx.ventas = ventas; ctx.stock = stock;
let r = R('cmbArmar_([{activa:true,cats:["Cámaras Digitales","Lentes de Cámara"],n:2}], cat, ventas, stock)');
t(r.length === 4 && r[0].stockMin === 10 && r[0].ancla === 80, 'camara + lente: 4 combos aunque las ventas sean de -MSI: ' + r.length);
r = R('cmbArmar_([{activa:true,cats:["Consolas"],n:3}], cat, ventas, stock)');
t(r.length === 1 && r[0].skus.length === 2 && r[0].skus.indexOf('SIN-S1-NEG-7-MSI') < 0, 'consolas con solo 2 modelos con stock: combo de 2 (no se queda vacio) y sin el que no tiene stock');
r = R('cmbArmar_([{activa:true,cats:["Lentes de Cámara"],n:4}], cat, ventas, stock)');
t(r.length === 1 && r[0].skus.length === 2, 'n mayor que el pool se ajusta al pool');
const solo1 = {}; solo1['A-B-C-1-MSI'] = { cat: 'Z', nombre: 'a', precio: 1, publicado: true };
ctx.solo1 = solo1; ctx.v1 = { 'A-B-C-1-MSI': 9 }; ctx.s1 = { 'A-B-C-1': 5 };
t(R('cmbArmar_([{activa:true,cats:["Z"],n:3}], solo1, v1, s1)').length === 0, 'un solo modelo: sin combo');
// reglas mixtas: una sola vez, solo si existen las categorias, sin duplicar
const c2 = mk(); const props = {}; let agregadas = [];
c2.vdProp_ = k => props[k] || ''; c2.vdSetProp_ = (k, v) => { props[k] = v; };
c2.peHojaAsegurar_ = () => ({}); c2.peAgregar_ = (h, enc, filas) => { agregadas = agregadas.concat(filas); };
c2.cmbLeerReglas_ = () => [{ activa: true, cats: ['Consolas de videojuegos', 'Controles para consolas de videojuegos'], n: 2 }];
const d = { cat: { a: { cat: 'Cámaras Digitales', publicado: true }, b: { cat: 'Lentes de Cámara', publicado: true }, c: { cat: 'Consolas de videojuegos', publicado: true }, e: { cat: 'Controles para consolas de videojuegos', publicado: true } } };
c2.d = d; const R2 = x => vm.runInContext(x, c2);
t(R2('cmbReglasMixtasAsegurar_(d)') === true && agregadas.length === 1 && agregadas[0]['CATEGORIA 1'] === 'Cámaras Digitales' && agregadas[0]['CATEGORIA 2'] === 'Lentes de Cámara' && agregadas[0]['ACTIVA'] === 'SI', 'agrega solo la que falta (cámara+lente); la de consola ya estaba');
t(R2('cmbReglasMixtasAsegurar_(d)') === false && agregadas.length === 1, 'segunda corrida: no vuelve a agregar (aunque ella las borre)');
console.log('t129 ok ' + ok + (bad ? ' FALLAS ' + bad : '')); process.exit(bad ? 1 : 0);
