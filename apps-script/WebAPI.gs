/**
 * ============================================================
 *  WebAPI — endpoint JSON que consume el dashboard
 * ============================================================
 *
 * Se despliega con acceso "Cualquiera, incluso anonimo" (ANYONE_ANONYMOUS) a proposito: si Google fuera
 * el portero, bloquearia el fetch desde GitHub Pages y el dashboard
 * no cargaria nada (ni el aviso de los .bat ni el bot de Cloudflare, que no pueden iniciar sesion). El portero es el password (Auth.gs) y la clave de la extension.
 *
 * Quien abra la URL pelona solo ve {"ok":true,"servicio":"site-sheet"}.
 * Todo lo que devuelve datos exige token de sesion.
 *
 * TRAMPA CONOCIDA: subir con clasp NO actualiza la URL /exec. Hay que
 * ir a Implementar > Administrar implementaciones > lapiz > Version:
 * Nueva version. Si no, la URL sigue sirviendo codigo viejo y acabas
 * depurando un fantasma. "Nueva implementacion" NO es lo mismo: genera
 * otra URL y deja la anterior huerfana.
 */

function doGet(e)  { return manejar_(e); }

function doPost(e) {
  var cuerpo = {};
  try {
    if (e && e.postData && e.postData.contents) cuerpo = JSON.parse(e.postData.contents);
  } catch (err) {
    return json_({ ok: false, error: 'JSON invalido' });
  }
  // La extension de Chrome manda la cookie aqui. Solo por POST: por GET
  // la cookie y la clave quedarian escritas en la URL.
  if (cuerpo && cuerpo.accion === 'cookie') return json_(recibirCookieExtension_(cuerpo));
  if (cuerpo && cuerpo.accion === 'cookie_odoo') return json_(recibirCookieOdoo_(cuerpo));
  if (cuerpo && cuerpo.accion === 'cancel_pendientes') return json_(csEntregarPendientes_(cuerpo));
  if (cuerpo && cuerpo.accion === 'cancel_resultado') return json_(csRecibirResultado_(cuerpo));
  if (cuerpo && cuerpo.accion === 'wm_cancel_pendientes') return json_(cwaEntregar_(cuerpo));
  if (cuerpo && cuerpo.accion === 'wm_cancel_resultado') return json_(cwaRecibirResultado_(cuerpo));
  if (cuerpo && cuerpo.accion === 'rec_mensaje') return json_(recMensajeEntregar_(cuerpo));
  if (cuerpo && cuerpo.accion === 'sub_preparar') return json_(spPreparar_(cuerpo));
  if (cuerpo && cuerpo.accion === 'sub_resultado') return json_(spRecibirResultado_(cuerpo));
  if (cuerpo && cuerpo.accion === 'rastreo_lista') return json_(rqLista_(cuerpo));
  if (cuerpo && cuerpo.accion === 'ext_turno') return json_(extTurno_(cuerpo));
  if (cuerpo && cuerpo.accion === 'ext_orden_ver') return json_(extOrdenVer_(cuerpo));
  if (cuerpo && cuerpo.accion === 'ext_orden_guardar') return json_(extOrdenGuardar_(cuerpo));
  if (cuerpo && cuerpo.accion === 'ext_pc_borrar') return json_(extPcBorrar_(cuerpo));
  if (cuerpo && cuerpo.accion === 'rastreo_resultado') return json_(rqResultado_(cuerpo));
  if (cuerpo && cuerpo.accion === 'guias_lista') return json_(gaEntregarLista_(cuerpo));
  if (cuerpo && cuerpo.accion === 'guias_reporte') return json_(gaRecibirReporte_(cuerpo));
  if (cuerpo && cuerpo.accion === 'guias_grandes_resultado') return json_(ggRecibirResultado_(cuerpo));
  if (cuerpo && cuerpo.accion === 'guias_grandes_vistas') return json_(ggRecibirVistas_(cuerpo));
  if (cuerpo && cuerpo.accion === 'sobreventa_sc_vistos') return json_(swRecibirSc_(cuerpo));
  if (cuerpo && cuerpo.accion === 'ext_estado') return json_(extRecibirEstado_(cuerpo));
  if (cuerpo && cuerpo.accion === 'auto_latido') return json_(alRecibir_(cuerpo));
  if (cuerpo && cuerpo.accion === 'seller_pedidos') return json_(scRecibir_(cuerpo));
  if (cuerpo && cuerpo.accion === 'seller_pendientes') return json_(scPendientes_(cuerpo));
  if (cuerpo && cuerpo.accion === 'seller_buzon') return json_(bzRecibir_(cuerpo));
  if (cuerpo && cuerpo.accion === 'seller_casos') return json_(cawScRecibir_(cuerpo));
  if (cuerpo && cuerpo.accion === 'seller_plantillas') return json_(bzpRecibir_(cuerpo));
  if (cuerpo && cuerpo.accion === 'seller_buzon_lista') return json_(bzmRecibir_(cuerpo));
  // El bot (Electrobot) pide correr opciones del menu: lista blanca y clave en Bot.gs (botAtender_).
  if (cuerpo && /^bot_/.test(String(cuerpo.accion || ''))) return json_(botAtender_(cuerpo));
  return manejar_({ parameter: cuerpo });
}

