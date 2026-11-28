// Popup compacto (20-nov, ella: "esta larguisima, ya tiene scroll"): un cuadro chico por tarea en 2 columnas (punto, nombre, hora),
// el detalle del cuadro que toques abajo, "Qué hacer" solo cuando algo pide una accion tuya, y botones en una fila.
const $ = id => document.getElementById(id);
const SHEET_ID = '1Yjwyyv7EF5CJ3tJ2DgGzXO7QHxyrC0aCCSj1MHL5AKY';   // el libro Sheet Site (no es una clave)
let selec = null;
let ultimaAccion = null;

// 24-nov (ella: comparar DELL y FORCEV): version de la extension y nombre de esta computadora junto al titulo
chrome.storage.local.get(['instNombre', 'instId']).then(g => {
  const n = g.instNombre || (g.instId ? 'PC-' + String(g.instId).slice(0, 4).toUpperCase() : '');
  const v = $('ver'); if (v) v.textContent = 'v' + chrome.runtime.getManifest().version; const eq = $('equipo'); if (eq) eq.textContent = n || 'ESTE EQUIPO';
}).catch(() => { const v = $('ver'); if (v) v.textContent = 'v' + chrome.runtime.getManifest().version; });

const ESTADOS = {};

// 28-nov (ella): "Ver detalle" abre el detalle SOBRE el panel, dentro de la misma extension (no una ventana nueva) y solo con lo que hay que revisar
// (avisos del Sheet + que hacer). El panel nunca crece: no hay scroll; lo que no cabe se resume en "+N mas" y completo sale con "Copiar todo".
// Tope de Chrome: 600 px de alto. Si por lo que sea el panel pasara de 596, se esconde el cuadro de detalle del proceso (el detalle completo sigue en "Ver detalle")
// y asi nunca sale la barra de desplazamiento. Vuelve solo cuando vuelve a caber.
let detAlto = 0;
function ajustarAlto() {
  const b = document.body, apretado = b.classList.contains('apretado'), h = Math.ceil(b.getBoundingClientRect().height);
  if (!apretado && h > 596) { const d = $('det'); detAlto = (d ? d.offsetHeight : 0) + 8; b.classList.add('apretado'); }
  else if (apretado && h + detAlto <= 596) b.classList.remove('apretado');
}
if (typeof ResizeObserver !== 'undefined') new ResizeObserver(ajustarAlto).observe(document.body);

