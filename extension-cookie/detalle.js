// Ventana de detalle: lee lo mismo que el panel (chrome.storage.local) y lo muestra completo, sin recortar.
const $ = id => document.getElementById(id);
const SHEET_ID = '1Yjwyyv7EF5CJ3tJ2DgGzXO7QHxyrC0aCCSj1MHL5AKY';   // el libro Sheet Site (no es una clave)
let ultimoTexto = '';

// "Rastreo: 2 guias..." -> etiqueta "Rastreo" y el resto; si no hay una etiqueta corta antes de los dos puntos, todo es el texto
function partir(a) {
  const m = /^([^:]{2,24}):\s+([\s\S]+)$/.exec(String(a));
  return m && !/\d{3,}/.test(m[1]) ? { tag: m[1], txt: m[2] } : { tag: '', txt: String(a) };
}
function hacer(tag, cls, txt) { const d = document.createElement('div'); d.className = cls; if (tag) { const b = document.createElement('b'); b.textContent = tag; d.append(b); } d.append(document.createTextNode(txt)); return d; }

async function pintar() {
  const claves = CUADROS.map(c => c[2]).concat(['alertasSheet', 'instNombre']);
  const g = await chrome.storage.local.get(claves);
  const ax = g.alertasSheet, vivo = ax && Array.isArray(ax.lista) && ax.lista.length && (Date.now() - ax.hora) < 45 * 60000;
  const lista = vivo ? ax.lista : [];
  const av = $('avisos'); av.textContent = '';
  if (lista.length) lista.forEach(a => { const p = partir(a); av.append(hacer(p.tag, 'aviso', p.txt)); });
  else av.append(hacer('', 'vacio', ax && ax.hora ? 'Sin avisos vigentes. El último aviso del Sheet fue ' + hace(ax.hora) + '.' : 'El Sheet todavía no ha mandado avisos a esta computadora.'));
  $('nav').textContent = lista.length ? lista.length + (lista.length === 1 ? ' aviso' : ' avisos') : '';

  const malos = CUADROS.filter(c => g[c[2]] && !g[c[2]].ok && !g[c[2]].enCurso);
  const acciones = malos.map(c => accionDe(c[0], g[c[2]])).filter(Boolean);
  const ac = $('acciones'); ac.textContent = '';
  if (acciones.length) acciones.forEach(a => ac.append(hacer('', 'accion', a)));
  else ac.append(hacer('', 'vacio', 'Nada que hacer por tu parte en la extensión. Lo que falla de forma pasajera se reintenta solo.'));
  $('nac').textContent = acciones.length ? String(acciones.length) : '';

  const pr = $('procs'); pr.textContent = '';
  CUADROS.forEach(c => {
    const est = g[c[2]], d = document.createElement('div');
    d.className = 'proc' + (est ? (est.enCurso ? ' curso' : est.ok ? ' ok' : ' mal') : '');
    const n = document.createElement('span'); n.className = 'n'; n.textContent = c[4];
    if (est) { const s = document.createElement('small'); s.textContent = 'hace ' + hace(est.hora).replace(/^ahora$/, 'un momento'); n.append(s); }
    const t = document.createElement('span'); t.className = 't'; t.textContent = est ? est.texto : c[3];
    const i = document.createElement('i'); d.append(i, n, t); pr.append(d);
  });

  const nombre = g.instNombre || 'esta computadora';
  const incid = malos.length + lista.length;
  $('titulo').textContent = incid ? 'Requiere atención' : 'Operación al día';
  $('sub').textContent = nombre + ' · v' + chrome.runtime.getManifest().version + ' · ' + (lista.length ? lista.length + (lista.length === 1 ? ' aviso del Sheet' : ' avisos del Sheet') : 'sin avisos del Sheet') + ' · ' + (malos.length ? malos.length + ' proceso(s) con problema' : 'procesos sin problema');
  ultimoTexto = ['AVISOS DEL SHEET'].concat(lista.length ? lista : ['(ninguno)'], ['', 'QUE HACER'], acciones.length ? acciones : ['(nada)']).join('\n');
}

$('cp').onclick = () => navigator.clipboard.writeText(ultimoTexto).then(() => { $('cp').textContent = 'Copiado'; setTimeout(() => { $('cp').textContent = 'Copiar todo'; }, 1500); }).catch(() => { $('cp').textContent = 'No pude copiar'; });
$('sh').onclick = () => chrome.tabs.create({ url: 'https://docs.google.com/spreadsheets/d/' + SHEET_ID + '/edit' });
$('cx').onclick = () => window.close();
chrome.storage.onChanged.addListener(pintar);
pintar();
setInterval(pintar, 30000);   // las horas "hace X" se mantienen al dia
