// t146 (3-dic): si Odoo trae largo/ancho/alto pero NO el peso (o al reves), la guia automatica completa SOLO lo que falta con la caja guardada del SKU y no se queda en "sin medidas". Nada real.
const fs = require('fs'), path = require('path');
let ok = 0, mal = 0; const t = (c, m) => { if (c) ok++; else { mal++; console.log('FALLA ' + m); } };
const dir = path.join(__dirname, '..', 'extension-cookie');
const ga = fs.readFileSync(path.join(dir, 'autoguias.js'), 'utf8'), bg = fs.readFileSync(path.join(dir, 'background.js'), 'utf8');
const iParc = ga.indexOf('Falta SOLO una parte'), iSin = ga.indexOf("salta('sin medidas', po)");
t(iParc > 0 && iSin > iParc, 'el relleno parcial va ANTES de retener por "sin medidas"');
const iFin = ga.indexOf('      if (dims.length < 4 || dims.some', iParc), bloque = ga.slice(ga.indexOf('\n', iParc) + 1, iFin);
t(/dims\.some\(d => !\(parseInt\(d\.value, 10\) > 0\)\) && dims\.some\(d => parseInt\(d\.value, 10\) > 0\)/.test(bloque), 'solo cuando falta una parte y ya hay otra (no pisa el caso de 4 vacias)');
t(/!\(parseInt\(d\.value, 10\) > 0\) && v > 0/.test(bloque), 'solo llena las casillas vacias: lo que trae la pagina o se tecleo manda');
t(/parcial: true/.test(bloque), 'lo reporta como rellenada parcial');
// simulacion con casillas falsas: 11x8x8 y peso vacio
function corre(vals, caja) {
  const dims = ['L', 'W', 'H', 'KG'].map((k, i) => ({ value: vals[i], getAttribute: () => k, dispatchEvent() {} }));
  global.Event = function () {}; const R = { rellenadas: [] }; const p = { sku: 'X' }, po = '1', opts = { cajas: { X: caja } };
  new Function('dims', 'p', 'po', 'opts', 'R', bloque)(dims, p, po, opts, R);
  return { v: dims.map(d => d.value), R };
}
let r = corre(['11', '8', '8', ''], { L: 20, W: 20, H: 20, KG: 1 });
t(r.v.join() === '11,8,8,1' && r.R.rellenadas.length === 1, 'Odoo con medidas y sin peso: queda 11,8,8 y peso 1: ' + r.v);
r = corre(['', '', '', ''], { L: 20, W: 20, H: 20, KG: 1 });
t(r.v.join() === ',,,' , 'las 4 vacias no las toca este bloque (sigue la regla de caja recordada)');
r = corre(['11', '8', '8', '3'], { L: 20, W: 20, H: 20, KG: 1 });
t(r.v.join() === '11,8,8,3' && r.R.rellenadas.length === 0, 'completas: no se toca nada');
r = corre(['11', '8', '8', ''], undefined);
t(r.v.join() === '11,8,8,' && r.R.rellenadas.length === 0, 'sin caja guardada: sigue retenida (sin medidas)');
t(/'SIL-COMPUTOALLAS30PZ-NEG-6724-CVA': \{ L: 11, W: 8, H: 8, KG: 1 \}/.test(bg), 'toallas SIL-COMPUTOALLAS30PZ con caja y peso 1 kg');
console.log('t146: ' + ok + ' ok' + (mal ? ', ' + mal + ' FALLAN' : '')); process.exit(mal ? 1 : 0);