// Detalle de avisos dentro del panel (#dv): se dibuja con lo ultimo que leyo pintar() y se reajusta solo para que NUNCA salga scroll.
let dvAbierto = false, dvDatos = { lista: [], acciones: [], firma: '' }, dvFirma = '';
function dvNodo(cls, tag, txt) { const d = document.createElement('div'); d.className = cls; if (tag) { const b = document.createElement('b'); b.textContent = tag; d.append(b); } d.append(document.createTextNode(txt)); return d; }
// "Rastreo: 2 guias..." -> etiqueta "Rastreo" y el resto (si antes de los dos puntos no hay una etiqueta corta, todo es texto)
function dvPartir(a) { const m = /^([^:]{2,24}):\s+([\s\S]+)$/.exec(String(a)); return m && !/\d{3,}/.test(m[1]) ? { tag: m[1], txt: m[2] } : { tag: '', txt: String(a) }; }
// Llena una lista y, si no cabe, quita renglones del final y deja "+N mas" (la lista nunca hace scroll)
function dvLlenar(cont, nodos) {
  cont.textContent = '';
  nodos.forEach(n => cont.append(n));
  let ocultos = 0, mas = null;
  while (cont.scrollHeight > cont.clientHeight + 1 && cont.children.length > 1) {
    if (!mas) { mas = dvNodo('dvm', '', ''); cont.append(mas); }
    const ult = mas.previousElementSibling; if (!ult) break;
    ult.remove(); ocultos++; mas.textContent = '+' + ocultos + ' mas: usa Copiar todo';
  }
  return ocultos;
}
function dvPintar() {
  if (!dvAbierto) return;
  const { lista, acciones } = dvDatos;
  const a = $('dva'), q = $('dvq');
  const na = lista.length ? lista.map(x => { const p = dvPartir(x); return dvNodo('dva', p.tag, p.txt); }) : [dvNodo('dvn', '', 'Sin avisos vigentes del Sheet.')];
  const nq = acciones.length ? acciones.map(x => dvNodo('dvq', '', x)) : [dvNodo('dvn', '', 'Nada que hacer por tu parte en la extensión. Lo que falla de forma pasajera se reintenta solo.')];
  dvLlenar(a, na); dvLlenar(q, nq);
  $('dvna').textContent = lista.length ? lista.length + (lista.length === 1 ? ' aviso' : ' avisos') : '';
  $('dvnq').textContent = acciones.length ? String(acciones.length) : '';
  const t = lista.length + acciones.length;
  $('dvt').textContent = t ? 'Requiere atención' : 'Todo al día';
  $('dvs').textContent = (lista.length ? lista.length + (lista.length === 1 ? ' aviso del Sheet' : ' avisos del Sheet') : 'sin avisos del Sheet') + ' · ' + (acciones.length ? acciones.length + ' cosa(s) por hacer' : 'nada por hacer en la extensión');
}
function dvAbrir() {
  dvAbierto = true; dvFirma = JSON.stringify(dvDatos);
  $('dv').classList.add('abierto'); dvPintar();
  try { $('dvx').focus(); } catch (e) {}
}
function dvCerrar() { dvAbierto = false; $('dv').classList.remove('abierto'); }
(function dvCablear() {
  const cp = $('dvcp'), sh = $('dvsh'), x = $('dvx'); if (!cp || !x) return;
  x.onclick = dvCerrar;
  sh.onclick = () => chrome.tabs.create({ url: 'https://docs.google.com/spreadsheets/d/' + SHEET_ID + '/edit' });
  cp.onclick = () => {
    const txt = ['AVISOS DEL SHEET'].concat(dvDatos.lista.length ? dvDatos.lista : ['(ninguno)'], ['', 'QUE HACER'], dvDatos.acciones.length ? dvDatos.acciones : ['(nada)']).join('\n');
    navigator.clipboard.writeText(txt).then(() => { cp.textContent = 'Copiado'; setTimeout(() => { cp.textContent = 'Copiar todo'; }, 1500); }).catch(() => { cp.textContent = 'No pude copiar'; });
  };
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && dvAbierto) { ev.preventDefault(); dvCerrar(); } });
})();

function tarjeta(id, titulo, est, vacio) {
  const el = $(id); if (!el) return;
  const c = CUADROS.find(x => x[0] === id);
  const corto = c ? c[1] : titulo;
  ESTADOS[id] = { titulo: c ? c[4] : titulo, est, vacio };
  el.textContent = '';
  const p = document.createElement('i'); p.className = 'punto';
  const t = document.createElement('span'); t.className = 'tit'; t.textContent = corto;
  const h = document.createElement('span'); h.className = 'hora'; h.textContent = est ? hace(est.hora) : '';
  const sb = document.createElement('span'); sb.className = 'sub'; sb.textContent = est ? hace(est.hora) + ' · ' + est.texto : vacio;   // la hora va en la segunda linea para que el nombre no se corte
  el.append(p, t, sb);
  el.title = (c ? c[4] : titulo) + ': ' + (est ? est.texto : vacio);
  el.className = 't' + (est ? (est.enCurso ? ' curso' : est.ok ? ' ok' : ' mal') : '') + (selec === id ? ' sel' : '');
  el.onclick = () => { selec = selec === id ? null : id; pintar(); };
  el.onkeydown = ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); el.click(); } };
}

