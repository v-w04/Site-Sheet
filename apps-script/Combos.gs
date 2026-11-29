/**
 * Combos.gs — Site Sheet
 *
 * Candidatos a COMBO con intencion (no combos por hacerlos): varios productos DISTINTOS de una misma categoria
 * (ej. 3 controles, 3 ratones) que ya estan publicados, se venden y tienen stock. Ella decide cuales pasan.
 *
 * Por que de la misma categoria y no "lo que se compra junto": en oct-nov casi nadie compra 2 productos distintos
 * en un pedido de Walmart (1 de 2,185), asi que esos datos no sirven para armar combos. El factor de venta sale
 * de las piezas vendidas por producto en 30 dias.
 *
 * Hojas:
 *   Combos reglas      (ella la edita) una fila por categoria: ACTIVA, CATEGORIA 1, CATEGORIA 2, CATEGORIA 3, PRODUCTOS, NOTA.
 *                      Con solo CATEGORIA 1 llena: combos de esa categoria con PRODUCTOS (2 a 4, por defecto 3) productos.
 *                      Con 2 o 3 categorias llenas: un producto de cada una (mezclado). Se crea una vez con las categorias
 *                      que mas venden; despues nunca se pisa.
 *   Combos candidatos  (script) la lista de todo. Ella escribe DECISION = SI / NO. Lo ya decidido se conserva al actualizar.
 *   Combos depurados   (script) solo los SI, en columnas SKU 1, SKU 2, SKU 3 (SKU 4): listos para copiar al site.
 *
 * No escribe en Walmart ni en el site; solo lee Walmart, Ventas 30 dias e Inventario Actual de este libro.
 */
var CMB_HOJA_REGLAS = 'Combos reglas', CMB_HOJA_CAND = 'Combos candidatos', CMB_HOJA_DEP = 'Combos depurados', CMB_ETAPA = 'COMBOS';
var CMB_ENC_REGLAS = ['ACTIVA', 'CATEGORIA 1', 'CATEGORIA 2', 'CATEGORIA 3', 'PRODUCTOS', 'NOTA'];
var CMB_ENC_CAND = ['REGLA', 'SKU 1', 'SKU 2', 'SKU 3', 'SKU 4', 'PRODUCTOS', 'PIEZAS 30D', 'ANCLA', 'MINIMO', 'STOCK MIN', 'PRECIO SUMA', 'DECISION', 'NOTA',
  // 28-nov (ella): lo necesario para decidir y para publicar con la categoria correcta. Las dos FINAL se pueden cambiar a mano y se conservan al actualizar.
  'KAM', 'DEPARTAMENTO ACTUAL', 'DEPARTAMENTO FINAL', 'CATEGORIA FINAL', 'PIEZAS EN COMBO', 'VENTA 30D SUMA', 'COMISION %', 'NETO ESTIMADO'];
var CMB_ENC_DEP = ['SKU 1', 'SKU 2', 'SKU 3', 'SKU 4', 'PRODUCTOS', 'PRECIO SUMA', 'ANCLA', 'MINIMO', 'REGLA', 'KAM', 'DEPARTAMENTO FINAL', 'CATEGORIA FINAL'];
/** 28-nov (ella): orden de los KAM para sacar killers; los demas van despues (alfabetico) y lo que no tiene KAM al final. */
var CMB_KAM_ORDEN = ['FOTOGRAFIA', 'COMPUTACION', 'VIDEOJUEGOS', 'AUDIO'];
var CMB_OPC = { top: 8, minAncla: 3, minComp: 1, maxPorRegla: 30, semillas: 12 };

/** Pura. SKU -> modelo: sin -MSI ni -MSI-n, primeras dos partes (marca-modelo). Dos colores del mismo modelo = mismo modelo. */
function cmbModelo_(sku) {
  var s = String(sku || '').toUpperCase().replace(/-MSI(-\d{1,2})?(?=-|$)/g, '').split('-');
  return s.slice(0, 2).join('-');
}

