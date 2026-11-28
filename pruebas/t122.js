// t122: extension 1.11.9 (28-nov, ella): "Ver detalle" abre una ventana propia grande y centrada (ya no se despliega texto en el panel) y el panel nunca genera scroll.
const fs = require('fs'), path = require('path');
const dir = path.join(__dirname, '..', 'extension-cookie');
let ok = 0, bad = 0; const t = (c, m) => { c ? ok++ : (bad++, console.log('FALLA', m)); };
const rd = f => fs.readFileSync(path.join(dir, f), 'utf8');
const man = JSON.parse(rd('manifest.json')), pop = rd('popup.html'), pjs = rd('popup.js'), dh = rd('detalle.html'), dj = rd('detalle.js'), com = rd('estado-comun.js');
t(man.version === '1.11.9', 'manifest 1.11.9');
t(man.permissions.includes('tabs'), 'permiso tabs (ventanas y pestañas) sigue');
// el panel ya no despliega la lista adentro
t(!/\.abierto/.test(pop) && !/classList\.toggle\('abierto'\)/.test(pjs) && !/createElement\('ol'\); ol\.className = 'lista'/.test(pjs), 'panel: ya no se despliega la lista de avisos dentro del panel');
t(/ver\.textContent = 'Ver detalle'/.test(pjs) && /ver\.onclick = abrirDetalle/.test(pjs), 'boton "Ver detalle" abre la ventana');
// ventana centrada y grande, sin duplicarse
t(/chrome\.windows\.create\(\{[^}]*type: 'popup'[^}]*left:[^}]*top:/.test(pjs) && /availLeft/.test(pjs) && /Math\.round\(\(sw - w\) \/ 2\)/.test(pjs), 'ventana propia centrada en la pantalla');
t(/Math\.min\(1080, sw - 40\)/.test(pjs) && /Math\.min\(800, sh - 60\)/.test(pjs), 'ventana grande pero nunca mas que la pantalla');
t(/chrome\.windows\.getAll\(\{ populate: true \}\)/.test(pjs) && /focused: true/.test(pjs), 'si ya esta abierta solo se trae al frente (no se duplica)');
// panel: sin scroll y con tope
t(/html,body\{[^}]*overflow:hidden/.test(pop) && !/overflow(-y)?:\s*(auto|scroll)/.test(pop) && !/body\{[^}]*height:\d+px/.test(pop), 'panel: sin barras de desplazamiento');
t(/ajustarAlto/.test(pjs) && /h > 596/.test(pjs) && /ResizeObserver/.test(pjs) && /\.apretado #det\{display:none\}/.test(pop), 'panel: si pasara de 596 px se esconde el cuadro de detalle del proceso (tope de Chrome 600)');
t(/acciones\.slice\(0, 2\)/.test(pjs) && /pulsa Ver detalle/.test(pjs), 'Accion necesaria: maximo 2 renglones y el resto en Ver detalle');
// piezas compartidas entre panel y ventana
t(/const CUADROS = \[/.test(com) && /function accionDe\(/.test(com) && /function hace\(/.test(com), 'estado-comun.js trae CUADROS, accionDe y hace');
t(!/^const CUADROS = \[/m.test(pjs) && !/^function accionDe\(/m.test(pjs) && !/^function hace\(/m.test(pjs), 'popup.js ya no las repite');
t(/<script src="estado-comun\.js"><\/script>\s*<script src="popup\.js">/.test(pop) && /<script src="estado-comun\.js"><\/script>\s*<script src="detalle\.js">/.test(dh), 'las dos paginas cargan estado-comun.js antes de su propio script');
// ventana de detalle
t(/alertasSheet/.test(dj) && /45 \* 60000/.test(dj) && /chrome\.storage\.onChanged\.addListener/.test(dj), 'detalle: lee los avisos del Sheet (vigentes 45 min) y se actualiza sola');
t(/grid-template-columns:minmax\(0,1\.5fr\) minmax\(0,1fr\)/.test(dh) && !/-webkit-line-clamp/.test(dh) && !/text-overflow:ellipsis/.test(dh), 'detalle: texto completo, sin recortar con puntos suspensivos');
t(/Copiar todo/.test(dh) && /Abrir el Sheet/.test(dh) && /Cerrar/.test(dh), 'detalle: Copiar todo, Abrir el Sheet y Cerrar');
t(!/innerHTML/.test(dj), 'detalle: texto con textContent (sin HTML inyectado)');
// el .bat de la Dell copia la carpeta entera: los archivos nuevos viajan solos
const dell = fs.readFileSync(path.join(__dirname, '..', '5-DELL.bat'), 'utf8');
t(/robocopy "!ORIGEN!" "!CARPETA!" \/E/.test(dell), '5-DELL.bat copia la carpeta completa (detalle.html, detalle.js y estado-comun.js llegan solos)');
console.log(bad ? 'FALLAN ' + bad : 't122 ok ' + ok); process.exit(bad ? 1 : 0);