function detalle() {
  const d = $('det'); if (!d) return;
  const id = selec || Object.keys(ESTADOS).find(k => ESTADOS[k].est && !ESTADOS[k].est.ok && !ESTADOS[k].est.enCurso);
  d.textContent = '';
  const ce0 = cmdUltimo && cmdUltimo.estadoCmd, ce = (!selec && cmdUlt && ce0 && (Date.now() - ce0.hora) < 30 * 60000) ? ce0 : null;   // sin proceso elegido, se ve lo que contesto el ultimo comando
  if (ce) { const b0 = document.createElement('b'); b0.textContent = 'Comando · ' + hace(ce.hora) + ': '; d.append(b0, document.createTextNode(ce.texto)); return; }
  if (!id) { d.textContent = 'Toca un proceso para ver su última actividad. Lo que conteste un comando sale aquí.'; return; }
  const x = ESTADOS[id], b = document.createElement('b');
  b.textContent = x.titulo + (x.est ? ' · ' + hace(x.est.hora) : '') + ': ';
  d.append(b, document.createTextNode(x.est ? x.est.texto : x.vacio));
}

async function pintar() {
  const g = await chrome.storage.local.get(['estado', 'estadoOdoo', 'estadoCancel', 'estadoSC', 'estadoWM', 'estadoRQ', 'estadoTurno', 'estadoGA', 'estadoSB', 'gaActivo', 'gaModo', 'alertasSheet', 'estadoCmd', 'cmdMenu']);
  const al = $('al');
  if (al) {
    const x = g.alertasSheet, vivo = x && Array.isArray(x.lista) && x.lista.length && (Date.now() - x.hora) < 45 * 60000;
    const firma = vivo ? x.lista.join('|') : '';
    if (al.dataset.firma !== firma) {   // solo se redibuja si cambio (asi no se cierra mientras lo lees)
      al.dataset.firma = firma; al.textContent = '';
      if (vivo) {
        // 20-nov (ella: "esta larguisimo"): un renglon; "Ver" abre la lista, "Copiar" la copia, "Sheet" abre el Sheet
        const fila = document.createElement('div'); fila.className = 'fila';
        const t = document.createElement('span'); t.className = 'txt';
        t.textContent = (x.lista.length > 1 ? x.lista.length + ' avisos · ' : '') + x.lista[0];
        const ver = document.createElement('button'); ver.className = 'mini'; ver.textContent = 'Ver detalle'; ver.title = 'Muestra los avisos y lo que hay que hacer, aquí mismo';
        ver.onclick = dvAbrir;
        const cp = document.createElement('button'); cp.className = 'mini'; cp.textContent = 'Copiar';
        cp.onclick = () => { navigator.clipboard.writeText(x.lista.join('\n')).then(() => { cp.textContent = 'Copiado'; setTimeout(() => { cp.textContent = 'Copiar'; }, 1500); }).catch(() => { cp.textContent = 'No pude'; }); };
        const sh = document.createElement('button'); sh.className = 'mini'; sh.textContent = 'Sheet';
        sh.onclick = () => chrome.tabs.create({ url: 'https://docs.google.com/spreadsheets/d/' + SHEET_ID + '/edit' });
        fila.append(t, ver, cp, sh);
        al.append(fila);   // 28-nov (ella): el detalle no se despliega aqui (empujaba todo y salia scroll): se abre sobre el panel (#dv)
      }
      al.style.display = vivo ? 'block' : 'none';
    }
  }
  CUADROS.forEach(c => tarjeta(c[0], c[1], g[c[2]], c[3]));
  cmdPintar(g);
  const gu = $('gu'); if (gu) gu.querySelector('.tit').textContent = 'Guías ' + (g.gaActivo ? (g.gaModo === 'real' ? '(auto)' : '(prueba)') : '(apagadas)');
  const malos = CUADROS.filter(c => g[c[2]] && !g[c[2]].ok && !g[c[2]].enCurso);
  const registrados = CUADROS.filter(c => !!g[c[2]]).length;
  const acciones = malos.map(c => accionDe(c[0], g[c[2]])).filter(Boolean);
  const res = $('res');
  // Estado global honesto: "al dia" solo con TODO registrado (Subida es manual y puede no tener registro) y sin incidencias ni alertas del Sheet.
  const alertas = (g.alertasSheet && Array.isArray(g.alertasSheet.lista) && (Date.now() - g.alertasSheet.hora) < 45 * 60000) ? g.alertasSheet.lista.length : 0;
  const requeridos = CUADROS.filter(c => c[0] !== 'sb'), sinReg = requeridos.filter(c => !g[c[2]]).length;
  const incid = malos.length + alertas;
  const horas = CUADROS.map(c => g[c[2]] && g[c[2]].hora).filter(Boolean);
  const ultima = horas.length ? hace(Math.max.apply(null, horas)) : null;
  let nivel, titulo, desc;
  if (malos.length >= 3) { nivel = 'bad'; titulo = 'Operación interrumpida'; desc = malos.length + ' procesos con fallo · revisa los marcados en rojo'; }
  else if (incid > 0) { nivel = 'warn'; titulo = 'Requiere atención'; desc = incid + (incid === 1 ? ' incidencia pendiente' : ' incidencias pendientes') + (ultima ? ' · última actividad ' + ultima : ''); }
  else if (sinReg === requeridos.length) { nivel = 'unk'; titulo = 'Sin datos todavía'; desc = 'Aún no hay registros de actividad en esta computadora'; }
  else if (sinReg > 0) { nivel = 'unk'; titulo = 'Sin incidencias · datos incompletos'; desc = sinReg + ' de ' + requeridos.length + ' procesos aún sin registro'; }
  else { nivel = 'ok'; titulo = 'Operación al día'; desc = 'Sin incidencias' + (ultima ? ' · última actividad ' + ultima : ''); }
  if (res) { res.textContent = titulo; res.className = nivel === 'bad' ? 'mal' : nivel === 'warn' ? 'warn' : 'ok'; }
  const hero = document.querySelector('.hero'); if (hero) hero.className = 'hero' + (nivel === 'bad' ? ' bad' : nivel === 'warn' ? ' warn' : nivel === 'unk' ? ' unk' : '');
  const hc = $('healthicon'), hd = $('healthDesc');
  if (hc) { hc.className = 'healthicon' + (nivel === 'bad' ? ' problem' : nivel === 'warn' ? ' warn' : nivel === 'unk' ? ' unk' : ''); hc.textContent = nivel === 'ok' ? '✓' : nivel === 'unk' ? '?' : '!'; }
  if (hd) hd.textContent = desc;
  dvDatos = { lista: (g.alertasSheet && Array.isArray(g.alertasSheet.lista) && (Date.now() - g.alertasSheet.hora) < 45 * 60000) ? g.alertasSheet.lista.slice() : [], acciones: acciones.slice() };
  { const f = JSON.stringify(dvDatos); if (f !== dvFirma) { dvFirma = f; dvPintar(); } }   // solo se redibuja si cambio
  const acc = $('acc'), ol = $('accl');
  if (acc && ol) {
    ol.textContent = '';
    acciones.slice(0, 2).forEach(a => { const li = document.createElement('li'); li.textContent = a; ol.append(li); });
    if (acciones.length > 2) { const li = document.createElement('li'); li.textContent = '+' + (acciones.length - 2) + ' mas: pulsa Ver detalle'; ol.append(li); }
    acc.style.display = acciones.length ? 'block' : 'none';
  }
  detalle();
  if (ultimaAccion) {
    const ef = $('opFeedback'), s = ESTADOS[ultimaAccion];
    if (ef && s && s.est) ef.textContent = s.titulo + ': ' + s.est.texto;
  }
}