/** Pura. Stock libre de un SKU. Las variantes -MSI / -MSI-n no tienen fila en Inventario Actual: comparten la existencia del SKU base (29-nov: por eso camaras y consolas no armaban combos). Sin dato: undefined. */
function cmbStockDe_(stock, sku) {
  if (!stock) return undefined;
  var s = String(sku || '');
  if (stock[s] !== undefined) return stock[s];
  var base = s.replace(/-MSI(-\d{1,2})?$/i, '');
  return stock[base];
}

/** Pura. Llave de un combo (sin importar el orden de los SKU). */
function cmbLlave_(skus) {
  return (skus || []).map(function (x) { return String(x || '').trim().toUpperCase(); }).filter(Boolean).sort().join('|');
}

/** Pura. Combinaciones de `k` elementos de `arr` (en orden). */
function cmbCombinar_(arr, k) {
  var out = [];
  (function rec(ini, act) {
    if (act.length === k) { out.push(act.slice()); return; }
    for (var i = ini; i < arr.length; i++) { act.push(arr[i]); rec(i + 1, act); act.pop(); }
  })(0, []);
  return out;
}

/** Pura. Producto cartesiano de listas (un producto de cada una). */
function cmbCartesiano_(listas) {
  var out = [[]];
  listas.forEach(function (l) { var n = []; out.forEach(function (a) { l.forEach(function (x) { n.push(a.concat([x])); }); }); out = n; });
  return out;
}

/**
 * Pura. Arma los candidatos.
 *   reglas  [{activa, cats:[...], n, nota}]
 *   cat     {SKU: {cat, nombre, precio, publicado}}
 *   ventas  {SKU: piezas 30 dias}      stock {SKU: libre} o null (sin dato: no se filtra por stock)
 * Devuelve [{regla, skus, productos, piezas, ancla, minimo, stockMin, precio}] ordenados por regla y luego por MINIMO.
 */
function cmbArmar_(reglas, cat, ventas, stock, opc) {
  opc = opc || CMB_OPC;
  var out = [];
  (reglas || []).forEach(function (r) {
    if (!r || !r.activa || !r.cats || !r.cats.length) return;
    var pools = r.cats.map(function (c) {
      var lista = [];
      Object.keys(cat).forEach(function (sku) {
        var x = cat[sku], pz = Number(ventas[sku]) || 0;
        if (!x || !x.publicado || String(x.cat).toLowerCase() !== String(c).toLowerCase() || pz < opc.minComp) return;
        if (stock && !(Number(cmbStockDe_(stock, sku)) > 0)) return;
        lista.push({ sku: sku, pz: pz });
      });
      lista.sort(function (a, b) { return b.pz - a.pz || (a.sku < b.sku ? -1 : 1); });
      var vistos = {}, sin = [];
      lista.forEach(function (p) { var m = cmbModelo_(p.sku); if (vistos[m]) return; vistos[m] = true; sin.push(p); });
      return sin.slice(0, opc.top);
    });
    var combos;
    if (pools.length === 1) {
      var n = Math.max(2, Math.min(4, Number(r.n) || 3));
      if (pools[0].length >= 2 && pools[0].length < n) n = pools[0].length;   // 29-nov: pocos modelos con stock (consolas): combo de los que haya, minimo 2
      combos = cmbCombinar_(pools[0], n);
    } else combos = cmbCartesiano_(pools).filter(function (c) {
      var u = {}; return c.every(function (p) { var m = cmbModelo_(p.sku); if (u[m]) return false; u[m] = true; return true; });
    });
    var filas = [];
    combos.forEach(function (c) {
      var pz = c.map(function (p) { return p.pz; }), ancla = Math.max.apply(null, pz), minimo = Math.min.apply(null, pz);
      if (ancla < opc.minAncla) return;
      var stk = c.map(function (p) { return stock ? Number(cmbStockDe_(stock, p.sku)) || 0 : ''; });
      filas.push({
        regla: r.cats.join(' + '), skus: c.map(function (p) { return p.sku; }),
        productos: c.map(function (p) { return String((cat[p.sku] || {}).nombre || '').slice(0, 60); }).join(' + '),
        piezas: pz, ancla: ancla, minimo: minimo, stockMin: stock ? Math.min.apply(null, stk) : '',
        precio: Math.round(c.reduce(function (s, p) { return s + (Number((cat[p.sku] || {}).precio) || 0); }, 0) * 100) / 100
      });
    });
    filas.sort(function (a, b) { return b.minimo - a.minimo || b.ancla - a.ancla || (cmbLlave_(a.skus) < cmbLlave_(b.skus) ? -1 : 1); });
    out = out.concat(filas.slice(0, opc.maxPorRegla));
  });
  return out;
}

