// t130: casos de precio distinto obsoletos se cierran solos (29-nov). Hoja simulada.
const fs = require('fs'), vm = require('vm');
let ok = 0, bad = 0; const t = (c, m) => { c ? ok++ : (bad++, console.log('FALLA', m)); };
const c = { console, JSON, Date, Object, Array, String, Number, Math, isNaN, isFinite, RegExp, TZ: 'America/Mexico_City' }; vm.createContext(c);
c.normEnc_ = x => String(x === null || x === undefined ? '' : x).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim().toUpperCase();
vm.runInContext(fs.readFileSync(__dirname + '/../apps-script/CasosWalmart.gs', 'utf8'), c);
const ENC = ['FOLIO WALMART', 'FECHA ABIERTO', 'SKU', 'PRODUCTO', 'TIPO', 'MOTIVO', 'ESTADO', 'CORREO ENVIADO', 'SEGUIMIENTO', 'RESOLUCION', 'FECHA CIERRE', 'DETECTADO', 'PEDIDO', 'ULTIMO CORREO', 'ACCION', 'REF WALMART'];
const PD = 'PRECIO DISTINTO A LA CARGA';
const fila = (o) => ENC.map(e => o[e] === undefined ? '' : o[e]);
const filas = [
  fila({ SKU: 'A-1', TIPO: PD, ESTADO: 'POR ABRIR', ACCION: 'Abrir caso en Seller Center' }),            // 0 sigue el error -> se queda
  fila({ SKU: 'B-2', TIPO: PD, ESTADO: 'POR ABRIR', ACCION: 'Abrir caso en Seller Center' }),            // 1 ya no hay error -> cierra
  fila({ SKU: 'C-3', TIPO: PD, ESTADO: 'ABIERTO', FOLIO: '1234' }),                                         // 2 abierto -> no se toca
  fila({ SKU: 'D-4', TIPO: PD, ESTADO: 'POR ABRIR', 'FOLIO WALMART': '55555555' }),                         // 3 con folio -> no se toca
  fila({ SKU: 'E-5', TIPO: 'COBRO DISTINTO', ESTADO: 'POR ABRIR' }),                                        // 4 otro tipo -> no se toca
  fila({ SKU: 'F-6', TIPO: PD, ESTADO: '' }),                                                               // 5 estado vacio -> cierra
  fila({ SKU: 'G-7', TIPO: PD + ' + SYSTEM_PROBLEM EN WALMART', ESTADO: 'POR ABRIR' }),                     // 6 tipo mezclado -> no se toca
  fila({ SKU: 'H-8', TIPO: PD, ESTADO: 'CERRADO' })                                                         // 7 ya cerrado
];
let escritos = [];
const hoja = {
  getLastRow: () => filas.length + 1, getLastColumn: () => ENC.length,
  getRange: (r, cc, n, k) => ({ getValues: () => filas.slice(r - 2, r - 2 + n).map(f => [f[cc - 1]]), setValues: v => { escritos.push(ENC[cc - 1]); v.forEach((x, i) => { filas[i][cc - 1] = x[0]; }); } })
};
c.vdLibro_ = () => ({ getSheetByName: () => hoja });
c.ubicarColumnas_ = () => ({}); c.escrCol_ = (m, e) => ENC.indexOf(e) + 1;
c.peSku_ = x => String(x || '').trim().toUpperCase();
const logs = []; c.logOk_ = (e, m, d) => logs.push(m);
c.cawHoy_ = () => '2026-11-29';
const R = x => vm.runInContext(x, c);
c.err = [{ sku: 'A-1', tipo: PD }, { sku: 'G-7', tipo: 'SYSTEM_PROBLEM EN WALMART' }, { sku: 'B-2', tipo: 'PRECIO EN $0 EN WALMART' }];
const n = R('cawCerrarObsoletos_(err)');
const g = (i, e) => filas[i][ENC.indexOf(e)];
t(n === 2, 'cierra 2 (B-2 y F-6): ' + n);
t(g(0, 'ESTADO') === 'POR ABRIR' && g(0, 'ACCION') !== '', 'A-1: su error sigue hoy, se queda por abrir');
t(g(1, 'ESTADO') === 'CERRADO' && /^DESCARTADO \(ya no aplica/.test(g(1, 'RESOLUCION')) && g(1, 'FECHA CIERRE') instanceof Date && g(1, 'ACCION') === '', 'B-2: cerrado como DESCARTADO con fecha y sin accion (su otro error no es de precio distinto)');
t(g(2, 'ESTADO') === 'ABIERTO' && g(3, 'ESTADO') === 'POR ABRIR' && g(4, 'ESTADO') === 'POR ABRIR' && g(6, 'ESTADO') === 'POR ABRIR' && g(7, 'RESOLUCION') === '', 'abiertos, con folio, de otro tipo, mezclados y ya cerrados: intactos');
t(g(5, 'ESTADO') === 'CERRADO', 'F-6: estado vacio tambien cierra');
t(escritos.every(e => ['ESTADO', 'RESOLUCION', 'FECHA CIERRE', 'ACCION'].indexOf(e) >= 0) && escritos.length === 4, 'solo escribe esas 4 columnas, una vez cada una: ' + escritos.join());
t(logs.length === 1 && /2 caso\(s\) de precio distinto cerrados/.test(logs[0]), 'lo anota en el Log');
// el detector no lo reabre: DESCARTADO cuenta como vigente 30 dias
c.peTabla_ = () => ({ filas: filas, pos: Object.fromEntries(ENC.map((e, i) => [c.normEnc_(e), i])) });
c.peCol_ = (t2, ns) => { const j = t2.pos[c.normEnc_(ns[0])]; return j === undefined ? -1 : j; };
t(R('cawVigentes_()')['B-2'] && R('cawVigentes_()')['B-2'].estado === 'DESCARTADO', 'cawVigentes_ lo ve como DESCARTADO (el detector no lo reabre en 30 dias)');
escritos = []; t(R('cawCerrarObsoletos_(err)') === 0 && escritos.length === 0, 'segunda corrida: no cambia nada');
// guardas: sin errores no hay nada que cerrar solo si la lista de entrada fuese distinta; hoja vacia
hoja.getLastRow = () => 1; t(R('cawCerrarObsoletos_(err)') === 0, 'hoja sin datos: 0');
// llamada desde Comparar Walmart: con menos de 5 killers no se confia en la lista
const cw = fs.readFileSync(__dirname + '/../apps-script/CompararWalmart.gs', 'utf8');
t(/if \(objs\.length >= 5\) \{ var nObs = cawCerrarObsoletos_\(r\.errores\)/.test(cw) && cw.indexOf('cawCerrarObsoletos_') < cw.indexOf('cawDetectar_(r.errores, casos)'), 'Comparar Walmart lo llama antes del detector y solo con 5+ killers activos');
console.log('t130 ok ' + ok + (bad ? ' FALLAS ' + bad : '')); process.exit(bad ? 1 : 0);