// Los botones solo avisan al servicio y el popup se actualiza mirando lo que este va guardando (no esperan a que termine).
function pedir(tipo, id, titulo, texto, clave) {
  ultimaAccion = id;
  const feedback = $('opFeedback'); if (feedback) { feedback.textContent = titulo + ': ' + texto; feedback.className = ''; }
  selec = id;
  tarjeta(id, titulo, { texto, hora: Date.now(), enCurso: true });
  detalle();
  const falla = txt => chrome.storage.local.set({ [clave]: { ok: false, texto: txt, hora: Date.now() } });
  try {
    chrome.runtime.sendMessage({ tipo }).then(r => {
      if (r === undefined) falla('El servicio de la extension no respondio: recargala en chrome://extensions (Recargar)');
    }).catch(e => falla('No pude hablar con el servicio de la extension: ' + (e && e.message ? e.message : e)));
  } catch (e) { falla('No pude hablar con el servicio de la extension: ' + (e && e.message ? e.message : e)); }
  setTimeout(pintar, 800);
}
$('b').onclick = () => pedir('enviar', 'e', 'Cookie del site', 'Enviando...', 'estado');
$('c').onclick = () => pedir('cancelar', 'ca', 'Cancelar en el site', 'Revisando pendientes...', 'estadoCancel');
$('s').onclick = () => pedir('seller', 'sc', 'Seller Center', 'Leyendo Seller Center (abre una pestaña en segundo plano un momento)...', 'estadoSC');
$('g').onclick = () => pedir('guias', 'gu', 'Guias', 'Probando (abre la pagina de Guias en segundo plano; no compra nada)...', 'estadoGA');
// Comprar de verdad: dos pulsaciones (la segunda dentro de 6 s). Usa EXACTAMENTE los mismos candados que la corrida de cada hora.
let grReloj = null;
$('gr').onclick = () => {
  const b = $('gr');
  if (!grReloj) {
    b.textContent = 'Confirmar compra REAL';
    grReloj = setTimeout(() => { grReloj = null; b.textContent = 'Comprar guías · REAL'; }, 6000);
    return;
  }
  clearTimeout(grReloj); grReloj = null; b.textContent = 'Comprar guías · REAL';
  pedir('guias_real', 'gu', 'Guias', 'COMPRANDO guias de los pedidos que pasan los candados (abre la pagina de Guias en segundo plano)...', 'estadoGA');
};
// 24-nov: subir precios / killers a Walmart. Cada boton pide UNA confirmacion (pulsar otra vez dentro de 6 s); "Todo" tambien una sola.
function botonSeguro(id, normal, tipo, texto) {
  const b = $(id); if (!b) return;
  let reloj = null;
  b.onclick = () => {
    if (!reloj) {
      b.textContent = 'Pulsa otra vez';
      recDice(normal + ': pulsa otra vez en 6 segundos para confirmar', 'aviso');
      reloj = setTimeout(() => { reloj = null; b.textContent = normal; }, 6000);
      return;
    }
    clearTimeout(reloj); reloj = null; b.textContent = normal;
    pedir(tipo, 'sb', 'Subida', texto, 'estadoSB');
  };
}
botonSeguro('sp', 'Subir precios', 'sub_precios', 'Armando el archivo de PRECIOS y subiendolo a Seller Center (abre una pestaña en segundo plano)...');
botonSeguro('sk', 'Subir killers', 'sub_killers', 'Armando el archivo de KILLERS y subiendolo a Seller Center (abre una pestaña en segundo plano)...');
botonSeguro('st', 'Subir ambos', 'sub_todo', 'Subiendo PRECIOS; unos minutos despues salen los KILLERS (deja Chrome prendido)...');
botonSeguro('sx', 'Prueba (2 killers)', 'sub_prueba', 'PRUEBA: subiendo 2 killers con el precio que ya tienen...');
// 26-nov (ella: "dejamelo en copiar mensaje de hoy"): un solo boton. Trae el mensaje de hoy del Sheet y lo copia; no se edita aqui.
const rect = $('rect'), recn = $('opFeedback');   // el resultado del mensaje sale en el pie, como el de las demas acciones
function recDice(txt, clase) { recn.textContent = txt; recn.className = clase || ''; if (typeof cmdUlt !== 'undefined') cmdUlt = false; }
async function recPintar() {
  const g = await chrome.storage.local.get(['recMsg']);
  const m = g.recMsg;
  recDice(m && m.auto ? 'Mensaje de recoleccion listo (' + hace(m.hora) + '). Pulsa Copiar mensaje de hoy.' : 'Pulsa Copiar mensaje de hoy para traerlo del Sheet.');
}
async function copiarTexto(texto) {
  try { await navigator.clipboard.writeText(texto); return true; } catch (e) { /* respaldo */ }
  try { rect.value = texto; rect.select(); const ok = document.execCommand('copy'); rect.blur(); return !!ok; } catch (e) { return false; }
}
async function recCopiar() {
  const b = $('rcp'); b.disabled = true;
  recDice('Trayendo el mensaje de hoy del Sheet...');
  let r = null;
  try { r = await chrome.runtime.sendMessage({ tipo: 'rec_mensaje' }); } catch (e) { r = null; }
  const g = await chrome.storage.local.get(['recMsg']);
  const m = g.recMsg, texto = m && m.auto ? m.auto : '';
  const fresco = !!(r && r.ok);
  if (!texto) { recDice('No pude traer el mensaje' + (r && r.error ? ' (' + r.error + ')' : '') + '. Revisa la conexion en Configuracion.', 'mal'); b.disabled = false; return; }
  const copiado = await copiarTexto(texto);
  if (!copiado) recDice('No pude copiar: el navegador lo bloqueo. Pulsa otra vez.', 'mal');
  else if (fresco) recDice('Copiado · mensaje de hoy del Sheet (' + hace(m.hora) + ')', 'ok');
  else recDice('Copiado el ultimo guardado (' + hace(m.hora) + '): no pude actualizar desde el Sheet.', 'mal');
  b.disabled = false;
}
$('rcp').onclick = recCopiar;

