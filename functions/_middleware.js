// PIN de entrada de Site Sheet (site-sheet.pages.dev).
// Corre en Cloudflare Pages Functions ANTES de servir cualquier archivo de docs/.
//
// - El PIN vive en Cloudflare como secreto APP_PIN (lo pone 6-PIN.bat). NUNCA va en este archivo ni en el repo.
// - Sin PIN puesto la pagina queda CERRADA (503): nunca abierta por error.
// - PIN correcto -> galleta firmada (HMAC con el PIN) por 30 dias. Si cambias el PIN, todas las galletas viejas dejan de servir.
// - 5 intentos fallidos por direccion IP -> espera de 15 minutos (en memoria del servidor: freno razonable, no es una boveda).
// - Rutas abiertas a proposito (no tienen datos privados):
//     /version.txt   para comprobar que se publico lo ultimo
//     /ext/*         extension de Chrome y actualizador de las PC (las bajan sin PIN; no llevan ninguna clave)
const GALLETA = 'ss_pin';
const DIAS = 30;
const MAX_INTENTOS = 5;
const ESPERA_MS = 15 * 60 * 1000;
const intentos = new Map(); // ip -> { n, hasta }

const enc = new TextEncoder();

function hex(buf) {
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
}
async function firma(pin, texto) {
  const k = await crypto.subtle.importKey('raw', enc.encode('site-sheet|' + pin), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', k, enc.encode(texto)));
}
// Comparacion en tiempo constante (mismo largo, sin cortar al primer error).
function iguales(a, b) {
  a = String(a); b = String(b);
  let d = a.length ^ b.length;
  const n = Math.max(a.length, b.length);
  for (let i = 0; i < n; i++) d |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return d === 0;
}
function leeGalleta(req, nombre) {
  const c = req.headers.get('Cookie') || '';
  for (const parte of c.split(';')) {
    const i = parte.indexOf('=');
    if (i > 0 && parte.slice(0, i).trim() === nombre) return parte.slice(i + 1).trim();
  }
  return '';
}
async function galletaValida(req, pin) {
  const v = leeGalleta(req, GALLETA);
  const i = v.indexOf('.');
  if (i < 1) return false;
  const exp = v.slice(0, i);
  if (!/^\d{10,13}$/.test(exp) || Number(exp) < Date.now()) return false;
  return iguales(v.slice(i + 1), await firma(pin, exp));
}

const CSS = `
:root{color-scheme:dark}
*{box-sizing:border-box}
html,body{margin:0;height:100%}
body{background:#050b14;color:#d7e6f5;font:16px/1.5 "Helvetica Neue",Helvetica,Arial,sans-serif;display:grid;place-items:center;padding:16px}
main{width:100%;max-width:340px}
h1{font-size:20px;font-weight:600;margin:0 0 4px;letter-spacing:.2px}
p{margin:0 0 18px;color:#7f98b3;font-size:14px}
input{width:100%;font:inherit;font-size:22px;letter-spacing:.35em;text-align:center;padding:12px;border-radius:8px;border:1px solid #1f3a57;background:#0a1626;color:#e8f4ff}
input:focus-visible,button:focus-visible{outline:2px solid #22d3ee;outline-offset:2px}
button{width:100%;margin-top:12px;font:inherit;font-weight:600;padding:12px;border-radius:8px;border:0;background:#22d3ee;color:#04202b;cursor:pointer}
.err{margin-top:12px;color:#ff8a8a;font-size:14px;min-height:20px}
`;

function pagina(titulo, msg, { form = false, error = '', status = 200 } = {}) {
  const cuerpo = form
    ? `<form method="POST" action="/__pin" autocomplete="off">
         <input name="pin" type="password" inputmode="numeric" autocomplete="current-password" maxlength="32" autofocus required aria-label="PIN">
         <button type="submit">Entrar</button>
         <div class="err" role="alert">${error}</div>
       </form>`
    : '';
  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>Site Sheet</title><style>${CSS}</style></head><body><main>
<h1>${titulo}</h1><p>${msg}</p>${cuerpo}</main></body></html>`;
  return new Response(html, {
    status,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' }
  });
}

function abierta(path) {
  return path === '/version.txt' || path === '/ext' || path.startsWith('/ext/');
}

export async function onRequest(context) {
  const { request, env, next } = context;
  const url = new URL(request.url);
  const path = url.pathname;

  if (abierta(path)) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, HEAD', 'Access-Control-Max-Age': '86400' } });
    }
    const r = await next();
    const h = new Headers(r.headers);
    h.set('Access-Control-Allow-Origin', '*');
    h.set('Cache-Control', 'no-store');
    return new Response(r.body, { status: r.status, statusText: r.statusText, headers: h });
  }

  const pin = String(env.APP_PIN || '').trim();
  if (!pin) {
    return pagina('Falta el PIN', 'Esta pagina esta cerrada hasta que se ponga un PIN (6-PIN.bat).', { status: 503 });
  }

  // Entrada del formulario
  if (path === '/__pin' && request.method === 'POST') {
    const ip = request.headers.get('CF-Connecting-IP') || 'x';
    const ahora = Date.now();
    const est = intentos.get(ip);
    if (est && est.n >= MAX_INTENTOS && est.hasta > ahora) {
      const min = Math.ceil((est.hasta - ahora) / 60000);
      return pagina('Site Sheet', 'Demasiados intentos.', { form: true, error: `Espera ${min} min y vuelve a intentar.`, status: 429 });
    }
    let dado = '';
    try { dado = String((await request.formData()).get('pin') || '').trim(); } catch (e) { dado = ''; }
    if (dado && iguales(dado, pin)) {
      intentos.delete(ip);
      const exp = String(ahora + DIAS * 86400000);
      const valor = exp + '.' + await firma(pin, exp);
      return new Response(null, {
        status: 303,
        headers: {
          Location: '/',
          'Set-Cookie': `${GALLETA}=${valor}; Path=/; Max-Age=${DIAS * 86400}; HttpOnly; Secure; SameSite=Lax`,
          'Cache-Control': 'no-store'
        }
      });
    }
    const n = ((est && est.hasta > ahora) ? est.n : 0) + 1;
    intentos.set(ip, { n, hasta: ahora + ESPERA_MS });
    if (intentos.size > 500) { for (const [k, v] of intentos) if (v.hasta < ahora) intentos.delete(k); }
    return pagina('Site Sheet', 'Escribe el PIN para entrar.', { form: true, error: n >= MAX_INTENTOS ? 'PIN incorrecto. Espera 15 min.' : 'PIN incorrecto.', status: 401 });
  }

  if (await galletaValida(request, pin)) {
    const r = await next();
    const h = new Headers(r.headers);
    h.set('Cache-Control', 'no-store');
    h.set('X-Robots-Tag', 'noindex');
    return new Response(r.body, { status: r.status, statusText: r.statusText, headers: h });
  }

  // Sin galleta: pagina del PIN para quien navega; 401 seco para cualquier otra cosa (datos, scripts).
  const quiereHtml = request.method === 'GET' && (request.headers.get('Accept') || '').includes('text/html');
  if (quiereHtml) return pagina('Site Sheet', 'Escribe el PIN para entrar.', { form: true, status: 401 });
  return new Response('PIN requerido', { status: 401, headers: { 'Cache-Control': 'no-store' } });
}
