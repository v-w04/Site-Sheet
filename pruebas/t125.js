// t125: guias por PESO y TAMANO (28-nov, ella): con la medida de UNA pieza x la cantidad se calcula cuantas guias hacen falta; si son mas de una, no sale sola.
// Limites en la hoja "Reglas de envio" (nivel 1 = 20 kg y caja 45x45x45 cm; nivel 2 = 30 kg y 150,000 cm3). Nada real.
const fs = require('fs'), vm = require('vm'), path = require('path');
let ok = 0, bad = 0; const t = (c, m) => { c ? ok++ : (bad++, console.log('FALLA', m)); };
const dir = path.join(__dirname, '..');
const ga = fs.readFileSync(path.join(dir, 'extension-cookie', 'autoguias.js'), 'utf8');
// ---- planGuias (esta dentro de gaEnPagina porque executeScript serializa la funcion: se extrae por sus marcas)
const m = /\/\/ <planGuias>([\s\S]*?)\/\/ <\/planGuias>/.exec(ga);
t(!!m, 'planGuias tiene sus marcas en autoguias.js');
const plan = new Function(m[1] + '; return planGuias;')();
const N1 = { pesoMax: 20, ladoMax: 45, volMax: 0 }, N2 = { pesoMax: 30, ladoMax: 0, volMax: 150000 };
let r = plan({ L: 40, W: 28, H: 6, KG: 3 }, 10, N1);   // 10 laptops de 3 kg: 6 por peso, 7 por tamano -> 6 por guia
t(r && r.guias === 2 && r.porGuia === 5 && /peso/.test(r.motivo), 'nivel 1: 10 laptops de 3 kg = 2 guias de 5 (manda el peso): ' + JSON.stringify(r));
r = plan({ L: 40, W: 10, H: 30, KG: 5 }, 10, N1);   // pantalla 40x10x30, 5 kg: 4 por peso; por tamano 1*4*1 = 4
t(r && r.guias === 3 && r.porGuia === 4, 'nivel 1: 10 pantallas de 5 kg y 40x10x30 = 3 guias de hasta 4 (repartidas 4,3,3): ' + JSON.stringify(r));
r = plan({ L: 40, W: 10, H: 30, KG: 1 }, 10, N1);   // liviana: manda el tamano (4 por caja)
t(r && r.guias === 3 && /tamano/.test(r.motivo), 'nivel 1: si pesa poco, manda el tamano de la caja: ' + JSON.stringify(r));
r = plan({ L: 100, W: 60, H: 12, KG: 8 }, 3, N1);   // una pieza ya no cabe en 45 cm: una guia por pieza
t(r && r.guias === 3 && r.porGuia === 1 && /ya excede/.test(r.motivo), 'una pieza que ya excede el limite: una guia por pieza: ' + JSON.stringify(r));
r = plan({ L: 40, W: 28, H: 6, KG: 3 }, 1, N1);
t(r && r.guias === 1, 'una sola pieza: una guia (no se detiene)');
r = plan({ L: 40, W: 28, H: 6, KG: 3 }, 10, N2);
t(r && r.guias === 1 && r.porGuia === 10, 'nivel 2: las mismas 10 laptops caben en una guia (30 kg y 150,000 cm3): ' + JSON.stringify(r));
r = plan({ L: 50, W: 40, H: 30, KG: 12 }, 4, N2);   // 60,000 cm3 y 12 kg: 2 por guia (peso 2, volumen 2)
t(r && r.guias === 2 && r.porGuia === 2, 'nivel 2: 4 bocinas grandes = 2 guias de 2: ' + JSON.stringify(r));
t(plan({ L: 0, W: 10, H: 10, KG: 1 }, 5, N1) === null && plan({ L: 10, W: 10, H: 10, KG: 1 }, 0, N1) === null && plan({ L: 10, W: 10, H: 10, KG: 1 }, 5, { pesoMax: 0, ladoMax: 0, volMax: 0 }) === null, 'sin medidas, sin piezas o sin limites: no calcula (no inventa)');

