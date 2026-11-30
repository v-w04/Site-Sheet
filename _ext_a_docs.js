// Publica la extension y los actualizadores en docs/ext/ para que site-sheet.pages.dev los sirva SIN PIN
// (la extension y las PC los bajan de ahi; asi el repo de GitHub puede ser privado).
// Lo corre 5-SUBIR-TODO.bat antes de subir. Solo Node, sin paquetes. Deterministico: si nada cambio, no toca ningun archivo.
//
// Sale en docs/ext/:
//   extension-cookie/manifest.json       la version vigente (la extension compara contra esta)
//   extension-cookie-<version>.zip       la extension (boton "Descargar" de Configuracion)
//   paquete.zip                          lo que baja 5-DELL.bat (extension-cookie/, logo-animado.js, 5-DELL.bat, 7-AUTOENCENDIDO.bat)
//   5-DELL.bat, 7-AUTOENCENDIDO.bat      botones de Configuracion
// NO lleva nada de apps-script/ ni credenciales.
'use strict';
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const RAIZ = __dirname;
const EXT = path.join(RAIZ, 'extension-cookie');
const SALIDA = path.join(RAIZ, 'docs', 'ext');

const TABLA = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(buf) { let c = 0xFFFFFFFF; for (let i = 0; i < buf.length; i++) c = TABLA[(c ^ buf[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }

// zip minimo (deflate), fecha fija 2026-01-01 para que dos corridas den los mismos bytes
function zip(entradas) {
  const DOS_TIME = 0, DOS_DATE = ((2026 - 1980) << 9) | (1 << 5) | 1;
  const partes = [], central = [];
  let pos = 0;
  for (const { nombre, datos } of entradas) {
    const nom = Buffer.from(nombre, 'utf8');
    const def = zlib.deflateRawSync(datos, { level: 9 });
    const usaDef = def.length < datos.length;
    const cuerpo = usaDef ? def : datos;
    const crc = crc32(datos);
    const loc = Buffer.alloc(30);
    loc.writeUInt32LE(0x04034b50, 0); loc.writeUInt16LE(20, 4); loc.writeUInt16LE(0x0800, 6);
    loc.writeUInt16LE(usaDef ? 8 : 0, 8); loc.writeUInt16LE(DOS_TIME, 10); loc.writeUInt16LE(DOS_DATE, 12);
    loc.writeUInt32LE(crc, 14); loc.writeUInt32LE(cuerpo.length, 18); loc.writeUInt32LE(datos.length, 22);
    loc.writeUInt16LE(nom.length, 26); loc.writeUInt16LE(0, 28);
    partes.push(loc, nom, cuerpo);
    const cen = Buffer.alloc(46);
    cen.writeUInt32LE(0x02014b50, 0); cen.writeUInt16LE(20, 4); cen.writeUInt16LE(20, 6); cen.writeUInt16LE(0x0800, 8);
    cen.writeUInt16LE(usaDef ? 8 : 0, 10); cen.writeUInt16LE(DOS_TIME, 12); cen.writeUInt16LE(DOS_DATE, 14);
    cen.writeUInt32LE(crc, 16); cen.writeUInt32LE(cuerpo.length, 20); cen.writeUInt32LE(datos.length, 24);
    cen.writeUInt16LE(nom.length, 28); cen.writeUInt32LE(pos, 42);
    central.push(cen, nom);
    pos += loc.length + nom.length + cuerpo.length;
  }
  const cd = Buffer.concat(central);
  const fin = Buffer.alloc(22);
  fin.writeUInt32LE(0x06054b50, 0); fin.writeUInt16LE(entradas.length, 8); fin.writeUInt16LE(entradas.length, 10);
  fin.writeUInt32LE(cd.length, 12); fin.writeUInt32LE(pos, 16);
  return Buffer.concat([...partes, cd, fin]);
}

function escribeSiCambio(ruta, datos) {
  fs.mkdirSync(path.dirname(ruta), { recursive: true });
  if (fs.existsSync(ruta) && fs.readFileSync(ruta).equals(datos)) return false;
  fs.writeFileSync(ruta, datos);
  return true;
}

function main() {
  if (!fs.existsSync(path.join(EXT, 'manifest.json'))) { console.log('sin extension-cookie/manifest.json: nada que publicar'); return 0; }
  const manifest = fs.readFileSync(path.join(EXT, 'manifest.json'));
  const version = String(JSON.parse(manifest.toString('utf8')).version || '');
  if (!/^\d+\.\d+\.\d+$/.test(version)) { console.error('version rara en manifest.json: ' + version); return 1; }

  const archivos = fs.readdirSync(EXT).filter(f => fs.statSync(path.join(EXT, f)).isFile()).sort();
  const deExt = archivos.map(f => ({ nombre: f, datos: fs.readFileSync(path.join(EXT, f)) }));
  const sueltos = ['logo-animado.js', '5-DELL.bat', '7-AUTOENCENDIDO.bat'].filter(f => fs.existsSync(path.join(RAIZ, f)));

  let cambios = 0;
  const w = (ruta, datos) => { if (escribeSiCambio(ruta, datos)) cambios++; };

  w(path.join(SALIDA, 'extension-cookie', 'manifest.json'), manifest);
  w(path.join(SALIDA, 'extension-cookie-' + version + '.zip'), zip(deExt));
  const paquete = [
    ...deExt.map(e => ({ nombre: 'Site-Sheet-main/extension-cookie/' + e.nombre, datos: e.datos })),
    ...sueltos.map(f => ({ nombre: 'Site-Sheet-main/' + f, datos: fs.readFileSync(path.join(RAIZ, f)) }))
  ];
  w(path.join(SALIDA, 'paquete.zip'), zip(paquete));
  for (const f of ['5-DELL.bat', '7-AUTOENCENDIDO.bat']) if (sueltos.includes(f)) w(path.join(SALIDA, f), fs.readFileSync(path.join(RAIZ, f)));

  // zips de versiones anteriores: ya no sirven (la extension solo baja la vigente)
  for (const f of fs.readdirSync(SALIDA)) {
    if (/^extension-cookie-\d+\.\d+\.\d+\.zip$/.test(f) && f !== 'extension-cookie-' + version + '.zip') { try { fs.unlinkSync(path.join(SALIDA, f)); cambios++; } catch (e) { console.log('no pude quitar ' + f + ' (' + e.code + '): se queda'); } }
  }
  console.log(cambios ? 'docs/ext al dia: extension v' + version + ' (' + cambios + ' archivo(s) cambiaron)' : 'docs/ext ya estaba al dia (v' + version + ')');
  return 0;
}
process.exit(main());
