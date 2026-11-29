// t123: combos solos (28-nov, ella): el ciclo de ventas analiza los combos cada hora sin ventanas, solo reescribe la hoja si cambio la lista y deja lo nuevo para que ella decida. Nada real.
const fs = require('fs'), vm = require('vm'), crypto = require('crypto');
let ok = 0, bad = 0; const t = (c, m) => { c ? ok++ : (bad++, console.log('FALLA', m)); };
const ctx = { console, JSON, Date, Object, Array, String, Number, Math, isNaN, isFinite, RegExp }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(__dirname + '/../apps-script/Combos.gs', 'utf8'), ctx);
const R = c => vm.runInContext(c, ctx);
// piezas puras
ctx.pv = [{ skus: ['A', 'B', 'C'], decision: 'SI' }, { skus: ['X', 'Y'], decision: '' }]; ctx.nv = [{ skus: ['C', 'A', 'B'] }, { skus: ['D', 'E', 'F'] }, { skus: ['G', 'H'] }];
t(JSON.stringify(R('cmbNuevos_(pv, nv).map(function (f) { return f.skus.join(""); })')) === '["DEF","GH"]', 'cmbNuevos_: solo los combos que no estaban (sin importar el orden de los SKU)');
t(R('cmbNuevos_([], nv).length') === 3 && R('cmbNuevos_(pv, []).length') === 0, 'cmbNuevos_: sin previas todo es nuevo; sin nuevas nada');
// avisos: con ventana (menu) o solo Log (automatico)
const info = [], dias = [];
ctx.dlgInfo_ = (a, b, c) => info.push(c + ': ' + b); ctx.avisoDia_ = (k, n, e, m) => dias.push(n + ' ' + m);
R('cmbAviso_(false, "Combos", "hola", "aviso")'); R('cmbAviso_(true, "Combos", "bien", "ok")'); R('cmbAviso_(true, "Combos", "falta algo\\nmas", "aviso")'); R('cmbAviso_(true, "Combos", "roto", "error")');
t(info.length === 1 && dias.length === 2 && dias[0] === 'WARN Combos: falta algo' && dias[1] === 'ERROR Combos: roto', 'cmbAviso_: menu = ventana; automatico = nada si ok, Log WARN/ERROR si no: ' + JSON.stringify(dias));
// corrida automatica completa con hojas simuladas
const norm = x => String(x == null ? '' : x).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim().toUpperCase();
const libro = {}, tabla = (enc, filas) => ({ enc: enc.slice(), filas: filas.map(f => f.slice()) }), logs = [], props = {}, escrituras = [];
ctx.logOk_ = (e, m) => logs.push('OK ' + m); ctx.logErr_ = (e, m) => logs.push('ERR ' + m); ctx.logWarn_ = (e, m) => logs.push('WARN ' + m); ctx.flushLog_ = () => {};
ctx.VD_LOCK_MS = 20000; let lockLibre = true;
ctx.LockService = { getScriptLock: () => ({ tryLock: () => lockLibre, releaseLock: () => {} }) };
ctx.normEnc_ = x => String(x === null || x === undefined ? '' : x).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim().toUpperCase();   // viene de Columnas.gs
ctx.vdProp_ = k => props[k] || ''; ctx.vdSetProp_ = (k, v) => { props[k] = v; };
ctx.sha256_ = s => crypto.createHash('sha256').update(s).digest('hex');
ctx.peTabla_ = n => { const h = libro[n]; if (!h) return null; const pos = {}; h.enc.forEach((x, i) => { if (pos[norm(x)] === undefined) pos[norm(x)] = i; }); return { enc: h.enc, pos, filas: h.filas }; };
ctx.peCol_ = (tb, ns) => { for (const n of ns) { const j = tb.pos[norm(n)]; if (j !== undefined) return j; } return -1; };
ctx.peHojaAsegurar_ = (n, enc) => { if (!libro[n]) libro[n] = tabla(enc, []); return { _n: n, getLastRow: () => libro[n].filas.length + 1 }; };
ctx.ubicarColumnas_ = () => ({});
ctx.peAgregar_ = (h, enc, filas) => { filas.forEach(x => libro[h._n].filas.push(libro[h._n].enc.map(e => x[e] === undefined ? '' : x[e]))); };
ctx.reescribirHoja_ = (h, enc, filas) => { escrituras.push(h._n); libro[h._n].enc = enc.slice(); libro[h._n].filas = filas.map(f => f.slice()); };
const cat = {}, ventas = {}, stock = {};
const add = (sku, c, pz, st) => { cat[sku] = { cat: c, publicado: true }; ventas[sku] = pz; stock[sku] = st; };
add('SON-DS1-NEG-6-MSI', 'Controles', 40, 9); add('SON-DS2-BLA-7-MSI', 'Controles', 30, 9); add('SON-DS3-ROJ-8-MSI', 'Controles', 12, 9);
const montar = () => {
  libro['Walmart'] = tabla(['SKU', 'CATEGORIA', 'ESTATUS', 'PRECIO', 'NOMBRE'], Object.keys(cat).map(k => [k, cat[k].cat, 'PUBLISHED', 100, 'Prod ' + k]));
  libro['Ventas 30 dias'] = tabla(['SKU', 'PRODUCTO', 'PIEZAS'], Object.keys(ventas).map(k => [k, '', ventas[k]]));
  libro['Inventario Actual'] = tabla(['SKU', 'Producto', 'Libre'], Object.keys(stock).map(k => [k, '', stock[k]]));
};
montar(); info.length = 0; dias.length = 0;
R('cmbProgramado_()');
const C = () => libro['Combos candidatos'];
const eC = () => escrituras.filter(x => x === 'Combos candidatos').length, eD = () => escrituras.filter(x => x === 'Combos depurados').length, D = () => libro['Combos depurados'];
t(C() && C().filas.length >= 1 && info.length === 0, 'corrida automatica: arma la hoja y NO abre ventanas');
const iD = () => C().enc.indexOf('DECISION');
C().filas[0][iD()] = 'SI';   // ella decide
escrituras.length = 0; R('cmbProgramado_()');
t(eC() === 0 && C().filas[0][iD()] === 'SI', 'misma lista de combos: no reescribe la hoja (no mueve filas mientras ella decide)');
// el SI que ella marco pasa solo a Combos depurados (sin ventana), y sin cambios no se reescribe
t(D() && D().filas.length === 1 && D().filas[0][0] === C().filas[0][C().enc.indexOf('SKU 1')], 'el SI pasa solo a Combos depurados: ' + (D() && D().filas.length));
escrituras.length = 0; R('cmbProgramado_()');
t(eD() === 0, 'mismos SI: no reescribe Combos depurados');
// aparece un producto nuevo que vende: sale un combo nuevo, lo decidido se conserva
add('SON-DS4-AZU-9-MSI', 'Controles', 25, 9); montar();
const nAntes = C().filas.length; logs.length = 0; R('cmbProgramado_()');
t(eC() === 1 && C().filas.length > nAntes, 'producto nuevo: la lista cambia y se reescribe');
t(C().filas.some(f => f[iD()] === 'SI'), 'lo que ella ya habia decidido se conserva');
const libre = C().filas.find(f => !f[iD()]); libre[iD()] = 'NO'; escrituras.length = 0; R('cmbProgramado_()');
t(eD() === 0 && D().filas.length === 1, 'un NO no entra a depurados');
libre[iD()] = 'SI'; escrituras.length = 0; R('cmbProgramado_()');
t(eD() === 1 && D().filas.length === 2, 'otro SI nuevo: depurados se actualiza solo');
libre[iD()] = ''; R('cmbProgramado_()');
t(logs.some(l => /nuevo\(s\) por decidir/.test(l)), 'el Log dice cuantos combos nuevos le tocan decidir: ' + logs.join(' | '));
// pasadas 24 h se refresca aunque no haya cambios (piezas, stock y precio al dia)
props['CMB_ULT'] = String(Date.now() - 25 * 3600000); escrituras.length = 0; R('cmbProgramado_()');
t(eC() === 1, 'pasadas 24 h se refresca la hoja aunque la lista sea la misma');
// candado ocupado y sin Ventas 30 dias: no truena, no abre ventanas
lockLibre = false; info.length = 0; dias.length = 0; R('cmbProgramado_()');
t(info.length === 0 && dias.length === 0, 'candado ocupado (automatico): no abre ventana ni ensucia Salud con avisos'); R('combosCandidatosActualizar()'); t(info.length === 1 && /candado/.test(info[0]), 'candado ocupado desde el menu: si avisa con ventana'); lockLibre = true;
delete libro['Ventas 30 dias']; escrituras.length = 0; dias.length = 0; info.length = 0; R('cmbProgramado_()');
t(eC() === 0 && dias.some(d => /Ventas 30 dias/.test(d)) && info.length === 0, 'sin Ventas 30 dias: avisa una vez al dia en el Log y no toca la lista');
// el menu sigue igual: con ventana
montar(); info.length = 0; R('combosCandidatosActualizar()');
t(info.length === 1 && /candidatos/.test(info[0]), 'desde el menu sigue saliendo su ventana');
// cableado en el ciclo de ventas
const vd = fs.readFileSync(__dirname + '/../apps-script/VentaDiaria.gs', 'utf8');
t(/'combos': cmbProgramado_, 'formatos'/.test(vd), 'ventasProgramado trae el paso "combos" (cada ciclo de 60 min)');
console.log(bad ? 'FALLAN ' + bad : 't123 ok ' + ok); process.exit(bad ? 1 : 0);
