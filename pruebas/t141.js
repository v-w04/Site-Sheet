// t141: la subida se confirma por "Actividad de carga" cuando el cuadro no muestra mensaje de exito (2-dic, 1.12.1). Nada real.
const fs = require('fs'), path = require('path');
let ok = 0, mal = 0; const t = (c, m) => { if (c) { ok++; } else { mal++; console.log('FALLA', m); } };
const bg = fs.readFileSync(path.join(__dirname, '..', 'extension-cookie', 'background.js'), 'utf8');
t(/async function enSellerVerificar\(nombre\)/.test(bg), 'existe enSellerVerificar');
t(/activity-feed\?feedsFor=uploads/.test(bg), 'abre Actividad de carga');
t(/r\.estado === 'incierto' && \(r\.pasos \|\| \[\]\)\.some\(x => \/\^clic \/\.test\(x\)\)/.test(bg), 'solo verifica si se dio clic en Enviar y quedo incierto');
t(/args: \[p\.nombre\]/.test(bg), 'busca por el nombre del archivo');
t(/r\.estado = 'subido'/.test(bg), 'si el archivo aparece, queda subido (y siguen los killers)');
// la verificacion corre antes de cerrar la pestana
const iV = bg.indexOf('enSellerVerificar, args'), iF = bg.indexOf('finally {', iV);
t(iV > 0 && iF > iV, 'verificacion dentro del try, antes de cerrar la pestana');
// funcion probada con DOM simulado
const m = bg.match(/async function enSellerVerificar\(nombre\) \{[\s\S]*?\n\}\n/);
t(!!m, 'extraible');
(async () => {
  const mk = txt => { global.document = { body: { innerText: txt }, querySelectorAll: () => [] }; };
  const f = new Function('document', m[0] + '; return enSellerVerificar;')(null);
  const run = async txt => { global.document = { body: { innerText: txt }, querySelectorAll: () => [] }; const g = new Function('document', m[0] + '; return enSellerVerificar;')(global.document); return g('Walmart_Precios_20261202_1228.xlsx'); };
  const r = await run('Subidas\nDec 2nd 26, 12:28 pm\nWalmart_Precios_20261202_1228.xlsx\n18ED...\nProcesado\nPrecio y promocion');
  t(r.visto === true && /Procesado/.test(r.fila), 've el archivo y trae la fila');
  console.log(mal ? 'FALLARON ' + mal : 'OK ' + ok + ' pruebas t141');
  process.exit(mal ? 1 : 0);
})();
