// t122: extension 1.11.16 (28-nov, ella): "Ver detalle" se abre SOBRE el panel, dentro de la misma extension (nada de ventana nueva), solo con avisos y que hacer, sin scroll.
const fs = require('fs'), path = require('path');
const dir = path.join(__dirname, '..', 'extension-cookie');
let ok = 0, bad = 0; const t = (c, m) => { c ? ok++ : (bad++, console.log('FALLA', m)); };
const rd = f => fs.readFileSync(path.join(dir, f), 'utf8');
const man = JSON.parse(rd('manifest.json')), pop = rd('popup.html'), pjs = rd('popup.js'), com = rd('estado-comun.js');
t(man.version === '1.11.16', 'manifest 1.11.16');
t(man.permissions.includes('tabs'), 'permiso tabs (abrir el Sheet) sigue');
// ya no hay ventana nueva
t(!fs.existsSync(path.join(dir, 'detalle.html')) && !fs.existsSync(path.join(dir, 'detalle.js')), 'ya no existen detalle.html ni detalle.js');
t(!/chrome\.windows\.create/.test(pjs) && !/abrirDetalle/.test(pjs) && !/detalle\.html/.test(pjs + pop), 'popup: no abre ninguna ventana nueva');
t(/ver\.textContent = 'Ver detalle'/.test(pjs) && /ver\.onclick = dvAbrir/.test(pjs), 'boton "Ver detalle" abre el detalle dentro del panel');
// el detalle vive en el propio popup, encima del panel, y solo trae avisos y que hacer
t(/<div id="dv" /.test(pop) && /#dv\{[^}]*position:absolute[^}]*top:46px[^}]*bottom:26px/.test(pop) && /\.shell\{position:relative\}/.test(pop), 'detalle: capa dentro del popup, debajo del encabezado y arriba del pie');
t(/Avisos del Sheet/.test(pop) && /Qué hacer/.test(pop) && /Copiar todo/.test(pop) && /Abrir el Sheet/.test(pop) && />Volver</.test(pop), 'detalle: Avisos del Sheet, Qué hacer, Copiar todo, Abrir el Sheet y Volver');
const dv = pop.slice(pop.indexOf('<div id="dv"'), pop.indexOf('<footer'));
t(!/Procesos|mosaico/.test(dv), 'detalle: solo lo que hay que revisar (sin la lista de procesos)');
// sin scroll
t(/html,body\{[^}]*overflow:hidden/.test(pop) && !/overflow(-y)?:\s*(auto|scroll)/.test(pop) && !/body\{[^}]*height:\d+px/.test(pop), 'panel: sin barras de desplazamiento');
t(/\.dvl\{[^}]*overflow:hidden/.test(pop) && /scrollHeight > cont\.clientHeight/.test(pjs) && /mas: usa Copiar todo/.test(pjs), 'detalle: lo que no cabe se resume en "+N mas" (nunca scroll)');
t(/ajustarAlto/.test(pjs) && /h > 596/.test(pjs) && /ResizeObserver/.test(pjs) && /\.apretado #det\{display:none\}/.test(pop), 'panel: si pasara de 596 px se esconde el cuadro de detalle del proceso (tope de Chrome 600)');
t(/acciones\.slice\(0, 2\)/.test(pjs) && /pulsa Ver detalle/.test(pjs), 'Accion necesaria: maximo 2 renglones y el resto en Ver detalle');
// cerrar: boton Volver, Esc y al cambiar de pestaña
t(/x\.onclick = dvCerrar/.test(pjs) && /ev\.key === 'Escape'/.test(pjs) && /if \(typeof dvCerrar === 'function'\) dvCerrar\(\)/.test(pjs), 'se cierra con Volver, Esc y al cambiar de pestaña');
// se actualiza sola y sin HTML inyectado
t(/alertasSheet/.test(pjs) && /45 \* 60000/.test(pjs) && /dvDatos = \{ lista:/.test(pjs) && /f !== dvFirma/.test(pjs), 'detalle: usa los avisos vigentes (45 min) y solo se redibuja si cambian');
const dvJs = pjs.slice(pjs.indexOf('let dvAbierto'), pjs.indexOf('function tarjeta('));
t(!/innerHTML/.test(dvJs), 'detalle: texto con textContent (sin HTML inyectado)');
// piezas compartidas
t(/const CUADROS = \[/.test(com) && /function accionDe\(/.test(com) && /function hace\(/.test(com), 'estado-comun.js trae CUADROS, accionDe y hace');
t(!/^const CUADROS = \[/m.test(pjs) && !/^function accionDe\(/m.test(pjs) && !/^function hace\(/m.test(pjs), 'popup.js ya no las repite');
t(/<script src="estado-comun\.js"><\/script>\s*<script src="popup\.js">/.test(pop), 'popup carga estado-comun.js antes de popup.js');
// el .bat de la Dell copia la carpeta entera
const dell = fs.readFileSync(path.join(__dirname, '..', '5-DELL.bat'), 'utf8');
t(/robocopy "!ORIGEN!" "!CARPETA!" \/E/.test(dell), '5-DELL.bat copia la carpeta completa (estado-comun.js llega solo)');
console.log(bad ? 'FALLAN ' + bad : 't122 ok ' + ok); process.exit(bad ? 1 : 0);
