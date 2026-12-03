// t144: texto de WhatsApp de la copia para autorizacion (WfsAutoriza.gs)
const fs = require('fs'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'apps-script', 'WfsAutoriza.gs'), 'utf8');
const m = /function wfsAuTextoWhatsapp_[\s\S]*?\n}\n/.exec(src);
let ok = 0, fail = 0;
function t(n, c) { if (c) { ok++; console.log('OK ' + n); } else { fail++; console.log('FALLA ' + n); } }
t('existe la funcion', !!m);
const f = new Function(m[0] + '; return wfsAuTextoWhatsapp_;')();
const x = f('ENVIO 22 05/12/26', 119, 1205, 'https://docs.google.com/spreadsheets/d/abc/edit');
t('menciona el envio', x.indexOf('ENVIO 22 05/12/26') >= 0);
t('SKU y piezas', x.indexOf('119 SKU') >= 0 && x.indexOf('1205 piezas') >= 0);
t('explica AUTORIZADO y 0 = no', x.indexOf('AUTORIZADO') >= 0 && x.indexOf('0 = no') >= 0);
t('lleva el link', x.indexOf('https://docs.google.com/spreadsheets/d/abc/edit') >= 0);
t('una sola linea', x.indexOf('\n') < 0);
t('la copia lo agrega a sus lineas', /L\.push\('📱 WhatsApp/.test(src));
console.log(ok + ' OK, ' + fail + ' FALLAS'); process.exit(fail ? 1 : 0);
