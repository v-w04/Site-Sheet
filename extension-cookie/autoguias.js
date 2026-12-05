// Guias automaticas (v1.5.6). Se carga con importScripts desde background.js.
//
// gaEnPagina corre DENTRO de https://electronicsmexico.site/walmart/guias (mundo MAIN, con executeScript) y usa las funciones
// y candados de la propia pagina: wgProcesar() pide DOS clics (armar y confirmar), el servidor relee Odoo ("autorizar"),
// la pagina no deja comprar sin medidas ni sin venta en Odoo. Aqui solo se decide QUE casillas quedan marcadas y se dan los 2 clics.
//
// NO cancela nada en Walmart. Solo compra guias y marca enviado, que es lo que ya hacia la pagina con una persona.
// SIN referencias a variables de fuera: executeScript serializa la funcion tal cual.
// Falla cerrado: ante cualquier duda (Odoo no contesto, precios no cargaron, lista del Sheet vacia por error) no se compra nada.

async function gaEnPagina(lista, opts) {
  const esp = ms => new Promise(r => setTimeout(r, ms));
  const R = { ok: false, modo: opts.modo === 'real' ? 'real' : 'prueba', comprados: [], intentados: [], saltados: {}, sinMedidas: [], grandes: [], canceladasSinFila: [], fallos: [], killerOk: [], diag: [], rellenadas: [], vistos: [], resultados: { ok: 0, pend: 0, mal: 0 }, error: '', total: 0 };
  const salta = (motivo, po) => { (R.saltados[motivo] = R.saltados[motivo] || []).push(String(po)); };
  const sub = () => String((document.getElementById('wg-sub') || {}).textContent || '');
  const nota = () => String((document.getElementById('wg-nota') || {}).textContent || '');
  try {
    if (!lista || !Array.isArray(lista.retener) || !Array.isArray(lista.enviar)) { R.error = 'lista_del_sheet_invalida'; return R; }
    const enCorreo = new Set((lista.retenerCorreo || []).map(String)), retener = new Set(lista.retener.map(String)), enviar = new Set(lista.enviar.map(String)), forzados = new Set((lista.forzados || []).map(String));
    const yaIntentadas = new Set((opts.yaIntentadas || []).map(String));
    const umbral = Number(lista.umbralPct) / 100;
    if (!(umbral > 0)) { R.error = 'sin_umbral_de_precio'; return R; }
    // ESPERA: un pedido no se compra hasta que lleve esperaMin minutos visto por la extension (da tiempo a que llegue su cancelacion).
    const esperaMs = Number(lista.esperaMin) * 60000;
    if (!(esperaMs >= 600000)) { R.error = 'sin_espera_minima_del_sheet'; return R; }
    // MUCHAS PIEZAS (24-nov): mas de maxPiezas de un mismo producto necesita varias guias; esas las genera ella en Seller Center. El limite lo manda el Sheet.
    const maxPiezas = Number(lista.maxPiezas);
    if (!(maxPiezas >= 1)) { R.error = 'sin_limite_de_piezas_del_sheet'; return R; }
    // El Sheet debe haber leido los correos del cliente hace poco: si no, no hay informacion fresca y no se compra nada.
    if (!(Number(lista.lecturaMin) >= 0) || Number(lista.lecturaMin) > 45) { R.error = 'el_sheet_no_ha_leido_correos_del_cliente_hace_poco'; return R; }
    const vistas = opts.vistas || {}, ahoraMs = Date.now();
    // PESO Y TAMANO (28-nov): con la medida de UNA pieza (largo, ancho, alto, peso) x la cantidad se calcula cuantas guias hacen falta. Limites: hoja "Reglas de envio" del Sheet
    // (lista.reglasEnvio). Si no llegan, nivel 1 (20 kg y caja de 45 cm por lado). Si hace falta mas de una guia, no se compra sola: las generas tu en Seller Center.
    const rg0 = lista.reglasEnvio || {};
    const reglas = { nivel: Number(rg0.nivel) || 1, pesoMax: Number(rg0.pesoMax) || 0, ladoMax: Number(rg0.ladoMax) || 0, volMax: Number(rg0.volMax) || 0 };
    if (!(reglas.pesoMax > 0) && !(reglas.ladoMax > 0) && !(reglas.volMax > 0)) { reglas.nivel = 1; reglas.pesoMax = 20; reglas.ladoMax = 45; reglas.volMax = 0; }
    // <topeGuias>
    // Tope de piezas por guia de ciertos productos (hoja "Topes por producto"): si el SKU contiene el texto, manda ese tope (el menor si coinciden varios).
    const topes = Array.isArray(lista.topesProducto) ? lista.topesProducto : [];
    // 4-dic (ella: cualquier laptop o tablet igual): si BUSCAR EN SKU empieza con NOMBRE: (ej. NOMBRE:LAPTOP) el texto se busca en el NOMBRE del producto en vez de en el SKU.
    const topeCoincide = (t, s, nom) => { let b = String((t && t.buscar) || '').toUpperCase().trim(), z = s; if (b.indexOf('NOMBRE:') === 0) { b = b.slice(7).trim(); z = String(nom || '').toUpperCase(); } return b.length >= 4 && z.indexOf(b) >= 0; };
    const topeDe = (sku, tp, nom) => { const s = String(sku || '').toUpperCase(); let m = 0; (tp || []).forEach(t => { const k = Math.floor(Number(t && t.max)); if (k >= 1 && topeCoincide(t, s, nom) && (m === 0 || k < m)) m = k; }); return m; };
    const planTope = (n, k) => { const guias = Math.ceil(n / k); return { guias, porGuia: Math.ceil(n / guias), motivo: 'limite del producto: maximo ' + k + (k === 1 ? ' pieza' : ' piezas') + ' por guia' }; };
    // Regla completa del producto (3-dic): como topeDe pero devuelve la fila {buscar, max, apilar, L, W, H, KG} (la de menor tope si coinciden varias).
    const topeRegla = (sku, tp, nom) => { const s = String(sku || '').toUpperCase(); let m = null; (tp || []).forEach(t => { const k = Math.floor(Number(t && t.max)); if (k >= 1 && topeCoincide(t, s, nom) && (m === null || k < Math.floor(Number(m.max)))) m = t; }); return m; };
    // Caja final de n piezas apiladas por su lado CORTO: ese lado x n, los otros dos igual, peso x n. b = {L, W, H, KG} de UNA pieza (enteros > 0).
    const apilarCaja = (b, n) => { const c = { L: b.L, W: b.W, H: b.H, KG: b.KG * n }; const k = (b.H <= b.L && b.H <= b.W) ? 'H' : (b.W <= b.L ? 'W' : 'L'); c[k] = b[k] * n; return c; };
    // </topeGuias>
    // <planGuias>
    // u = {L, W, H, KG} de UNA pieza (cm y kg enteros), n = piezas del pedido. Devuelve {guias, porGuia, motivo}: guias = cuantas guias, porGuia = piezas por guia (la mayor, repartidas parejo).
    const planGuias = (u, n, rg) => {
      const L = Number(u.L), W = Number(u.W), H = Number(u.H), KG = Number(u.KG), total = Math.floor(Number(n));
      if (!(L > 0 && W > 0 && H > 0 && KG > 0) || !(total >= 1)) return null;
      const lims = [];
      if (rg.pesoMax > 0) lims.push({ k: Math.floor(rg.pesoMax / KG), m: 'peso: ' + KG + ' kg cada una, maximo ' + rg.pesoMax + ' kg por guia' });
      if (rg.ladoMax > 0) lims.push({ k: [L, W, H].reduce((a, d) => a * Math.floor(rg.ladoMax / d), 1), m: 'tamano: ' + L + 'x' + W + 'x' + H + ' cm cada una, la caja no pasa de ' + rg.ladoMax + 'x' + rg.ladoMax + 'x' + rg.ladoMax + ' cm' });
      if (rg.volMax > 0) lims.push({ k: Math.floor(rg.volMax / (L * W * H)), m: 'volumen: ' + (L * W * H) + ' cm3 cada una, maximo ' + rg.volMax + ' cm3 por guia' });
      if (!lims.length) return null;
      const peor = lims.reduce((a, b) => (b.k < a.k ? b : a));
      const maxK = Math.max(1, peor.k);
      const guias = Math.ceil(total / maxK);
      return { guias, porGuia: Math.ceil(total / guias), motivo: peor.k < 1 ? 'cada pieza ya excede el limite (' + peor.m + ')' : peor.m };
    };
    // </planGuias>

    // 1) esperar a que la pagina termine de cargar su lista (ella misma la pide al abrir)
    const t0 = Date.now();
    let estables = 0, reintentoExt = false;
    while (Date.now() - t0 < (opts.esperaMs || 150000)) {
      if (typeof WG === 'object' && WG && typeof wgProcesar === 'function' && document.getElementById('wg-body')) {
        const s = sub();
        if (/Falta la extensi/.test(s) && window.WMExt && !reintentoExt) { reintentoExt = true; try { wgCargar(); } catch (e) {} await esp(1500); continue; }
        const cargando = /Consultando Walmart/.test(s) || !s;
        const hayContenido = !!document.querySelector('.wg-row') || /No hay pedidos|No pude leer|Falta la extensi/.test((document.getElementById('wg-body') || {}).textContent || '');
        if (!cargando && hayContenido && !WG.corriendo) { if (++estables >= 2) break; } else estables = 0;
      }
      await esp(1000);
    }
    if (estables < 2) { R.error = 'la_pagina_no_termino_de_cargar'; return R; }
    const s0 = sub();
    if (/Falta la extensi/.test(s0)) { R.error = 'falta_la_extension_de_guias'; return R; }
    if (/No pude leer Walmart/.test(s0)) { R.error = 'sin_sesion_de_walmart'; R.detalle = String((document.getElementById('wg-body') || {}).textContent || '').replace(/Casi siempre es la sesi[\s\S]*$/, '').replace(/\s+/g, ' ').trim().slice(0, 140); return R; }   // el texto de la pagina dice la causa real
    if (!WG.puede) { R.error = 'sin_permiso_en_la_pagina'; return R; }
    R.total = (WG.pedidos || []).length;
    if (!R.total) { R.ok = true; return R; }
    if (!WG.odooOk) { R.error = 'odoo_no_contesto'; return R; }
    if (!WG.precioOk) { R.error = 'precios_no_cargaron'; return R; }

    // 2) decidir pedido por pedido
    const perdida = po => {
      const pr = (WG.precios || {})[po];
      if (!pr || !Array.isArray(pr.lineas) || !pr.lineas.length) return null;
      let m = 0;
      for (const l of pr.lineas) { if (!(l.minimo > 0)) return null; if (l.diferencia > 0) m = Math.max(m, l.diferencia / l.minimo); }
      return m;
    };
    // Piezas del producto con MAS piezas del pedido (lineas de la pagina de precios). null = no se pudo leer.
    const piezasDe = po => {
      const pr = (WG.precios || {})[po];
      if (!pr || !Array.isArray(pr.lineas) || !pr.lineas.length) return null;
      return pr.lineas.reduce((m, l) => Math.max(m, Number(l && l.cantidad) || 0), 0);
    };
    const aprobadas = [];
    const filas = Array.from(document.querySelectorAll('.wg-row'));
    for (const row of filas) {
      const p = (WG.pedidos || [])[parseInt(row.getAttribute('data-i'), 10)];
      const ck = row.querySelector('.wg-ck');
      if (!p || !ck || p.yaTieneGuia || row.classList.contains('ya')) continue;
      const po = String(p.po || '');
      if (!po) continue;
      if (row.classList.contains('canc-ok') && !retener.has(po) && !enviar.has(po)) R.canceladasSinFila.push(po);   // cancelada en Odoo/site y el Sheet no la conoce: se reporta para anotarla
      R.vistos.push(po);
      if (enCorreo.has(po)) { salta('el cliente lo pidio por correo: no se envia (revisado al momento)', po); continue; }   // 20-nov: primer bloqueo
      if (retener.has(po)) { salta('retenido por el Sheet (precio erroneo, sobreventa o todavia sin quedar en Odoo)', po); continue; }
      // Muchas piezas de un mismo producto: la guia NO sale sola. Se reporta al Sheet (hoja Guias grandes) y ella genera las guias en Seller Center.
      // Un pedido ya cancelado en Odoo/site no cuenta (no se manda fisicamente).
      if (!row.classList.contains('canc-ok')) {
        const pz = piezasDe(po);
        if (pz !== null && pz > maxPiezas) {
          R.grandes.push({ po, sku: String(p.sku || '').slice(0, 60), producto: String(p.producto || '').slice(0, 80), piezas: pz });
          salta('muchas piezas de un mismo producto (mas de ' + maxPiezas + '): sus guias las generas tu en Seller Center', po); continue;
        }
      }
      if (ck.disabled) { salta(wgOdooBloq(po) ? 'sin venta en Odoo' : 'apartado por la pagina', po); continue; }
      if (!(WG.odooEst || {})[po]) { salta('sin estado de Odoo (no se envia sin saber su estatus)', po); continue; }
      // Tope por producto (28-nov): manda sobre el calculo de peso y tamano y no necesita medidas. Pedido de UNA linea; cancelados exentos.
      let conTope = false, regAp = null, nAp = 0;
      if (!row.classList.contains('canc-ok')) {
        const prT = (WG.precios || {})[po], nT = (!!prT && Array.isArray(prT.lineas) && prT.lineas.length === 1) ? Number(prT.lineas[0].cantidad) || 0 : 0, kT = topeDe(p.sku, topes, p.producto);
        if (kT >= 1) { conTope = true; regAp = topeRegla(p.sku, topes, p.producto); nAp = nT; }
        if (kT >= 1 && nT > kT) {
          const pt = planTope(nT, kT);
          R.grandes.push({ po, sku: String(p.sku || '').slice(0, 60), producto: String(p.producto || '').slice(0, 80), piezas: nT, guias: pt.guias, porGuia: pt.porGuia, motivo: pt.motivo });
          salta('hace falta mas de una guia (limite del producto: ' + kT + ' por guia, ' + pt.guias + ' guias): las generas tu en Seller Center', po); continue;
        }
      }
      const dims = Array.from(row.querySelectorAll('.wg-dim'));
      // Caja recordada: solo si Odoo NO tiene la medida, las 4 casillas estan vacias, el pedido es de UNA pieza y esa caja la tecleo una persona antes para ese mismo SKU.
      if (dims.length === 4 && dims.every(d => !String(d.value).trim()) && !(((WG.medidas || {})[p.sku] || {}).ok)) {
        const skuP = String(p.sku || ''), cjSku = (opts.cajas || {})[skuP], prc = (WG.precios || {})[po];
        const unaPieza = !!prc && Array.isArray(prc.lineas) && prc.lineas.length === 1 && Number(prc.lineas[0].cantidad) === 1;
        // Caja por MARCA (prefijo del SKU, ej. 'OWA-'): la dicto la persona y vale para cualquier pedido de esa marca, de las piezas que sean.
        const pref = Object.keys(opts.cajasPrefijo || {}).find(k => k && skuP.toUpperCase().startsWith(String(k).toUpperCase()));
        const cj = (cjSku && unaPieza) ? cjSku : (pref ? opts.cajasPrefijo[pref] : null);
        if (cj && ['L', 'W', 'H', 'KG'].every(k => parseInt(cj[k], 10) > 0)) {
          dims.forEach(d => { d.value = String(parseInt(cj[d.getAttribute('data-k')], 10)); d.dispatchEvent(new Event('input', { bubbles: true })); d.dispatchEvent(new Event('change', { bubbles: true })); });
          R.rellenadas.push({ po, sku: String(p.sku || '') });
        }
      }
      // Falta SOLO una parte (3-dic): Odoo trae largo/ancho/alto pero no el peso (o al reves). Se completa solo lo que falta con la caja guardada de ese SKU (de UNA pieza); lo que ya trae la pagina o se tecleo manda.
      if (dims.length === 4 && dims.some(d => !(parseInt(d.value, 10) > 0)) && dims.some(d => parseInt(d.value, 10) > 0)) {
        const cjP = (opts.cajas || {})[String(p.sku || '')];
        if (cjP) {
          let llenoAlgo = false;
          dims.forEach(d => { const k = d.getAttribute('data-k'), v = parseInt(cjP[k], 10); if (!(parseInt(d.value, 10) > 0) && v > 0) { d.value = String(v); d.dispatchEvent(new Event('input', { bubbles: true })); d.dispatchEvent(new Event('change', { bubbles: true })); llenoAlgo = true; } });
          if (llenoAlgo) R.rellenadas.push({ po, sku: String(p.sku || ''), parcial: true });
        }
      }
      // Apilar (3-dic, ella): laptops y pantallas que se apilan en UNA guia (hoja Topes por producto, APILAR = SI). Caja = la de una pieza (hoja, o la de Odoo) con su lado corto x piezas y el peso sumado. Solo pedidos de una linea dentro del tope.
      if (conTope && regAp && regAp.apilar && nAp >= 1 && dims.length === 4) {
        const bx = {}; dims.forEach(d => { bx[d.getAttribute('data-k')] = parseInt(d.value, 10) || 0; });
        const hoja = ['L', 'W', 'H', 'KG'].every(k => Number(regAp[k]) > 0);
        const b0 = hoja ? { L: Math.floor(regAp.L), W: Math.floor(regAp.W), H: Math.floor(regAp.H), KG: Math.floor(regAp.KG) } : bx;
        if (['L', 'W', 'H', 'KG'].every(k => b0[k] > 0)) {
          const cA = apilarCaja(b0, nAp);
          dims.forEach(d => { d.value = String(cA[d.getAttribute('data-k')]); d.dispatchEvent(new Event('input', { bubbles: true })); d.dispatchEvent(new Event('change', { bubbles: true })); });
          R.rellenadas.push({ po, sku: String(p.sku || ''), apilada: nAp });
        }
      }
      if (dims.length < 4 || dims.some(d => !(parseInt(d.value, 10) > 0))) { R.sinMedidas.push({ po, sku: String(p.sku || ''), producto: String(p.producto || '') }); salta('sin medidas', po); continue; }
      // Peso y tamano (28-nov): un pedido de varias piezas de UN producto cuya caja junta pasa el limite necesita varias guias; no sale solo. Un pedido cancelado no cuenta.
      if (!conTope && !row.classList.contains('canc-ok')) {
        const prG = (WG.precios || {})[po], unaLinea = !!prG && Array.isArray(prG.lineas) && prG.lineas.length === 1, nG = unaLinea ? Number(prG.lineas[0].cantidad) || 0 : 0;
        if (nG >= 2) {
          const u = {}; dims.forEach(d => { u[d.getAttribute('data-k')] = parseInt(d.value, 10); });
          const pl = planGuias(u, nG, reglas);
          if (pl && pl.guias > 1) {
            R.grandes.push({ po, sku: String(p.sku || '').slice(0, 60), producto: String(p.producto || '').slice(0, 80), piezas: nG, guias: pl.guias, porGuia: pl.porGuia, motivo: String(pl.motivo).slice(0, 90) });
            salta('hace falta mas de una guia por peso o tamano (' + pl.guias + ' guias): las generas tu en Seller Center', po); continue;
          }
        }
      }
      if (yaIntentadas.has(po)) { salta('ya se intento hoy (no se repite)', po); continue; }
      const cancOdoo = row.classList.contains('canc-ok');
      if (cancOdoo && !enviar.has(po)) { salta('cancelada en Odoo pero sin permiso del Sheet (el Sheet no la valida)', po); continue; }
      if (forzados.has(po) && cancOdoo) { salta('ya esta cancelada en Odoo (un precio erroneo con ENVIAR no se manda)', po); continue; }
      if (enviar.has(po) && !forzados.has(po) && !cancOdoo) { salta('el Sheet dice cancelada pero Odoo no (no coinciden)', po); continue; }
      // La espera de 30 min cuenta desde la ENTRADA real del pedido (la manda el Sheet); si no la trae, desde que la extension lo vio.
      const tLleg = Number((lista.llegadas || {})[po]), tVis = Number(vistas[po]);
      const t0v = (tLleg > 0 && tLleg <= ahoraMs + 60000) ? tLleg : tVis;
      if (!(t0v > 0)) { salta('recien llegado: espera ' + Math.round(esperaMs / 60000) + ' min antes de comprar su guia (por si el cliente se arrepiente)', po); continue; }
      // tolerancia de 2 min: las vueltas son en punto y y media; un pedido visto a las 14:00:54 se revisa a las 14:30:41 (29:47 min) y NO debe perder una vuelta entera por 13 segundos
      if (ahoraMs - t0v < esperaMs - 120000) { salta('en espera de ' + Math.round(esperaMs / 60000) + ' min (por si el cliente se arrepiente)', po); continue; }
      const est = wgEstadoPrecio(po);
      if (est === 'bajo') {
        const pe = perdida(po);
        const finito = pe !== null && Math.round(pe * 1e6) / 1e6 <= umbral;
        // Killer vigente validado por el Sheet: la pagina no cuenta el cupon en pedidos de varias piezas y marca 'abajo'. Solo si es UNA linea y el precio unitario vendido es el del killer.
        const pr1 = (WG.precios || {})[po], kOk = [].concat((lista.killersOk || {})[String(p.sku || '').trim().toUpperCase()] || []);
        const porKiller = !!pr1 && Array.isArray(pr1.lineas) && pr1.lineas.length === 1 && kOk.some(k => Number(k) > 0 && Math.abs(Number(pr1.lineas[0].vendido) - Number(k)) <= 1);
        if (!finito) R.diag.push({ po, sku: String(p.sku || '').slice(0, 50), vendido: pr1 && pr1.lineas && pr1.lineas[0] ? Number(pr1.lineas[0].vendido) : null, lineas: pr1 && pr1.lineas ? pr1.lineas.length : 0, killers: kOk.slice(0, 6).map(Number), killerOk: porKiller });   // diagnostico: que lista de killers recibio
        if (!finito && !forzados.has(po) && !porKiller) { salta('bajo el minimo de precio', po); continue; }
        if (!finito && !forzados.has(po) && porKiller) R.killerOk.push(po);
      } else if (est !== 'ok') { salta('sin precio de referencia o no se pudo verificar', po); continue; }
      if (piezasDe(po) === null && !row.classList.contains('canc-ok')) { salta('no pude leer las piezas del pedido (no se envia sin saber cuantas son)', po); continue; }
      aprobadas.push(po);
    }
    const quedan = aprobadas.slice();   // sin tope por corrida (decision del dueño)

    // 3) dejar marcadas SOLO esas (lo demas, desmarcado). La pagina deshabilita lo prohibido: eso no se toca.
    const set = new Set(quedan);
    filas.forEach(row => {
      const ck = row.querySelector('.wg-ck');
      if (!ck || ck.disabled) return;
      const p = (WG.pedidos || [])[parseInt(row.getAttribute('data-i'), 10)];
      ck.checked = !!p && set.has(String(p.po));
    });
    wgMarcarPintar(); wgDesarmar();
    const sel = wgSeleccion().map(String).sort();
    if (sel.join('|') !== quedan.slice().sort().join('|')) { R.error = 'la_seleccion_no_coincide'; return R; }
    R.comprados = quedan.slice();
    if (R.modo !== 'real') { R.ok = true; return R; }
    if (!quedan.length) { R.comprados = []; R.ok = true; return R; }

    // 4) los dos clics de la pagina (armar y confirmar). Si el primero no arma, la pagina dijo que no: no se insiste.
    await wgProcesar();
    if (!WG.armado) { R.comprados = []; R.error = 'la_pagina_no_dejo_armar: ' + nota().slice(0, 150); return R; }
    await wgProcesar();
    const fin = Date.now() + (opts.compraMs || 600000);
    while (WG.corriendo && Date.now() < fin) await esp(1000);
    if (WG.corriendo) { R.error = 'la_compra_sigue_en_curso_al_cerrar'; }
    const cuenta = () => {
      const res = (WG.ultimoRes || []);
      R.resultados = { ok: res.filter(r => r.ok).length, pend: res.filter(r => !r.ok && r.guiaPagadaSinEnviar).length, mal: res.filter(r => !r.ok && !r.guiaPagadaSinEnviar).length };
      R.intentados = res.map(r => String(r.purchaseOrderId));
      R.fallos = res.filter(r => !r.ok).map(r => ({ po: String(r.purchaseOrderId), pagada: !!r.guiaPagadaSinEnviar, error: String(r.error || r.nota || '').slice(0, 140) }));
      R.comprados = res.filter(r => r.ok || r.guiaPagadaSinEnviar).map(r => String(r.purchaseOrderId));
    };
    cuenta();
    if (!(WG.ultimoRes || []).length && /No compr/.test(nota())) { R.comprados = []; R.error = nota().slice(0, 180); return R; }
    // guia pagada sin marcar: el reintento SOLO marca, nunca compra (lo dice la propia pagina)
    for (let i = 0; i < 2 && R.resultados.pend > 0 && typeof wgReintentarMarcar === 'function'; i++) {
      await esp(4000);
      try { await wgReintentarMarcar(); } catch (e) {}
      const f2 = Date.now() + 120000;
      while (WG.corriendo && Date.now() < f2) await esp(1000);
      cuenta();
    }
    R.ok = !R.error;
    return R;
  } catch (e) {
    R.error = String((e && e.message) || e).slice(0, 180);
    return R;
  }
}