/** Pura. Categorias que mas venden (publicadas, con 2+ modelos distintos que venden) -> primeras `n`. Para sembrar las reglas. */
function cmbSemillas_(cat, ventas, n) {
  var por = {};
  Object.keys(cat).forEach(function (sku) {
    var x = cat[sku], pz = Number(ventas[sku]) || 0;
    if (!x || !x.publicado || !x.cat || pz < 1) return;
    var o = por[x.cat] = por[x.cat] || { cat: x.cat, pz: 0, modelos: {} };
    o.pz += pz; o.modelos[cmbModelo_(sku)] = true;
  });
  return Object.keys(por).map(function (k) { return por[k]; })
    .filter(function (o) { return Object.keys(o.modelos).length >= 3; })
    .sort(function (a, b) { return b.pz - a.pz; }).slice(0, n).map(function (o) { return o.cat; });
}

/** Pura. Lo que ella ya decidio (llave -> {decision, nota}) y las filas decididas que ya no salieron (para no perderlas). */
function cmbConservar_(previas, nuevas) {
  var dec = {}, hay = {};
  nuevas.forEach(function (f) { hay[cmbLlave_(f.skus)] = true; });
  var huerfanas = [];
  (previas || []).forEach(function (p) {
    var k = cmbLlave_(p.skus); if (!k) return;
    var d = String(p.decision || '').trim(), nota = /^Ya no sale en la lista nueva/.test(String(p.nota || '')) ? '' : String(p.nota || '').trim();
    var cr = p.crudo || {}, df = String(cr['DEPARTAMENTO FINAL'] || '').trim(), cf = String(cr['CATEGORIA FINAL'] || '').trim();
    if (d || nota || df || cf) { dec[k] = { decision: p.decision, nota: nota, deptoFinal: df, catFinal: cf }; if (!hay[k] && (d || nota)) huerfanas.push(p); }
  });
  return { dec: dec, huerfanas: huerfanas };
}

/** Pura. Combos de `nuevas` que no estaban en `previas` (llave nueva): son los que le toca decidir. */
function cmbNuevos_(previas, nuevas) {
  var hay = {};
  (previas || []).forEach(function (p) { var k = cmbLlave_(p.skus); if (k) hay[k] = true; });
  return (nuevas || []).filter(function (f) { return !hay[cmbLlave_(f.skus)]; });
}

/** Aviso: con ventana si lo corre ella desde el menu; en la corrida automatica no hay ventana: lo bueno ya queda en el Log y lo demas se avisa una vez al dia. */
function cmbAviso_(silencio, titulo, txt, tipo) {
  if (!silencio) { dlgInfo_(titulo, txt, tipo); return; }
  if (tipo === 'ok') return;
  avisoDia_('cmb:' + String(txt).slice(0, 60), tipo === 'error' ? 'ERROR' : 'WARN', CMB_ETAPA, titulo + ': ' + String(txt).split('\n')[0]);
}

/** Pura. ¿La decision es un SI? */
function cmbEsSi_(d) { return /^(si|sí|s|x|1|ok|yes)$/i.test(String(d || '').trim()); }

/** Pura. Posicion de un KAM en el orden de preferencia (menor = primero). */
function cmbKamRank_(kam) {
  var k = String(kam || '').trim().toUpperCase();
  if (!k) return 1000;
  var i = CMB_KAM_ORDEN.indexOf(k);
  return i >= 0 ? i : 100;
}

/** Pura. Ordena los combos por KAM (CMB_KAM_ORDEN, luego los demas A-Z, sin KAM al final) y dentro del KAM por MINIMO y ANCLA. Estable. */
function cmbOrdenar_(filas) {
  return (filas || []).map(function (f, i) { return { f: f, i: i }; }).sort(function (a, b) {
    var ra = cmbKamRank_(a.f.kam), rb = cmbKamRank_(b.f.kam);
    if (ra !== rb) return ra - rb;
    if (ra === 100) { var ka = String(a.f.kam).toUpperCase(), kb = String(b.f.kam).toUpperCase(); if (ka !== kb) return ka < kb ? -1 : 1; }
    return (b.f.minimo - a.f.minimo) || (b.f.ancla - a.f.ancla) || (a.i - b.i);
  }).map(function (x) { return x.f; });
}

