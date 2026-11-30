/* Monitor · Site Sheet. Lee la accion "monitor" del Web App (solo lectura) cada 60 s y pinta el tablero.
   Usa la misma sesion del dashboard (ss_token). Todo texto que viene del Sheet se escapa antes de pintarse. */
(function () {
  'use strict';
  var API = window.APPS_SCRIPT_URL;
  var CADA_MS = 60000;
  var $ = function (id) { return document.getElementById(id); };
  var S = { datos: null, ultimo: 0, cargando: false, fallos: 0 };

  function esc(s) {
    return String(s === null || s === undefined ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function leer(k) { try { return localStorage.getItem(k) || sessionStorage.getItem(k); } catch (e) { return null; } }
  function borrar(k) { try { localStorage.removeItem(k); sessionStorage.removeItem(k); } catch (e) {} }

  // 'ok' | 'aviso' | 'mal' | '' segun el texto de ESTADO / NIVEL
  function clase(txt) {
    var t = String(txt || '').toUpperCase();
    if (t.indexOf('✅') >= 0 || /^(OK|BIEN)\b/.test(t)) return 'ok';
    if (t.indexOf('⚠') >= 0 || /^(WARN|AVISO)/.test(t)) return 'aviso';
    if (t.indexOf('❌') >= 0 || /^(ERROR|MAL)/.test(t)) return 'mal';
    return '';
  }
  function haceTxt(ms) {
    var s = Math.max(0, Math.round(ms / 1000));
    if (s < 60) return s + ' s';
    var m = Math.round(s / 60);
    if (m < 60) return m + ' min';
    var h = Math.floor(m / 60);
    return h < 48 ? h + ' h ' + (m % 60) + ' min' : Math.floor(h / 24) + ' días';
  }

  function aviso(msg) { var a = $('aviso'); if (msg) { a.textContent = msg; a.hidden = false; } else { a.hidden = true; } }

  function pintaConteo(r) {
    r = r || {};
    $('conteo').innerHTML =
      '<div class="n n--ok"><b>' + esc(r.ok || 0) + '</b><span>bien</span></div>' +
      '<div class="n n--aviso"><b>' + esc(r.aviso || 0) + '</b><span>avisos</span></div>' +
      '<div class="n n--mal"><b>' + esc(r.mal || 0) + '</b><span>errores</span></div>';
  }

  function pintaReporte(filas) {
    var solo = $('soloProb').checked, orden = [], por = {};
    (filas || []).forEach(function (f) {
      var c = clase(f.ESTADO);
      if (solo && c !== 'aviso' && c !== 'mal') return;
      var a = f.AREA || 'Otros';
      if (!por[a]) { por[a] = []; orden.push(a); }
      por[a].push(f);
    });
    if (!orden.length) { $('reporte').innerHTML = '<div class="vacio">' + (solo ? 'Sin avisos ni errores.' : 'El Reporte está vacío.') + '</div>'; return; }
    $('reporte').innerHTML = orden.map(function (a) {
      return '<div class="area"><h3>' + esc(a) + '</h3>' + por[a].map(function (f) {
        return '<div class="fila"><span class="punto ' + clase(f.ESTADO) + '" title="' + esc(f.ESTADO) + '"></span>' +
          '<span class="p">' + esc(f.PREGUNTA) + '</span><span class="r">' + esc(f.RESPUESTA) + '</span>' +
          (f.ACCION ? '<span class="acc">' + esc(f.ACCION) + '</span>' : '') + '</div>';
      }).join('') + '</div>';
    }).join('');
  }

  function pintaPcs(pcs) {
    if (!pcs || !pcs.length) { $('pcs').innerHTML = '<div class="vacio">Ninguna computadora ha reportado.</div>'; return; }
    var ahora = Date.now();
    $('pcs').innerHTML = pcs.map(function (p) {
      return '<div class="pc"><span class="punto ' + (p.activa ? 'ok' : 'mal') + '"></span><span class="nom">' + esc(p.nombre) + '</span>' +
        (p.turno ? '<span class="insignia">tiene el turno</span>' : '') +
        '<span class="det">' + (p.activa ? 'responde' : 'sin responder') + (p.visto ? ' · hace ' + esc(haceTxt(ahora - p.visto)) : '') + '</span></div>';
    }).join('');
  }

  function pintaSalud(filas) {
    if (!filas || !filas.length) { $('salud').innerHTML = '<div class="vacio">Sin datos de procesos.</div>'; return; }
    $('salud').innerHTML = filas.map(function (f) {
      return '<div class="proc"><span class="punto ' + clase(f.ESTADO) + '" title="' + esc(f.ESTADO) + '"></span>' +
        '<span class="t">' + esc(f.PROCESO) + '</span>' +
        '<span class="m">hace ' + esc(f.HACE || '—') + '</span>' +
        '<span class="m t" title="' + esc(f.DETALLE) + '">' + esc(f.DETALLE || f['CADA (aprox)'] || '') + '</span></div>';
    }).join('');
  }

  function pintaLog(lineas) {
    var solo = $('logProb').checked;
    var l = (lineas || []).filter(function (x) { var c = clase(x.nivel); return !solo || c === 'aviso' || c === 'mal'; });
    if (!l.length) { $('log').innerHTML = '<div class="vacio">' + (solo ? 'Sin avisos ni errores recientes.' : 'El Log está vacío.') + '</div>'; return; }
    $('log').innerHTML = l.map(function (x) {
      var n = String(x.nivel || '').toUpperCase();
      return '<div class="lin ' + (n.indexOf('ERR') === 0 ? 'ERROR' : n.indexOf('WARN') === 0 ? 'WARN' : '') + '"><span class="h">' + esc(x.hora) + '</span><span class="e">' + esc(x.etapa) + '</span><span class="x">' + esc(x.mensaje) + '</span></div>';
    }).join('');
  }

  function pintaTodo() {
    var d = S.datos; if (!d) return;
    pintaConteo(d.resumen); pintaReporte(d.reporte); pintaPcs(d.pcs); pintaSalud(d.salud); pintaLog(d.log);
    $('tablero').hidden = false;
  }

  function sinSesion() { $('tablero').hidden = true; $('entrar').hidden = false; $('pulso').className = 'pulso caido'; }

  function cargar() {
    if (S.cargando) return;
    var token = leer('ss_token');
    if (!token) { sinSesion(); return; }
    S.cargando = true;
    $('btnAct').disabled = true;
    fetch(API + '?accion=monitor&token=' + encodeURIComponent(token))
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (j && j.error === 'sesion_invalida') { borrar('ss_token'); sinSesion(); return; }
        if (!j || !j.ok) throw new Error((j && j.error) || 'respuesta vacía');
        S.datos = j; S.ultimo = Date.now(); S.fallos = 0;
        $('entrar').hidden = true; aviso('');
        $('pulso').className = 'pulso vivo';
        pintaTodo(); tic();
      })
      .catch(function (e) {
        S.fallos++;
        $('pulso').className = 'pulso caido';
        aviso('No pude actualizar (' + (e && e.message ? e.message : 'sin conexión') + '). Reintento en un minuto.' + (S.datos ? ' Lo que ves es de hace ' + haceTxt(Date.now() - S.ultimo) + '.' : ''));
      })
      .then(function () { S.cargando = false; $('btnAct').disabled = false; });
  }

  function tic() {
    $('hace').textContent = S.ultimo ? 'actualizado hace ' + haceTxt(Date.now() - S.ultimo) : 'sin datos';
  }

  $('btnAct').onclick = cargar;
  $('soloProb').onchange = function () { if (S.datos) pintaReporte(S.datos.reporte); };
  $('logProb').onchange = function () { if (S.datos) pintaLog(S.datos.log); };
  document.addEventListener('visibilitychange', function () { if (!document.hidden && Date.now() - S.ultimo > CADA_MS) cargar(); });
  setInterval(function () { if (!document.hidden) cargar(); }, CADA_MS);
  setInterval(tic, 1000);
  cargar();
})();