// Pedidos con MUCHAS PIEZAS que ella ya marco con GUIAS LISTAS en el Sheet (24-nov). Corre en la pagina de Guias, DESPUES de gaEnPagina.
// Solo marca como enviados los que la pagina YA ve "con guia" (los generaste en Seller Center) y usa el mismo boton de la pagina que
// «Reintentar marcar enviados»: NO compra ninguna guia. En prueba solo dice cuales marcaria. Sin referencias a variables de fuera (executeScript).
async function gaMarcarListos(listos, opts) {
  const esp = ms => new Promise(r => setTimeout(r, ms));
  const R = { ok: false, modo: opts.modo === 'real' ? 'real' : 'prueba', marcados: [], marcarian: [], sinGuia: [], fallos: [], error: '' };
  try {
    const set = new Set((listos || []).map(String));
    if (!set.size && !opts.todas) { R.ok = true; return R; }
    const t0 = Date.now();
    while (typeof WG === 'object' && WG && WG.corriendo && Date.now() - t0 < (opts.esperaMs || 120000)) await esp(1000);
    if (typeof WG !== 'object' || !WG || typeof wgReintentarMarcar !== 'function') { R.error = 'la_pagina_no_sabe_marcar'; return R; }
    if (WG.corriendo) { R.error = 'la_pagina_sigue_ocupada'; return R; }
    if (!WG.odooOk) { R.error = 'odoo_no_contesto'; return R; }
    // 4-dic (ella: "que lo haga el sistema"): TODOS los pedidos que la pagina ya ve con guia y siguen sin marcar enviados (la guia se creo fuera de la compra automatica). No compra nada; salta cancelados en Odoo, sin estado de Odoo y los excluidos.
    if (opts.todas) {
      Array.from(document.querySelectorAll('.wg-row')).forEach(row => {
        const p = (WG.pedidos || [])[parseInt(row.getAttribute('data-i'), 10)];
        if (!p || !p.yaTieneGuia) return;
        const po = String(p.po || '');
        if (!po || row.classList.contains('canc-ok') || !(WG.odooEst || {})[po] || (opts.excluir || []).indexOf(po) >= 0) return;
        set.add(po);
      });
      R.candidatos = set.size;
      if (!set.size) { R.ok = true; return R; }
    }
    const pedidos = (WG.pedidos || []).filter(p => p && set.has(String(p.po || '')));
    const conGuia = pedidos.filter(p => p.yaTieneGuia).map(p => String(p.po));
    R.sinGuia = pedidos.filter(p => !p.yaTieneGuia).map(p => String(p.po));
    if (!conGuia.length) { R.ok = true; return R; }
    if (R.modo !== 'real') { R.marcarian = conGuia; R.ok = true; return R; }
    const nota = () => String((document.getElementById('wg-remnota') || {}).textContent || '').slice(0, 140);
    WG.porMarcar = conGuia.slice();
    await wgReintentarMarcar();
    const fin = Date.now() + (opts.marcarMs || 300000);
    while (WG.corriendo && Date.now() < fin) await esp(1000);
    if (WG.corriendo) R.error = 'el_marcado_sigue_en_curso_al_cerrar';
    const res = WG.ultimoRes || [];
    conGuia.forEach(po => {
      const r = res.find(x => String(x.purchaseOrderId) === po);
      if (r && r.ok) R.marcados.push(po);
      else R.fallos.push({ po, error: String((r && (r.error || r.nota)) || nota() || 'la pagina no dio resultado').slice(0, 140) });
    });
    R.ok = !R.error;
    return R;
  } catch (e) {
    R.error = String((e && e.message) || e).slice(0, 180);
    return R;
  }
}