/** Pura. Departamento donde mas SKU publicados tiene una categoria (la mayoria manda; ej. Laptops: Computadoras 338, Videojuegos 97). */
function cmbDeptoDominante_(cat, categoria) {
  var cuenta = {}, mejor = '', n = 0, c = String(categoria || '').toLowerCase();
  Object.keys(cat || {}).forEach(function (sku) {
    var x = cat[sku]; if (!x || !x.publicado || !x.depto || String(x.cat).toLowerCase() !== c) return;
    cuenta[x.depto] = (cuenta[x.depto] || 0) + 1;
    if (cuenta[x.depto] > n) { n = cuenta[x.depto]; mejor = x.depto; }
  });
  return mejor;
}

/** Pura. Agrega a cada combo: kam, deptoActual, deptoFinal, catFinal, nPiezas, ventaSuma, comision, neto.
 *  aux = { kams: {'DEPTO|CATEGORIA' | '|CATEGORIA': grupo}, comision: {DEPTO NORM: pct} }. No inventa costos: no hay costo en el libro. */
function cmbEnriquecer_(filas, cat, aux) {
  aux = aux || {};
  (filas || []).forEach(function (f) {
    var cats = String(f.regla || '').split(' + ');
    var primera = cats[0] || '';
    var deptos = [];
    (f.skus || []).forEach(function (s) { var d = ((cat || {})[s] || {}).depto; if (d && deptos.indexOf(d) < 0) deptos.push(d); });
    f.deptoActual = deptos.join(' / ');
    f.deptoFinal = cmbDeptoDominante_(cat, primera) || deptos[0] || '';
    f.catFinal = String(f.regla || '');
    var kams = aux.kams || {}, kn = normEnc_(f.deptoFinal) + '|' + normEnc_(primera);
    f.kam = kams[kn] || kams['|' + normEnc_(primera)] || '';
    f.nPiezas = (f.skus || []).length;
    f.ventaSuma = (f.piezas || []).reduce(function (s, x) { return s + (Number(x) || 0); }, 0);
    var pct = (aux.comision || {})[normEnc_(f.deptoFinal)];
    f.comision = pct === undefined ? '' : pct;
    f.neto = (pct === undefined || !(Number(f.precio) > 0)) ? '' : Math.round(Number(f.precio) * (1 - Number(pct) / 100) * 100) / 100;
  });
  return filas;
}

/* ====================== Lectura / escritura en el libro ====================== */

function cmbLeerDatos_() {
  var tw = peTabla_('Walmart'), tv = peTabla_('Ventas 30 dias'), ti = peTabla_('Inventario Actual');
  if (!tw) throw new Error('Falta la hoja "Walmart" (menú Catálogo Walmart › Bajar del site).');
  var iS = peCol_(tw, ['SKU']), iC = peCol_(tw, ['CATEGORIA']), iE = peCol_(tw, ['ESTATUS']), iP = peCol_(tw, ['PRECIO']), iN = peCol_(tw, ['NOMBRE']), iD = peCol_(tw, ['DEPARTAMENTO']);
  if (iS < 0 || iC < 0 || iE < 0) throw new Error('La hoja "Walmart" no trae SKU, CATEGORIA y ESTATUS.');
  var cat = {};
  tw.filas.forEach(function (f) {
    var sku = String(f[iS] || '').trim(); if (!sku) return;
    cat[sku] = { cat: String(f[iC] || '').trim(), depto: iD >= 0 ? String(f[iD] || '').trim() : '', nombre: iN >= 0 ? f[iN] : '', precio: iP >= 0 ? f[iP] : 0, publicado: String(f[iE] || '').trim().toUpperCase() === 'PUBLISHED' };
  });
  var ventas = {};
  if (tv) { var vS = peCol_(tv, ['SKU']), vP = peCol_(tv, ['PIEZAS']); if (vS >= 0 && vP >= 0) tv.filas.forEach(function (f) { var s = String(f[vS] || '').trim(); if (s) ventas[s] = (ventas[s] || 0) + (Number(f[vP]) || 0); }); }
  var stock = null;
  if (ti) { var sS = peCol_(ti, ['SKU']), sL = peCol_(ti, ['LIBRE']); if (sS >= 0 && sL >= 0) { stock = {}; ti.filas.forEach(function (f) { var s = String(f[sS] || '').trim(); if (s) stock[s] = Number(f[sL]) || 0; }); } }
  return { cat: cat, ventas: ventas, stock: stock, ventasOk: !!tv && Object.keys(ventas).length > 0 };
}

