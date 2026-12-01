// t139 (1-dic): 5-DELL.bat debe copiar aunque el archivo se vea igual (mismo tamano y fecha fija del zip): el manifest 1.11.17 -> 1.11.18 se quedaba viejo en la DELL.
const fs = require('fs'), path = require('path');
const raiz = path.join(__dirname, '..');
let ok = 0, mal = 0; const t = (c, m) => { if (c) ok++; else { mal++; console.log('FALLA ' + m); } };
const bat = fs.readFileSync(path.join(raiz, '5-DELL.bat'), 'utf8');
t(/robocopy "!ORIGEN!" "!CARPETA!" \/E \/IS \/IT /.test(bat), 'robocopy con /IS /IT (copia archivos iguales en tamano y fecha)');
t(/copy \/y "!ORIGEN!\\manifest\.json" "!CARPETA!\\manifest\.json"/.test(bat), 'el manifest.json se copia a fuerza');
t(bat.indexOf('/IS /IT') < bat.indexOf('copy /y "!ORIGEN!\\manifest.json"') && bat.indexOf('copy /y "!ORIGEN!\\manifest.json"') < bat.indexOf('Verificar de verdad'), 'primero robocopy, luego el manifest, luego la verificacion');
t(/FALLOCOPIA/.test(bat) && /la carpeta de la version/i.test(bat) === false, 'la verificacion de version sigue');
const zip = fs.readFileSync(path.join(raiz, 'docs', 'ext', 'paquete.zip'));
t(fs.readFileSync(path.join(raiz, 'docs', 'ext', '5-DELL.bat'), 'utf8') === bat, 'docs/ext/5-DELL.bat es el mismo que el de la raiz (lo baja la DELL)');
const man = JSON.parse(fs.readFileSync(path.join(raiz, 'extension-cookie', 'manifest.json'), 'utf8')).version;
t(zip.length > 1000 && man === '1.11.18', 'paquete.zip presente y manifest ' + man);
console.log('t139: ' + ok + ' ok' + (mal ? ', ' + mal + ' FALLAN' : '')); process.exit(mal ? 1 : 0);