function manejar_(e) {
  var p = (e && e.parameter) || {};
  var accion = p.accion || p.action || 'ping';
  // API propia de rastreo (RastreoAPI.gs): /exec/v1/health, /exec/v1/trackings[/<GUIA>[/events]]
  var ruta = rqaRuta_(e && e.pathInfo);
  if (ruta) { accion = ruta.accion; if (ruta.guia) p.guia = ruta.guia; }

  try {
    if (accion === 'ping')   return json_({ ok: true, servicio: 'site-sheet' });
    if (accion === 'login')  return json_(login_(p.password || '', p.huella || ''));
    if (accion === 'logout') { destroySession_(p.token); return json_({ ok: true }); }

    // De aqui para abajo, todo exige sesion valida.
    if (!validateSession_(p.token)) return json_({ ok: false, error: 'sesion_invalida' });

    if (/^v1_/.test(accion)) return json_(rqaAtender_(accion, p));   // API de rastreo: solo lectura

    if (accion === 'catalogo') return json_({ ok: true, hojas: catalogoHojas_() });

    // 30-nov: pagina de monitores (docs/monitor.html). Solo lectura.
    if (accion === 'monitor') return json_(mnAtender_(p));

    if (accion === 'tabla') {
      var hoja = p.hoja;
      if (!hoja || !hojaPermitida_(hoja)) {
        return json_({ ok: false, error: 'hoja no permitida' });
      }
      return json_({ ok: true, hoja: hoja, datos: leerTabla_(hoja) });
    }

    if (accion === 'estado') {
      return json_({
        ok: true,
        fetchHoy: fetchHoy_(),
        cuotaAgotada: cuotaAgotadaHoy_(),
        modo: props_().getProperty(PROP.TOKEN) ? 'token'
            : props_().getProperty(PROP.COOKIE) ? 'cookie' : 'ninguno',
        renovacionAuto: puedeRenovarSolo_(),
        cookieDias: cookieEdadDias_(),
        hojas: catalogoHojas_()
      });
    }

    if (accion === 'refrescar') {
      // Si viene el nombre de una hoja, se refresca solo esa. Bajar las seis
      // combinaciones son mas de un minuto con el navegador esperando, y el
      // que le dio click casi siempre queria una.
      if (p.hoja && hojaPermitida_(p.hoja)) {
        // Mismo candado que los triggers: que no escriban la misma hoja a la vez.
        var lock = LockService.getScriptLock();
        if (!lock.tryLock(LOCK_ESPERA_MS)) return json_({ ok: false, error: 'ocupado', hojas: catalogoHojas_() });
        try {
          var combo = comboDeHoja_(p.hoja);
          if (combo)                              descargarCombinacion_(combo.master, combo.banda);
          else if (p.hoja === HOJA.NEGATIVOS)     descargarNegativos();
          else                                    descargarStock();
        } finally {
          flushLog_();
          lock.releaseLock();
        }
        return json_({ ok: true, hojas: catalogoHojas_() });
      }

      // Estas toman el candado solas; si estaba ocupado devuelven {estado:'ocupado'}.
      var que = p.que || 'todo', r;
      if (que === 'precios')         r = descargarPrecios();
      else if (que === 'inventario') r = descargarTodoStock();
      else                           r = bajarTodo();
      var ocupado = r && (r.estado === 'ocupado' || (r.precios && r.precios.estado === 'ocupado') ||
                          (r.stock && r.stock.estado === 'ocupado'));
      return json_({ ok: !ocupado, error: ocupado ? 'ocupado' : undefined, hojas: catalogoHojas_() });
    }

    return json_({ ok: false, error: 'accion desconocida: ' + accion });

  } catch (err) {
    return json_({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

/**
 * Lista blanca de hojas que el dashboard puede leer. Sin esto, alguien
 * con sesion podria pedir cualquier hoja del Sheet por nombre.
 */
function hojasPublicas_() {
  var lista = [HOJA.STOCK, HOJA.NEGATIVOS];
  MASTERS.forEach(function (m) {
    BANDAS.forEach(function (b) { lista.push(hojaPrecios_(m.id, b.id)); });
  });
  return lista;
}

function hojaPermitida_(nombre) {
  return hojasPublicas_().indexOf(nombre) !== -1;
}

/** Que hojas existen y cuantas filas tienen, para pintar el menu. */
function catalogoHojas_() {
  return hojasPublicas_().map(function (n) {
    return { nombre: n, filas: filasDatos_(n) };
  });
}

function json_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