// 27-nov (ella: "en la extension quiero mis comandos"): comandos del menu del Sheet por la puerta del bot (lista blanca en el Sheet, Bot.gs).
// 'ok' corre al pulsar; 'confirmar' pide pulsar otra vez dentro de 6 s; 'sheet' (ventanas o credenciales) no sale en la lista.
let cmdItems = [], cmdReloj = null, cmdUlt = false;   // cmdUlt: el pie muestra lo del ultimo comando
const CMD_CONFIRMAR = ['orgOrdenar'];   // por si aun no se baja la lista del Sheet; el Sheet exige la confirmacion de todos modos
const cmdModo = fn => { const x = cmdItems.find(i => i.fn === fn); return x ? x.modo : (CMD_CONFIRMAR.includes(fn) ? 'confirmar' : 'ok'); };
function cmdLanzar(fn, nombre, confirmado) {
  cmdUlt = true; ultimaAccion = null; selec = null;   // el resultado sale en el cuadro de detalle de Estado general
  chrome.storage.local.set({ estadoCmd: { ok: true, texto: nombre + ': pidiendo al Sheet...', hora: Date.now(), enCurso: true, nombre } });
  const falla = t => chrome.storage.local.set({ estadoCmd: { ok: false, texto: nombre + ': ' + t, hora: Date.now(), nombre } });
  try {
    chrome.runtime.sendMessage({ tipo: 'cmd_ejecutar', fn, etiqueta: nombre, confirmado: !!confirmado }).then(r => { if (r === undefined) falla('el servicio de la extension no respondio: recargala en chrome://extensions'); }).catch(e => falla('no pude hablar con la extension: ' + (e && e.message ? e.message : e)));
  } catch (e) { falla('no pude hablar con la extension'); }
  setTimeout(pintar, 500);
}
// 27-nov (ella: "ponlo a todos"): TODOS los comandos piden confirmar: primer toque = "Pulsa otra vez" (6 s), segundo toque = corre.
function cmdConfirmar(btn, normal) {
  if (cmdReloj && cmdReloj.btn === btn) { clearTimeout(cmdReloj.t); cmdReloj = null; btn.textContent = normal; return true; }
  if (cmdReloj) { clearTimeout(cmdReloj.t); cmdReloj.btn.textContent = cmdReloj.normal; }
  btn.textContent = 'Pulsa otra vez';
  recDice(normal + ': pulsa otra vez en 6 segundos para confirmar', 'aviso');
  cmdReloj = { btn, normal, t: setTimeout(() => { btn.textContent = normal; cmdReloj = null; }, 6000) };
  return false;
}
document.querySelectorAll('.cmdfav button').forEach(b => {
  const normal = b.textContent, fn = b.dataset.fn;
  b.onclick = () => { const m = cmdModo(fn); if (m === 'sheet') return recDice(normal + ': se corre desde el menu del Sheet', 'mal'); if (cmdConfirmar(b, normal)) cmdLanzar(fn, normal, true); };
});
function cmdPintar(g) {
  if (g && g.cmdMenu && Array.isArray(g.cmdMenu.items)) cmdItems = g.cmdMenu.items;
  const gg = g || cmdUltimo; cmdUltimo = gg;
  const e = gg && gg.estadoCmd;
  const ocupado = !!(e && e.enCurso && Date.now() - e.hora < 60000);   // el servicio escribe cada 4 s; si lleva 60 s sin escribir, no cuenta como ocupado
  const pie = $('opFeedback');
  if (cmdUlt && e && ultimaAccion === null && pie) { pie.textContent = hace(e.hora) + ' · ' + e.texto; pie.title = e.texto; pie.className = e.enCurso ? '' : (e.ok ? 'ok' : 'mal'); }
  document.querySelectorAll('.cmdfav button').forEach(b => { b.disabled = ocupado; });
}
let cmdUltimo = null;
chrome.storage.local.get(['cmdMenu']).then(g => { if (!g.cmdMenu || Date.now() - g.cmdMenu.hora > 6 * 3600000) chrome.runtime.sendMessage({ tipo: 'cmd_menu' }).catch(() => null).then(() => setTimeout(pintar, 300)); });
$('hs').onclick = () => chrome.tabs.create({ url: 'https://docs.google.com/spreadsheets/d/' + SHEET_ID + '/edit' });
chrome.storage.local.get(['recMsg']).then(g => { if (!g.recMsg || Date.now() - g.recMsg.hora > 10 * 60000) chrome.runtime.sendMessage({ tipo: 'rec_mensaje' }).catch(() => null).then(recPintar); else recPintar(); });
pintar();
setInterval(pintar, 1500);

// Navegación del popup: Panel y Configuración (la configuración vive aquí mismo, ya no abre otra pestaña).
const TABS_VALIDAS = ['panel', 'config'];
function abrirTab(nombre) {
  if (!TABS_VALIDAS.includes(nombre)) nombre = 'panel';
  if (typeof dvCerrar === 'function') dvCerrar();
  document.querySelectorAll('nav [data-tab]').forEach(btn => {
    const activo = btn.dataset.tab === nombre;
    btn.classList.toggle('active', activo);
    btn.setAttribute('aria-selected', activo ? 'true' : 'false');
  });
  document.querySelectorAll('main.view').forEach(v => v.classList.toggle('active', v.id === nombre));
  try { sessionStorage.setItem('siteSheetTab', nombre); } catch(_) {}
  if (nombre === 'config' && typeof window.configAlAbrir === 'function') window.configAlAbrir();
}
document.querySelectorAll('nav [data-tab]').forEach(btn => btn.addEventListener('click', () => abrirTab(btn.dataset.tab)));
try { abrirTab(sessionStorage.getItem('siteSheetTab') || 'panel'); } catch(_) { abrirTab('panel'); }
