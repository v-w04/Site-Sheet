// t145: Nuevo envio: fecha, choferes y camionetas son opcionales (se llenan despues con Cambiar choferes)
const fs = require('fs'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'apps-script', 'WfsEnvios.gs'), 'utf8');
let ok = 0, fail = 0;
function t(n, c) { if (c) { ok++; console.log('OK ' + n); } else { fail++; console.log('FALLA ' + n); } }
t('el servidor ya no exige chofer', src.indexOf('No elegiste ningún chofer') < 0);
t('el servidor ya no exige camioneta', src.indexOf('No elegiste ninguna camioneta') < 0);
t('el formulario ya no exige chofer/camioneta/fecha', src.indexOf('Marca al menos un chofer') < 0 && src.indexOf('Marca al menos una camioneta') < 0 && src.indexOf('Pon la fecha de la cita') < 0);
t('sin fecha la etiqueta queda vacia', /var etiqueta="";if\(f\)/.test(src));
t('los letreros dicen opcional', (src.match(/\(opcional\)/g) || []).length >= 5);
t('el nombre de la hoja se recorta si no hay etiqueta', /nombre\.trim\(\)/.test(src));
t('la fecha solo se escribe si viene', /if \(opts\.fecha\) sh\.getRange\(2, P\.fecha\)/.test(src));
console.log(ok + ' OK, ' + fail + ' FALLAS'); process.exit(fail ? 1 : 0);
