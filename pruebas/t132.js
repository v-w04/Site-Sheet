// t132 (30-nov): pagina de monitores. Monitor.gs (accion "monitor", solo lectura) y docs/monitor.js (escapa todo lo que viene del Sheet)
const fs = require('fs'), path = require('path'), vm = require('vm');
const raiz = path.join(__dirname, '..');
let ok = 0, mal = 0;
const t = (c, m) => { if (c) ok++; else { mal++; console.log('FALLA ' + m); } };
const lee = (...p) => fs.readFileSync(path.join(raiz, ...p), 'utf8');

// ---- Monitor.gs ----
const gs = lee('apps-script', 'Monitor.gs');
t(!/setValue|setValues|appendRow|clear\(|deleteRow|setProperty|deleteProperty/.test(gs), 'Monitor.gs no escribe nada (solo lectura)');
const web = lee('apps-script', 'WebAPI.gs');
t(web.indexOf("accion === 'monitor'") > web.indexOf('validateSession_(p.token)'), 'la accion monitor exige sesion valida (va despues de validateSession_)');
const hojas = {
  Reporte: { columnas: ['AREA', 'PREGUNTA', 'RESPUESTA', 'ESTADO', 'ACCION', 'LLENA', 'ACTUALIZADO'], filas: [
    ['SOBREVENTA', '¿Abiertas?', '3', '⚠️', 'Revisar', 'AUTO', 'x'], ['CONEXIONES', '¿PCs?', 'todas', '✅', '', 'AUTO', 'x'], ['', '', '', '', '', '', ''], ['VENTAS', '¿Mes?', '$1', '❌', '', 'AUTO', 'x']] },
  Salud: { columnas: ['DETALLE', 'PROCESO', 'ESTADO', 'HACE'], filas: [['ok', 'PRECIOS', '✅', '5 min']] }   // columnas en otro orden a proposito
};
const ctx = {
  RP_HOJA: 'Reporte', RP_ENC: ['AREA', 'PREGUNTA', 'RESPUESTA', 'ESTADO', 'ACCION', 'ACTUALIZADO'], SALUD: { hoja: 'Salud', enc: ['PROCESO', 'CADA (aprox)', 'ULTIMA BUENA', 'HACE', 'ULTIMO ERROR', 'ESTADO', 'DETALLE'] }, HOJA: { LOG: 'Log' },
  leerTabla_: n => hojas[n] || { columnas: [], filas: [] },
  props_: () => ({}), extOrdenResp_: () => ({ pcs: [{ id: 'abc123', nombre: 'FORCEV', activa: true, turno: true, visto: 1000, lugar: 1, elegido: true }, { id: 'zz', nombre: 'DELL', activa: false, turno: false, visto: 5 }] }),
  getSpreadsheet_: () => ({ getSheetByName: () => ({
    getLastRow: () => 6, getLastColumn: () => 5,
    getRange: (r, c, nr, nc) => ({ getDisplayValues: () => r === 1 ? [['Hora', 'Nivel', 'Etapa', 'Mensaje', 'Detalles (JSON)']] :
      Array.from({ length: nr }, (_, i) => ['h' + (r + i), 'WARN', 'PRECIOS', 'msg ' + (r + i), '{"secreto":1}']) }) }) }),
  Date, JSON, Object, Math, String, Number
};
vm.createContext(ctx); vm.runInContext(gs + ';this.mnAtender_=mnAtender_;this.mnResumen_=mnResumen_;this.mnObjetos_=mnObjetos_', ctx);
const r = ctx.mnAtender_({});
t(r.ok === true && r.reporte.length === 3, 'Reporte: 3 filas con datos (la vacia se descarta)');
t(r.resumen.ok === 1 && r.resumen.aviso === 1 && r.resumen.mal === 1, 'resumen cuenta ✅ ⚠️ ❌');
t(r.salud.length === 1 && r.salud[0].PROCESO === 'PRECIOS' && r.salud[0].HACE === '5 min' && r.salud[0].ESTADO === '✅', 'Salud se lee por encabezado aunque cambie el orden de columnas');
t(r.pcs.length === 2 && r.pcs[0].nombre === 'FORCEV' && r.pcs[0].turno && !('id' in r.pcs[0]) && !('lugar' in r.pcs[0]), 'PCs: solo nombre/activa/turno/visto (sin id interno)');
t(r.log.length === 5 && r.log[0].hora === 'h6' && !JSON.stringify(r.log).includes('secreto'), 'Log: ultimas lineas, la mas nueva primero, sin la columna de detalles');
t(r.reporte.every(f => !('LLENA' in f)), 'Reporte: no se manda la columna LLENA');

// ---- monitor.js (DOM falso) ----
const js = lee('docs', 'monitor.js');
const els = {}; const el = id => els[id] || (els[id] = { id, innerHTML: '', textContent: '', hidden: false, className: '', checked: false, disabled: false });
let resp = { ok: true, hora: 1, resumen: { ok: 1, aviso: 1, mal: 0 }, reporte: [{ AREA: '<b>X</b>', PREGUNTA: '<script>alert(1)</script>', RESPUESTA: '"><img src=x onerror=alert(1)>', ESTADO: '⚠️', ACCION: '<i>a</i>' }], salud: [{ PROCESO: '<u>P</u>', ESTADO: '❌', HACE: '1', DETALLE: '<x>' }], pcs: [{ nombre: '<s>PC</s>', activa: true, turno: true, visto: Date.now() }], log: [{ hora: 'h', nivel: 'ERROR', etapa: '<e>', mensaje: '<script>x</script>' }] };
const sb = { window: { APPS_SCRIPT_URL: 'https://x/exec' }, document: { getElementById: el, addEventListener() {}, hidden: false },
  localStorage: { getItem: k => k === 'ss_token' ? 'TOK' : null, removeItem() {} }, sessionStorage: { getItem: () => null, removeItem() {} },
  fetch: url => { sb.__url = url; return Promise.resolve({ json: () => Promise.resolve(resp) }); }, setInterval() {}, encodeURIComponent, Date, Math, String, Object };
vm.createContext(sb); vm.runInContext(js, sb);
setTimeout(() => {
  t(/accion=monitor&token=TOK$/.test(sb.__url), 'pide accion=monitor con el token de la sesion');
  const todo = ['reporte', 'salud', 'pcs', 'log', 'conteo'].map(i => els[i].innerHTML).join('\n');
  t(!/<script|<img|<b>X|<u>|<s>|<e>|<i>/.test(todo), 'todo lo que viene del Sheet sale escapado (sin <script>, <img>, etc.)');
  t(todo.includes('&lt;script&gt;') && todo.includes('&quot;&gt;&lt;img'), 'el texto raro se ve como texto');
  t(els.tablero.hidden === false && els.entrar.hidden === true, 'con sesion se muestra el tablero');
  t(els.pulso.className === 'pulso vivo', 'el pulso queda vivo');
  // sin token -> pantalla de entrar
  sb.localStorage.getItem = () => null;
  els.tablero.hidden = false; els.entrar.hidden = true;
  vm.runInContext(js, sb);
  setTimeout(() => {
    t(els.entrar.hidden === false && els.tablero.hidden === true, 'sin sesion: muestra "Entrar" y esconde el tablero');
    // sesion invalida
    sb.localStorage.getItem = () => 'MALO'; resp = { ok: false, error: 'sesion_invalida' };
    els.tablero.hidden = false; els.entrar.hidden = true;
    vm.runInContext(js, sb);
    setTimeout(() => {
      t(els.entrar.hidden === false, 'sesion invalida: pide entrar de nuevo');
      const html = lee('docs', 'monitor.html');
      t(html.includes('monitor.js') && html.includes('config.js') && html.includes('noindex'), 'monitor.html carga config.js y monitor.js, noindex');
      t(!/innerHTML/.test(html), 'monitor.html sin innerHTML');
      console.log('t132: ' + ok + ' ok' + (mal ? ', ' + mal + ' FALLAN' : ''));
      process.exit(mal ? 1 : 0);
    }, 20);
  }, 20);
}, 20);
