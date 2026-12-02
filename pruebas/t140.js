// t140 (2-dic): la subida a Seller Center debia elegir "Actualizar con archivo" en la FILA que sale debajo del boton, no en el texto del propio boton.
// Comprobado en vivo en Seller Center (FORCEV): click() en esa fila abre la ventana y sale la lista con PRICING.
const fs = require('fs'), path = require('path');
const raiz = path.join(__dirname, '..');
let ok = 0, mal = 0; const t = (c, m) => { if (c) ok++; else { mal++; console.log('FALLA ' + m); } };
const bg = fs.readFileSync(path.join(raiz, 'extension-cookie', 'background.js'), 'utf8');
const man = JSON.parse(fs.readFileSync(path.join(raiz, 'extension-cookie', 'manifest.json'), 'utf8')).version;
t(/const opcionDebajo = \(\) => \{ const br = btn\.getBoundingClientRect\(\);/.test(bg), 'la opcion se busca respecto a la posicion del boton');
t(/r\.top >= br\.bottom - 2/.test(bg) && /r\.width > 0 && r\.height > 0/.test(bg), 'solo cuenta una opcion visible y DEBAJO del boton');
t(/'tr,\[role=row\],\[role=menuitem\],li,td,div,a,button,span'/.test(bg), 'incluye la fila (tr / role=row) del menu');
t(/try \{ btn\.click\(\); \} catch \(e\) \{\}\s*let item = await espera\(opcionDebajo, 6000\);/.test(bg), 'el boton se abre con click() (lo toma el menu de Walmart)');
t(/if \(!item\) \{ clic\(btn\); item = await espera\(opcionDebajo, 6000\); \}/.test(bg), 'segundo intento con la secuencia de eventos');
t(/try \{ item\.click\(\); \} catch \(e\) \{ clic\(item\); \}/.test(bg), 'la opcion se elige con click()');
t(!/\.filter\(e => e\.children\.length === 0 \|\| e\.children\.length === 1\)\.find\(e => \/\^Actualizar con archivo\$\/i/.test(bg), 'ya no se toma el primer elemento con ese texto (era el boton)');
t(/o\.value === plantilla/.test(bg) && /const SB_PLANTILLA = 'PRICING'/.test(bg), 'la lista y PRICING siguen igual');
t(/\d+\.\d+\.\d+/.test(man) && man.length !== '1.11.18'.length, 'version nueva (' + man + ') de distinto largo: Windows no la confunde con la anterior');
console.log('t140: ' + ok + ' ok' + (mal ? ', ' + mal + ' FALLAN' : '')); process.exit(mal ? 1 : 0);