/** KAM por categoria (KAMS Departamentos) y comision por departamento (Comisiones). Todo por encabezado; si falta una hoja, esas columnas quedan vacias. */
function cmbLeerAux_() {
  var aux = { kams: {}, comision: {} };
  try {
    var tk = peTabla_('KAMS Departamentos');
    if (tk) {
      var iD = peCol_(tk, ['DEPARTAMENTO WALMART']), iC = peCol_(tk, ['CATEGORIA WALMART']), iG = peCol_(tk, ['GRUPO KAM CATEGORIA']);
      if (iD >= 0 && iC >= 0 && iG >= 0) tk.filas.forEach(function (f) {
        var g = normEnc_(f[iG]), c = normEnc_(f[iC]);
        if (!g || !c || g === 'REPUBLICAR' || g === 'NO ENVIAR') return;
        aux.kams[normEnc_(f[iD]) + '|' + c] = g;
        if (!aux.kams['|' + c]) aux.kams['|' + c] = g;
      });
    }
  } catch (e) {}
  try {
    var tc = peTabla_('Comisiones');
    if (tc) {
      var cC = peCol_(tc, ['CATEGORIA WALMART']), cN = peCol_(tc, ['COMISION NORMAL']);
      if (cC >= 0 && cN >= 0) tc.filas.forEach(function (f) { var k = normEnc_(f[cC]); var v = Number(f[cN]); if (k && !isNaN(v) && f[cN] !== '') aux.comision[k] = v; });
    }
  } catch (e) {}
  return aux;
}

/** Crea "Combos reglas" solo si no existe o esta vacia, con las categorias que mas venden. Nunca pisa lo que ella ya puso. */
function cmbReglasAsegurar_(d) {
  var h = peHojaAsegurar_(CMB_HOJA_REGLAS, CMB_ENC_REGLAS), m = ubicarColumnas_(h, CMB_ENC_REGLAS, 1);
  if (h.getLastRow() > 1) return false;
  var cats = cmbSemillas_(d.cat, d.ventas, CMB_OPC.semillas);
  if (!cats.length) return false;
  peAgregar_(h, CMB_ENC_REGLAS, cats.map(function (c) { return { 'ACTIVA': 'SI', 'CATEGORIA 1': c, 'CATEGORIA 2': '', 'CATEGORIA 3': '', 'PRODUCTOS': 3, 'NOTA': 'Sembrada con las categorias que mas venden. Cambiala, apagala (ACTIVA = NO) o agrega mas. Para mezclar categorias llena CATEGORIA 2 y 3.' }; }));
  return true;
}

/** 29-nov (ella: fotografia y videojuegos primero): reglas mixtas camara + lente y consola + control. Se agregan UNA sola vez (si ella las borra no vuelven) y solo si las categorias existen publicadas. */
var CMB_MIXTAS = [['Cámaras Digitales', 'Lentes de Cámara'], ['Consolas de videojuegos', 'Controles para consolas de videojuegos']];
function cmbReglasMixtasAsegurar_(d) {
  if (vdProp_('CMB_MIXTAS')) return false;
  var h = peHojaAsegurar_(CMB_HOJA_REGLAS, CMB_ENC_REGLAS);
  var hay = {}; cmbLeerReglas_().forEach(function (r) { hay[r.cats.map(normEnc_).join('|')] = true; });
  var existen = {}; Object.keys(d.cat).forEach(function (k) { if (d.cat[k].publicado) existen[normEnc_(d.cat[k].cat)] = true; });
  var filas = CMB_MIXTAS.filter(function (m) { return !hay[m.map(normEnc_).join('|')] && m.every(function (c) { return existen[normEnc_(c)]; }); })
    .map(function (m) { return { 'ACTIVA': 'SI', 'CATEGORIA 1': m[0], 'CATEGORIA 2': m[1], 'CATEGORIA 3': '', 'PRODUCTOS': 2, 'NOTA': 'Regla mixta agregada el 29-nov (fotografia / videojuegos primero). Apagala con ACTIVA = NO o borrala: no vuelve a agregarse.' }; });
  if (filas.length) peAgregar_(h, CMB_ENC_REGLAS, filas);
  vdSetProp_('CMB_MIXTAS', '1');
  return filas.length > 0;
}

