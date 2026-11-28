// Piezas que comparten el panel (popup.js) y la ventana de detalle (detalle.js): los nueve procesos, "hace X" y que hacer cuando uno esta en rojo.
function hace(ms) {
  const d = Date.now() - ms;
  if (d < 45000) return 'ahora';
  if (d < 3600000) return Math.max(1, Math.round(d / 60000)) + ' min';
  const f = new Date(ms), hoy = new Date();
  const hh = f.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
  return f.toDateString() === hoy.toDateString() ? hh : f.toLocaleDateString('es-MX', { day: '2-digit', month: '2-digit' }) + ' ' + hh;
}

// [id, nombre corto, clave en storage, texto si no hay dato, nombre largo (detalle)]
const CUADROS = [
  ['e', 'Cookie', 'estado', 'Sin envios todavia', 'Cookie del site'],
  ['od', 'Odoo', 'estadoOdoo', 'Sin envios todavia', 'Odoo'],
  ['ca', 'Cancelar site', 'estadoCancel', 'Sin revisar todavia', 'Cancelar en el site'],
  ['sc', 'Seller Center', 'estadoSC', 'Sin leer todavia', 'Seller Center'],
  ['wm', 'Cancelar WM', 'estadoWM', 'Sin revisar todavia', 'Cancelar en Walmart (precio erroneo)'],
  ['rq', 'Rastreo', 'estadoRQ', 'Sin consultar todavia', 'Rastreo de guias (Paqueteria Dedicada Walmart / FedEx)'],
  ['tu', 'Turno', 'estadoTurno', 'Sin preguntar todavia', 'Turno (varias computadoras)'],
  ['gu', 'Guías', 'estadoGA', 'Sin probar todavia', 'Guias automaticas'],
  ['sb', 'Subida', 'estadoSB', 'Sin subidas todavia', 'Subida de precios y killers a Walmart']
];

// Que tiene que hacer ella cuando un cuadro esta en rojo (solo lo que pide una accion suya; lo que se reintenta solo no sale aqui).
function accionDe(id, est) {
  const t = String(est.texto || '');
  if (id === 'e') return 'Entra al site y toca "Cookie"';
  if (id === 'od') return /sesion/i.test(t) ? 'Abre Odoo en Chrome y entra con tu usuario' : 'Odoo: ' + t;
  if (id === 'sc') return /sesi|2fa|inicia/i.test(t) ? 'Entra a Seller Center (sesion vencida)' : null;
  if (id === 'wm') return 'Cancelar en Walmart: ' + t;
  if (id === 'ca') return 'Cancelar en el site: ' + t;
  if (id === 'rq') return /verificacion/i.test(t) ? 'La paqueteria pidio verificacion: abre una guia a mano' : null;   // las fallas pasajeras se reintentan solas
  if (id === 'gu') return /sesion/i.test(t) ? 'Guias: entra a Walmart en el site (sin sesion)' : null;
  if (id === 'sb') return /sesion/i.test(t) ? 'Subida: entra a Seller Center (sesion vencida) y vuelve a pulsar' : 'Subida a Walmart: ' + t;
  return null;
}
