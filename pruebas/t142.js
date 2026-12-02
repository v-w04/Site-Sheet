// t142: el vigilante del envio programado no avisa "nadie lo tomo" si ya hubo una subida (prueba/otra) despues de la hora (2-dic). Nada real.
const fs = require('fs'), path = require('path');
let ok = 0, mal = 0; const t = (c, m) => { if (c) ok++; else { mal++; console.log('FALLA', m); } };
const gs = fs.readFileSync(path.join(__dirname, '..', 'apps-script', 'SubidaProgramada.gs'), 'utf8');
t(/e\.slot !== vig\.slot && Number\(e\.hora\) >= vig\.inicio\.getTime\(\)\) \{ try \{ extAlertaFijaQuitar_\(clave\)/.test(gs), 'cubre el slot con una subida posterior y quita la alerta');
const iCubre = gs.indexOf('Number(e.hora) >= vig.inicio.getTime()'), iAviso = gs.indexOf("NO salio: ninguna computadora lo tomo");
t(iCubre > 0 && iAviso > iCubre, 'la comprobacion va antes del aviso');
// simulacion
function vigilar(e, inicioMs, slot) { let alerta = null, quitada = false;
  const vig = { slot, inicio: new Date(inicioMs) };
  if (e && e.slot !== vig.slot && Number(e.hora) >= vig.inicio.getTime()) { quitada = true; return { alerta, quitada }; }
  if (!e || e.slot !== vig.slot) alerta = 'nadie lo tomo'; return { alerta, quitada }; }
const ini = Date.UTC(2026, 11, 2, 13, 0);
t(vigilar(null, ini, '2026-12-02 07').alerta === 'nadie lo tomo', 'sin nada: avisa');
t(vigilar({ slot: 'prueba-1', hora: ini + 5 * 3600e3 }, ini, '2026-12-02 07').quitada, 'prueba posterior: no avisa y quita');
t(vigilar({ slot: '2026-12-01 17', hora: ini - 3600e3 }, ini, '2026-12-02 07').alerta === 'nadie lo tomo', 'subida vieja de ayer: sigue avisando');
console.log(mal ? 'FALLARON ' + mal : 'OK ' + ok + ' pruebas t142'); process.exit(mal ? 1 : 0);
