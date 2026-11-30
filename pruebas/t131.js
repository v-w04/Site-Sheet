// t131 (29-nov): site-sheet.pages.dev con PIN (functions/_middleware.js) y canal de la extension en docs/ext (repo privado)
const fs = require('fs'), path = require('path'), vm = require('vm');
const raiz = path.join(__dirname, '..');
let ok = 0, mal = 0;
const t = (c, m) => { if (c) ok++; else { mal++; console.log('FALLA ' + m); } };
(async () => {
  const src = fs.readFileSync(path.join(raiz, 'functions', '_middleware.js'), 'utf8');
  t(!/APP_PIN\s*[:=]\s*['"][^'"]+['"]/.test(src), 'el PIN no esta escrito en el codigo');
  const ctx = { crypto: globalThis.crypto, Request, Response, Headers, URL, TextEncoder, Date, Map, Math, Number, String, Array, Promise };
  vm.createContext(ctx);
  vm.runInContext(src.replace('export async function onRequest', 'async function onRequest') + ';this.onRequest=onRequest', ctx);
  const next = async () => new Response('contenido', { status: 200 });
  const call = (p, { method = 'GET', headers = {}, body, pin = '12345678', ip = '1.1.1.1', sinPin = false } = {}) =>
    ctx.onRequest({ request: new Request('https://s.pages.dev' + p, { method, headers: { 'CF-Connecting-IP': ip, ...headers }, body }), env: sinPin ? {} : { APP_PIN: pin }, next });
  let r = await call('/', { sinPin: true }); t(r.status === 503, 'sin PIN puesto: cerrada (503)');
  r = await call('/config.js', { sinPin: true }); t(r.status === 503, 'sin PIN puesto: ni los datos salen');
  r = await call('/version.txt', { sinPin: true }); t(r.status === 200, '/version.txt siempre abierto');
  r = await call('/ext/paquete.zip', { sinPin: true }); t(r.status === 200 && r.headers.get('access-control-allow-origin') === '*', '/ext abierto con CORS (la extension lo baja sin PIN)');
  r = await call('/ext/x', { method: 'OPTIONS' }); t(r.status === 204, '/ext responde OPTIONS');
  r = await call('/', { headers: { Accept: 'text/html' } }); t(r.status === 401 && (await r.text()).includes('<form'), 'sin galleta: formulario del PIN');
  r = await call('/config.js'); t(r.status === 401, 'sin galleta: datos 401');
  const post = (pin, ip) => call('/__pin', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'pin=' + pin, ip });
  r = await post('0000', '2.2.2.2'); t(r.status === 401, 'PIN malo: 401');
  r = await post('12345678', '3.3.3.3'); t(r.status === 303, 'PIN bueno: entra');
  const sc = r.headers.get('set-cookie') || ''; t(/HttpOnly/.test(sc) && /Secure/.test(sc) && /SameSite=Lax/.test(sc) && /Max-Age=2592000/.test(sc), 'galleta HttpOnly+Secure+SameSite, 30 dias');
  const ga = sc.split(';')[0];
  r = await call('/config.js', { headers: { Cookie: ga } }); t(r.status === 200, 'galleta buena: pasa');
  r = await call('/config.js', { headers: { Cookie: ga }, pin: '87654321' }); t(r.status === 401, 'cambiar el PIN tira las galletas viejas');
  const [nom, val] = ga.split('='), [exp, fi] = val.split('.');
  r = await call('/config.js', { headers: { Cookie: nom + '=' + (Number(exp) + 99999) + '.' + fi } }); t(r.status === 401, 'galleta alterada: 401');
  r = await call('/config.js', { headers: { Cookie: nom + '=1000000000000.' + fi } }); t(r.status === 401, 'galleta vencida: 401');
  let u; for (let i = 0; i < 5; i++) u = await post('x' + i, '9.9.9.9');
  r = await post('12345678', '9.9.9.9'); t(r.status === 429, '5 fallos: bloqueo de 15 min aunque el PIN sea bueno');
  r = await post('x', '8.8.8.8'); t(r.status === 401, 'otra IP no queda bloqueada');

  // docs/ext
  const dext = path.join(raiz, 'docs', 'ext');
  const ver = JSON.parse(fs.readFileSync(path.join(raiz, 'extension-cookie', 'manifest.json'), 'utf8')).version;
  t(JSON.parse(fs.readFileSync(path.join(dext, 'extension-cookie', 'manifest.json'), 'utf8')).version === ver, 'docs/ext tiene el manifest vigente (' + ver + ')');
  for (const f of ['paquete.zip', 'extension-cookie-' + ver + '.zip']) {
    const b = fs.readFileSync(path.join(dext, f));
    t(b.readUInt32LE(0) === 0x04034b50 && b.includes(Buffer.from([0x50, 0x4b, 0x05, 0x06])), f + ' es un zip');
  }
  const paq = fs.readFileSync(path.join(dext, 'paquete.zip'));
  t(paq.includes('Site-Sheet-main/extension-cookie/manifest.json') && paq.includes('Site-Sheet-main/5-DELL.bat') && paq.includes('Site-Sheet-main/logo-animado.js'), 'paquete.zip trae lo que 5-DELL busca');
  t(!paq.includes('apps-script/') && !paq.includes('.clasp'), 'paquete.zip no lleva apps-script ni .clasp');
  t(fs.existsSync(path.join(dext, '5-DELL.bat')) && fs.existsSync(path.join(dext, '7-AUTOENCENDIDO.bat')), 'docs/ext tiene 5-DELL y 7-AUTOENCENDIDO');
  const dell = fs.readFileSync(path.join(raiz, '5-DELL.bat'), 'utf8');
  t(dell.includes('SS_URL=https://site-sheet.pages.dev/ext/paquete.zip') && !/codeload\.github|raw\.githubusercontent/.test(dell), '5-DELL baja de site-sheet.pages.dev/ext (no de GitHub)');
  const sub = fs.readFileSync(path.join(raiz, '5-SUBIR-TODO.bat'), 'utf8');
  t(sub.includes('_ext_a_docs.js'), '5-SUBIR-TODO deja docs/ext al dia antes de subir');
  console.log('t131: ' + ok + ' ok' + (mal ? ', ' + mal + ' FALLAN' : ''));
  process.exit(mal ? 1 : 0);
})();