// ---- donde se usa dentro de gaEnPagina
t(/lista\.reglasEnvio/.test(ga) && /reglas\.nivel = 1; reglas\.pesoMax = 20; reglas\.ladoMax = 45/.test(ga), 'usa lista.reglasEnvio y, si no llegan, el nivel 1');
const iSin = ga.indexOf("salta('sin medidas', po)"), iPlan = ga.indexOf('planGuias(u, nG, reglas)'), iYa = ga.indexOf("salta('ya se intento hoy");
t(iSin > 0 && iPlan > iSin && iYa > iPlan, 'el calculo va despues de leer las medidas y antes de comprar');
t(/!row\.classList\.contains\('canc-ok'\)[\s\S]{0,400}nG >= 2/.test(ga) && /lineas\.length === 1/.test(ga.slice(iPlan - 700, iPlan)), 'solo pedidos NO cancelados, de una linea y 2 o mas piezas');
t(/R\.grandes\.push\(\{ po, sku[^}]*guias: pl\.guias, porGuia: pl\.porGuia, motivo/.test(ga), 'lo reporta al Sheet como grande con guias, porGuia y motivo');

// ---- Sheet: GuiasGrandes.gs
const ctx = { console, Number, String, Object, Array, Math, isFinite, RegExp, JSON, Date }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(dir, 'apps-script', 'GuiasGrandes.gs'), 'utf8'), ctx);
const R = c => vm.runInContext(c, ctx);
t(R("ggPlanTexto_(10, 5, 2, 'peso')") === '5 guias de 2 piezas (peso)' && R("ggPlanTexto_(10, 3, 4, '')") === '3 guias de hasta 4 piezas' && R("ggPlanTexto_(3, 3, 1, '')") === '3 guias de 1 pieza' && R("ggPlanTexto_(5, 1, 5, '')") === '', 'ggPlanTexto_: texto del plan');
ctx.G = [
  { po: '609133311228293', sku: 'HP-1', producto: 'P', piezas: 10, guias: 3, porGuia: 4, motivo: 'peso: 3 kg\ncada una' },
  { po: '609133311228294', sku: 'X', producto: 'P', piezas: 4 },                        // pocas piezas y sin guias: no entra
  { po: '609133311228295', sku: 'Y', producto: 'P', piezas: 3, guias: 3, porGuia: 1, motivo: 'ya excede' },   // pocas piezas pero varias guias por tamano: entra
  { po: '609133311228296', sku: 'Z', producto: 'P', piezas: 8 },                        // mas de 5 piezas: entra como antes
  { po: '609133311228297', sku: 'W', producto: 'P', piezas: 3, guias: 9999, porGuia: 1 },   // numeros absurdos: no entra
  { po: 'abc', sku: 'V', piezas: 20, guias: 2, porGuia: 10 }
];
const l = R('ggLimpiar_(G, GG_MAX_PIEZAS, {})');
t(l.length === 3 && l[0].plan === '3 guias de hasta 4 piezas (peso: 3 kg cada una)' && l[1].po === '609133311228295' && /1 pieza/.test(l[1].plan) && l[2].plan === '', 'ggLimpiar_: entra por piezas o por varias guias; limpia saltos de linea y numeros raros: ' + JSON.stringify(l.map(x => [x.po, x.plan])));
t(R("ggLimpiar_(G, GG_MAX_PIEZAS, {'609133311228293': true})").every(x => x.po !== '609133311228293'), 'ggLimpiar_: no repite un pedido que ya esta en la hoja');
t(/5 guias de 2 piezas/.test(R("ggQueHacer_('POR HACER', 10, '5 guias de 2 piezas')")) && /Genera las guias en Seller Center \(10 piezas/.test(R("ggQueHacer_('POR HACER', 10)")), 'QUE HACER dice el plan; sin plan queda el texto de antes');
const s1 = R("ggSiguiente_('POR ENVIAR', false, 10, '5 guias de 2 piezas')");
t(s1 && s1.estado === 'POR HACER' && /5 guias de 2 piezas/.test(s1.texto), 'si quitas la casilla, QUE HACER vuelve a decir el plan');
t(R("GG_ENC.indexOf('GUIAS NECESARIAS') > 0"), 'GG_ENC trae la columna GUIAS NECESARIAS (la escribe el script)');
// reglas
const base = [{ NIVEL: 1, ACTIVO: 'SI', 'PESO MAX KG': 20, 'LADO MAX CM': 45, 'VOLUMEN MAX CM3': '' }, { NIVEL: 2, ACTIVO: 'NO', 'PESO MAX KG': 30, 'LADO MAX CM': '', 'VOLUMEN MAX CM3': 150000 }];
ctx.F = base; let rr = R('ggReglasLeer_(F)');
t(rr.nivel === 1 && rr.pesoMax === 20 && rr.ladoMax === 45 && rr.volMax === 0, 'nivel 1 activo: 20 kg y 45 cm: ' + JSON.stringify(rr));
ctx.F = [Object.assign({}, base[0], { ACTIVO: 'NO' }), Object.assign({}, base[1], { ACTIVO: 'Sí' })]; rr = R('ggReglasLeer_(F)');
t(rr.nivel === 2 && rr.pesoMax === 30 && rr.ladoMax === 0 && rr.volMax === 150000, 'ella pone SI en el nivel 2: 30 kg y 150,000 cm3: ' + JSON.stringify(rr));
ctx.F = [Object.assign({}, base[0], { ACTIVO: 'NO' }), base[1]]; rr = R('ggReglasLeer_(F)');
t(rr.base === true && rr.pesoMax === 20, 'ningun SI: nivel base (nunca sin regla)');
ctx.F = [{ NIVEL: 1, ACTIVO: 'SI', 'PESO MAX KG': 'x', 'LADO MAX CM': '', 'VOLUMEN MAX CM3': '' }]; rr = R('ggReglasLeer_(F)');
t(rr.base === true && rr.pesoMax === 20 && rr.ladoMax === 45, 'limites ilegibles: nivel base');
rr = R('ggReglas_()');   // sin hojas (contexto vacio): no truena y entrega el nivel base
t(rr.base === true && rr.pesoMax === 20 && rr.ladoMax === 45, 'ggReglas_ sin hoja o con error: nivel base');
const src = n => fs.readFileSync(path.join(dir, 'apps-script', n), 'utf8');
t(/\['Reglas de envio',\s+'WALMART'/.test(src('Organizar.gs')) && /'Guias grandes', 'Reglas de envio', 'Topes por producto'\]/.test(src('Organizar.gs')), 'Reglas de envio registrada en el indice y como hoja que ella llena');
t(/reglasEnvio: ggReglas_\(\)/.test(src('GuiasAuto.gs')), 'guias_lista manda reglasEnvio');
console.log(bad ? 'FALLAN ' + bad : 't125 ok ' + ok); process.exit(bad ? 1 : 0);