function cmbLeerReglas_() {
  var t = peTabla_(CMB_HOJA_REGLAS); if (!t) return [];
  var a = peCol_(t, ['ACTIVA']), c1 = peCol_(t, ['CATEGORIA 1']), c2 = peCol_(t, ['CATEGORIA 2']), c3 = peCol_(t, ['CATEGORIA 3']), n = peCol_(t, ['PRODUCTOS']);
  if (a < 0 || c1 < 0) return [];
  return t.filas.map(function (f) {
    var cats = [c1, c2, c3].map(function (i) { return i >= 0 ? String(f[i] || '').trim() : ''; }).filter(Boolean);
    return { activa: cmbEsSi_(f[a]), cats: cats, n: n >= 0 ? f[n] : 3 };
  }).filter(function (r) { return r.cats.length; });
}

function cmbLeerPrevias_() {
  var t = peTabla_(CMB_HOJA_CAND); if (!t) return [];
  var ix = ['SKU 1', 'SKU 2', 'SKU 3', 'SKU 4'].map(function (e) { return peCol_(t, [e]); }), dI = peCol_(t, ['DECISION']), nI = peCol_(t, ['NOTA']);
  return t.filas.map(function (f) {
    var fila = { skus: ix.map(function (i) { return i >= 0 ? String(f[i] || '').trim() : ''; }).filter(Boolean), decision: dI >= 0 ? f[dI] : '', nota: nI >= 0 ? f[nI] : '', crudo: {} };
    CMB_ENC_CAND.forEach(function (e) { var i = peCol_(t, [e]); if (i >= 0) fila.crudo[e] = f[i]; });
    return fila;
  });
}

/** Menu: arma / actualiza "Combos candidatos" (conserva SI / NO y notas). 28-nov (ella): tambien corre sola en el ciclo de ventas (cmbProgramado_, `silencio` = true):
 *  sin ventanas, y solo reescribe la hoja si cambio la lista de combos (o si pasaron 24 h), para no mover filas mientras ella decide. */
