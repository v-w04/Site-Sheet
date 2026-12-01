// t134 (1-dic): menu "Subir a Walmart (a mano)": arma el mismo archivo que la extension, lo deja en Drive y da enlace y hora limite.
const fs = require('fs'), path = require('path'), vm = require('vm');
const raiz = path.join(__dirname, '..');
let ok = 0, mal = 0;
const t = (c, m) => { if (c) ok++; else { mal++; console.log('FALLA ' + m); } };
const sp = fs.readFileSync(path.join(raiz, 'apps-script', 'SubidaPrecios.gs'), 'utf8');
const setup = fs.readFileSync(path.join(raiz, 'apps-script', 'Setup.gs'), 'utf8');
const bot = fs.readFileSync(path.join(raiz, 'apps-script', 'Bot.gs'), 'utf8');
t(/addSubMenu\(ui\.createMenu\('⬆️ Subir a Walmart \(a mano\)'\)\s*\.addItem\('1 · 📄 Archivo de precios \(descargar\)', 'spMenuArchivoPrecios'\)\s*\.addItem\('2 · 📄 Archivo de killers \(descargar\)', 'spMenuArchivoKillers'\)\s*\.addItem\('3 · ▶️ Probar el envío programado \(precios, espera y killers\)', 'spMenuProbarProgramado'\)\)/.test(setup), 'el menu Precios trae el submenu con los dos archivos y la prueba del envio programado');
t(/"fn": "spMenuArchivoPrecios", "modo": "sheet"/.test(bot) && /"fn": "spMenuArchivoKillers", "modo": "sheet"/.test(bot), 'Bot: las dos opciones (abren ventana, modo sheet)');
t(/function spMenuArchivoPrecios\(\) \{ spMenuArchivo_\('precios'\); \}/.test(sp) && /function spMenuArchivoKillers\(\) \{ spMenuArchivo_\('killers'\); \}/.test(sp), 'las dos funciones del menu existen');
const m = sp.match(/function spMenuArmar_\(tipo\) \{[\s\S]*?\n\}\n/);
t(!!m, 'spMenuArmar_ presente');
function mundo(r, props, ahora) {
  const logs = [], arch = { n: 0 };
  const ctx = { spArmar_: () => r, wmConstruirXlsx_: f => { arch.n = f.length; return { getName: () => 'Walmart_Precios_X.xlsx', getDownloadUrl: () => 'https://drive/x' }; },
    spFmtUtc_: () => '2026-12-01 13:00', Utilities: { formatDate: (d) => '07:07' }, TZ: 'America/Mexico_City', WM_MIN_ADELANTO: 7, SP_ETAPA: 'SUBIDA',
    props_: () => ({ getProperty: k => props[k] == null ? null : String(props[k]) }), logOk_: (e, mm) => logs.push(mm), logErr_: (e, mm) => logs.push('ERR ' + mm), flushLog_() {},
    Date: class extends Date { static now() { return ahora; } }, Number, Math, String };
  vm.createContext(ctx); vm.runInContext(m[0] + ';this.f=spMenuArmar_;', ctx);
  return { ctx, logs, arch };
}
const fila = ['', '', '', 'A', '', 1, 'Reemplazar todo', 'Rebaja', 1, new Date(), new Date()];
const h = Date.UTC(2026, 11, 1, 13, 0);
let w = mundo({ filas: [fila, fila], saltadas: [] }, {}, h), r = w.ctx.f('precios');
t(r.ok && r.n === 2 && r.url === 'https://drive/x' && r.limite === '07:07' && r.aviso === '' && /Archivo de precios/.test(r.titulo), 'arma el archivo y da enlace, hora limite y titulo');
t(w.arch.n === 2 && /2 SKUs/.test(w.logs[0]) && /a mano/.test(w.logs[0]), 'queda en el Log');
w = mundo({ filas: [fila], saltadas: ['X (sin precio)'] }, { PRECIOS_OK_MS: h - 3 * 3600000 }, h); r = w.ctx.f('precios');
t(/hace 3 h/.test(r.aviso) && /1 SKU saltados/.test(r.aviso), 'avisa si los precios del site son viejos y cuantos se saltaron');
w = mundo({ filas: [fila], saltadas: [] }, { PRECIOS_OK_MS: h - 3 * 3600000 }, h); r = w.ctx.f('killers');
t(r.aviso === '' && /killers/.test(r.titulo), 'el aviso de precios viejos no sale en killers');
w = mundo({ filas: [], saltadas: ['A', 'B'] }, {}, h); r = w.ctx.f('killers');
t(r.ok === false && /No hay filas/.test(r.texto) && /Saltadas \(2\)/.test(r.texto) && /ERR/.test(w.logs[0]) && w.arch.n === 0, 'sin filas: no arma archivo, avisa y deja error en el Log');
console.log('t134: ' + ok + ' ok' + (mal ? ', ' + mal + ' FALLAN' : ''));
process.exit(mal ? 1 : 0);