function combosCandidatosActualizar(silencio) {
  silencio = silencio === true;
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(silencio ? VD_LOCK_MS : 60000)) { cmbAviso_(silencio, 'Combos', 'Otra corrida tiene el candado. Espera un minuto y vuelve a intentar.', silencio ? 'ok' : 'aviso'); return; }   // sola: el candado ocupado es normal, no ensucia Salud; la siguiente hora lo reintenta
  try {
    var d = cmbLeerDatos_();
    if (!d.ventasOk) { cmbAviso_(silencio, 'Combos', 'No hay datos en "Ventas 30 dias". Corre primero 📈 Ventas › Bajar ventas 30 dias.', 'aviso'); return; }
    var sembrada = cmbReglasAsegurar_(d);
    cmbReglasMixtasAsegurar_(d);
    var reglas = cmbLeerReglas_(), activas = reglas.filter(function (r) { return r.activa; });
    if (!activas.length) { cmbAviso_(silencio, 'Combos', 'No hay reglas activas en "Combos reglas" (ACTIVA = SI).', 'aviso'); return; }
    var nuevas = cmbOrdenar_(cmbEnriquecer_(cmbArmar_(reglas, d.cat, d.ventas, d.stock, CMB_OPC), d.cat, cmbLeerAux_()));
    var previas = cmbLeerPrevias_(), con = cmbConservar_(previas, nuevas);
    var nuevosN = cmbNuevos_(previas, nuevas).length;
    var firma = sha256_(CMB_ENC_CAND.join(',') + '#' + nuevas.map(function (f) { return cmbLlave_(f.skus); }).sort().join('|'));   // el encabezado entra en la firma: una columna nueva fuerza reescribir la hoja
    if (silencio && peTabla_(CMB_HOJA_CAND) && vdProp_('CMB_FIRMA') === firma && Date.now() - Number(vdProp_('CMB_ULT') || 0) < 24 * 3600000) return;   // misma lista de combos: no se toca la hoja
    var filas = nuevas.map(function (f) {
      var k = cmbLlave_(f.skus), x = con.dec[k] || {};
      if (x.deptoFinal) f.deptoFinal = x.deptoFinal;   // lo que ella cambio a mano se respeta
      if (x.catFinal) f.catFinal = x.catFinal;
      return cmbFila_(f, x.decision, x.nota);
    });
    con.huerfanas.forEach(function (p) {
      var c = p.crudo || {}, o = {};
      CMB_ENC_CAND.forEach(function (e) { o[e] = c[e] === undefined ? '' : c[e]; });
      o['NOTA'] = (/^Ya no sale en la lista nueva/.test(String(p.nota || '')) ? '' : String(p.nota || '').trim()) || 'Ya no sale en la lista nueva (sin ventas o sin stock); lo dejo porque ya lo habias decidido';
      filas.push(CMB_ENC_CAND.map(function (e) { return o[e]; }));
    });
    var h = peHojaAsegurar_(CMB_HOJA_CAND, CMB_ENC_CAND);
    reescribirHoja_(h, CMB_ENC_CAND, filas, { vacioOk: true, texto: ['SKU 1', 'SKU 2', 'SKU 3', 'SKU 4'] });
    logOk_(CMB_ETAPA, 'Combos candidatos: ' + nuevas.length + ' de ' + activas.length + ' regla(s)' + (con.huerfanas.length ? ', ' + con.huerfanas.length + ' ya decidido(s) conservado(s)' : '') + (sembrada ? '; reglas sembradas' : '') + (nuevosN && previas.length ? ' · ' + nuevosN + ' nuevo(s) por decidir' : '')); flushLog_();
    vdSetProp_('CMB_FIRMA', firma); vdSetProp_('CMB_ULT', String(Date.now()));
    cmbAviso_(silencio, 'Combos candidatos', [
      nuevas.length + ' combos candidatos en ' + activas.length + ' regla(s) (hoja Combos candidatos).',
      sembrada ? '• Se creó "Combos reglas" con las categorías que más venden: ajústala a tu gusto.' : '',
      '• Escribe SI o NO en DECISION. Lo que decidas se conserva al actualizar.',
      '• Luego corre 🧩 Combos › Pasar los SI a depurados.'
    ].filter(Boolean).join('\n\n'), 'ok');
  } catch (e) {
    logErr_(CMB_ETAPA, 'Combos candidatos: ' + String(e.message || e).split('\n')[0]); flushLog_();
    cmbAviso_(silencio, 'Combos', 'No se pudo armar: ' + String(e.message || e).split('\n')[0], 'error');
  } finally { try { lock.releaseLock(); } catch (e2) {} }
}

function cmbFila_(f, decision, nota) {
  var sk = f.skus.concat(['', '', '', '']).slice(0, 4), o = {
    'REGLA': f.regla, 'SKU 1': sk[0], 'SKU 2': sk[1], 'SKU 3': sk[2], 'SKU 4': sk[3], 'PRODUCTOS': f.productos, 'PIEZAS 30D': f.piezas.join(' / '),
    'ANCLA': f.ancla, 'MINIMO': f.minimo, 'STOCK MIN': f.stockMin, 'PRECIO SUMA': f.precio, 'DECISION': decision || '', 'NOTA': nota || '',
    'KAM': f.kam || '', 'DEPARTAMENTO ACTUAL': f.deptoActual || '', 'DEPARTAMENTO FINAL': f.deptoFinal || '', 'CATEGORIA FINAL': f.catFinal || '',
    'PIEZAS EN COMBO': f.nPiezas === undefined ? '' : f.nPiezas, 'VENTA 30D SUMA': f.ventaSuma === undefined ? '' : f.ventaSuma, 'COMISION %': f.comision === undefined ? '' : f.comision, 'NETO ESTIMADO': f.neto === undefined ? '' : f.neto
  };
  return CMB_ENC_CAND.map(function (e) { return o[e]; });
}

/** Menu: copia a "Combos depurados" solo los SI, listos para pegar en el site (un SKU por columna).
 *  28-nov (ella: "si a todo"): tambien corre sola en el ciclo de ventas (cmbProgramado_, `silencio` = true): sin ventanas y solo reescribe
 *  "Combos depurados" si cambio el conjunto de SI. Solo copia lo que ella marco SI; no publica nada en el site. */
function combosDepurar(silencio) {
  silencio = silencio === true;
  var lock = null;
  if (silencio) { lock = LockService.getScriptLock(); if (!lock.tryLock(VD_LOCK_MS)) return; }
  try {
    var t = peTabla_(CMB_HOJA_CAND);
    if (!t) { if (!silencio) dlgInfo_('Combos', 'Primero corre 🧩 Combos › Armar / actualizar candidatos.', 'aviso'); return; }
    var c = {}; CMB_ENC_CAND.forEach(function (e) { c[e] = peCol_(t, [e]); });
    if (c['DECISION'] < 0) { cmbAviso_(silencio, 'Combos', 'En "Combos candidatos" falta la columna DECISION.', 'error'); return; }
    var filas = [];
    t.filas.forEach(function (f) {
      if (!cmbEsSi_(f[c['DECISION']])) return;
      var g = function (e) { return c[e] >= 0 ? f[c[e]] : ''; };
      filas.push([g('SKU 1'), g('SKU 2'), g('SKU 3'), g('SKU 4'), g('PRODUCTOS'), g('PRECIO SUMA'), g('ANCLA'), g('MINIMO'), g('REGLA'), g('KAM'), g('DEPARTAMENTO FINAL'), g('CATEGORIA FINAL')]);
    });
    var firmaD = sha256_(CMB_ENC_DEP.join(',') + '#' + JSON.stringify(filas));
    if (silencio && peTabla_(CMB_HOJA_DEP) && vdProp_('CMB_DEP_FIRMA') === firmaD) return;   // mismos SI: no se toca la hoja
    var h = peHojaAsegurar_(CMB_HOJA_DEP, CMB_ENC_DEP);
    reescribirHoja_(h, CMB_ENC_DEP, filas, { vacioOk: true, texto: ['SKU 1', 'SKU 2', 'SKU 3', 'SKU 4'] });
    vdSetProp_('CMB_DEP_FIRMA', firmaD);
    logOk_(CMB_ETAPA, 'Combos depurados: ' + filas.length + ' con SI' + (silencio ? ' (automatico)' : '')); flushLog_();
    cmbAviso_(silencio, 'Combos depurados', filas.length ? filas.length + ' combo(s) con SI pasaron a "Combos depurados": copia las columnas SKU 1, SKU 2, SKU 3 (y SKU 4) y pégalas en la pestaña de combos del site.' : 'Aún no hay ningún SI en DECISION de "Combos candidatos".', filas.length || silencio ? 'ok' : 'aviso');   // sola: aun sin SI no es un aviso (no ensucia Salud)
  } catch (e) {
    logErr_(CMB_ETAPA, 'Combos depurados: ' + String(e.message || e).split('\n')[0]); flushLog_();
    cmbAviso_(silencio, 'Combos', 'No se pudo: ' + String(e.message || e).split('\n')[0], 'error');
  } finally { if (lock) { try { lock.releaseLock(); } catch (e2) {} } }
}

/** Ciclo de ventas (VentaDiaria.gs): analiza los combos solo, sin ventanas. Lo nuevo aparece en "Combos candidatos" con DECISION vacia; no decide ni publica nada. */
function cmbProgramado_() {
  try { combosCandidatosActualizar(true); combosDepurar(true); }
  catch (e) { avisoDia_('cmb-error', 'ERROR', CMB_ETAPA, 'Combos: ' + String(e.message || e).split('\n')[0].substring(0, 200)); }
  finally { try { flushLog_(); } catch (x) {} }
}
