// t136 (1-dic): el archivo de precios/killers para Walmart se arma sobre la plantilla de Excel (WM_PLANTILLA_B64), sin exportar de Google Sheets.
const fs = require('fs'), path = require('path'), vm = require('vm'), zlib = require('zlib');
let ok = 0, mal = 0;
const t = (c, m) => { if (c) ok++; else { mal++; console.log('FALLA ' + m); } };
const src = fs.readFileSync(path.join(__dirname, '..', 'apps-script', 'WalmartPlantilla.gs'), 'utf8');
const wp = fs.readFileSync(path.join(__dirname, '..', 'apps-script', 'WalmartPrecios.gs'), 'utf8');

// --- zip minimo para simular Utilities.unzip / Utilities.zip ---
function leerZip(buf) {
  let e = buf.length - 22; while (buf.readUInt32LE(e) !== 0x06054b50) e--;
  const n = buf.readUInt16LE(e + 10); let p = buf.readUInt32LE(e + 16); const out = [];
  for (let i = 0; i < n; i++) {
    const met = buf.readUInt16LE(p + 10), csz = buf.readUInt32LE(p + 20), nl = buf.readUInt16LE(p + 28), xl = buf.readUInt16LE(p + 30), cl = buf.readUInt16LE(p + 32), off = buf.readUInt32LE(p + 42);
    const nom = buf.slice(p + 46, p + 46 + nl).toString('utf8');
    const lh = off + 30 + buf.readUInt16LE(off + 26) + buf.readUInt16LE(off + 28);
    const raw = buf.slice(lh, lh + csz);
    out.push({ nom, data: met === 8 ? zlib.inflateRawSync(raw) : raw });
    p += 46 + nl + xl + cl;
  }
  return out;
}
function escribirZip(partes) {
  const loc = [], cen = []; let off = 0;
  for (const p of partes) {
    const nom = Buffer.from(p.nom), d = zlib.deflateRawSync(p.data), crc = zlib.crc32(p.data);
    const h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(8, 8); h.writeUInt32LE(crc, 14); h.writeUInt32LE(d.length, 18); h.writeUInt32LE(p.data.length, 22); h.writeUInt16LE(nom.length, 26);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(8, 10); c.writeUInt32LE(crc, 16); c.writeUInt32LE(d.length, 20); c.writeUInt32LE(p.data.length, 24); c.writeUInt16LE(nom.length, 28); c.writeUInt32LE(off, 42);
    loc.push(h, nom, d); cen.push(c, nom); off += 30 + nom.length + d.length;
  }
  const cd = Buffer.concat(cen), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(partes.length, 8); e.writeUInt16LE(partes.length, 10); e.writeUInt32LE(cd.length, 12); e.writeUInt32LE(off, 16);
  return Buffer.concat([...loc, cd, e]);
}
function blob(nom, data) { return { nom, data: Buffer.isBuffer(data) ? data : Buffer.from(String(data), 'utf8'), getName() { return this.nom; }, getDataAsString() { return this.data.toString('utf8'); }, setContentType(c) { this.ct = c; } }; }
const Utilities = {
  base64Decode: s => Array.from(Buffer.from(s, 'base64')),
  newBlob: (d, ct, nom) => blob(nom, Array.isArray(d) ? Buffer.from(d) : d),
  unzip: b => leerZip(b.data).map(x => blob(x.nom, x.data)),
  zip: (bs, nom) => blob(nom, escribirZip(bs.map(b => ({ nom: b.nom, data: b.data })))),
  formatDate: (d, tz, f) => { // el "reloj" del Sheet: aqui la zona del Sheet se simula en UTC-6 (Mexico)
    const x = new Date(d.getTime() - 6 * 3600000), z = n => String(n).padStart(2, '0');
    return f.replace('yyyy', x.getUTCFullYear()).replace('MM', z(x.getUTCMonth() + 1)).replace('dd', z(x.getUTCDate())).replace('HH', z(x.getUTCHours())).replace('mm', z(x.getUTCMinutes())).replace('ss', z(x.getUTCSeconds()));
  }
};
const ctx = { Utilities, SpreadsheetApp: { getActive: () => ({ getSpreadsheetTimeZone: () => 'America/Mexico_City' }) }, isNaN, isFinite, Number, Math, String, Date };
vm.createContext(ctx);
vm.runInContext(src + ';this.f=wmXlsxDePlantilla_;this.serie=wmSerieExcel_;', ctx);

t(/var WM_PLANTILLA_B64\s*=/.test(src), 'la plantilla viene dentro del codigo');
// fecha: la hora de reloj del Sheet (UTC-6) ya es la hora UTC, como la deja wmAUtc_
const D = h => new Date(Date.UTC(2026, 11, 1, h + 6, 16, 13));    // reloj 2026-12-01 hh:16:13
const ini = D(16), fin = new Date(Date.UTC(2027, 1, 1, 5 + 6, 59, 0));
const filas = [
  ['', '', '', 'AAA-1', '', 25920.7, 'Reemplazar todo', 'Rebaja', 19939, ini, fin],
  ['', '', '', 'B&B<2>-X', '', 8214.7000000000007, 'Reemplazar todo', 'Rebaja', 6319, ini, fin],
  ['', '', '', 'CCC-3', '', 0, 'Reemplazar todo', 'Rebaja', '', ini, fin],
];
const b = ctx.f(filas, 'x.xlsx');
t(b.ct === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'tipo de archivo xlsx');
const p = {}; leerZip(b.data).forEach(x => { p[x.nom] = x.data; });
const nombres = Object.keys(p);
t(nombres[0] === '[Content_Types].xml', '[Content_Types].xml va primero');
['xl/workbook.xml', 'xl/styles.xml', 'xl/theme/theme1.xml', 'xl/worksheets/sheet1.xml', 'xl/worksheets/sheet2.xml', 'xl/sharedStrings.xml'].forEach(n => t(!!p[n], 'trae ' + n));
t(!nombres.some(n => /drawing|persons/.test(n)), 'sin partes de Google (drawings, persons)');
const wb = p['xl/workbook.xml'].toString();
t(/Hidden_price-mp" sheetId="1" state="hidden"/.test(wb) && /name="Price" sheetId="2"/.test(wb), 'hoja oculta + Price');
t(!/<definedNames\/>/.test(wb), 'sin definedNames vacio');
const s2 = p['xl/worksheets/sheet2.xml'].toString(), sst = p['xl/sharedStrings.xml'].toString();
t(/<dimension ref="A1:K12"\/>/.test(s2), 'dimension A1:K12');
t(s2.includes('G10:G12') && s2.includes('H10:H12'), 'listas desplegables hasta la ultima fila');
t(/<row r="10"[^>]*><c r="D10" s="16" t="s">/.test(s2) && s2.includes('<row r="12"'), 'filas 10 a 12');
t(/<c r="F10" s="17"><v>25920.7<\/v>/.test(s2) && /<c r="F11" s="17"><v>8214.7<\/v>/.test(s2), 'precio con 2 decimales como mucho');
t(/<c r="I12" s="17"\/>/.test(s2), 'promo vacia queda como celda vacia');
const items = sst.match(/<si>[\s\S]*?<\/si>/g), m = sst.match(/count="(\d+)" uniqueCount="(\d+)"/);
t(items.length === Number(m[2]), 'uniqueCount = textos reales (' + items.length + ' vs ' + m[2] + ')');
let refs = 0; ['xl/worksheets/sheet1.xml', 'xl/worksheets/sheet2.xml'].forEach(n => { refs += (p[n].toString().match(/ t="s"/g) || []).length; });
t(refs === Number(m[1]), 'count = referencias a textos (' + refs + ' vs ' + m[1] + ')');
t(sst.includes('<si><t>B&amp;B&lt;2&gt;-X</t></si>'), 'SKU con & < > sale escapado');
const idx = x => items.findIndex(i => i === '<si><t>' + x + '</t></si>');
const ra = idx('Reemplazar todo'), rb = idx('Rebaja');
t(ra >= 0 && rb >= 0 && (sst.match(/<si><t>Reemplazar todo<\/t><\/si>/g) || []).length === 1 && (sst.match(/<si><t>Rebaja<\/t><\/si>/g) || []).length === 1, 'Reemplazar todo / Rebaja una sola vez');
t(new RegExp('<c r="G10" s="5" t="s"><v>' + ra + '</v></c><c r="H10" s="5" t="s"><v>' + rb + '</v></c>').test(s2), 'G y H apuntan a esos textos');
// fechas
const sj = Number(s2.match(/<c r="J10" s="7"><v>([\d.]+)<\/v>/)[1]), sk = Number(s2.match(/<c r="K10" s="7"><v>([\d.]+)<\/v>/)[1]);
const esp = (Date.UTC(2026, 11, 1, 16, 16, 13) / 86400000) + 25569;
t(Math.abs(sj - esp) < 1e-6, 'inicio J = 2026-12-01 16:16:13 (' + sj + ')');
t(Math.abs(sk - ((Date.UTC(2027, 1, 1, 5, 59, 0) / 86400000) + 25569)) < 1e-6, 'fin K = 2027-02-01 05:59');
// sin filas no truena, y con muchas filas
t(!!ctx.f([], 'v.xlsx'), 'sin filas no truena');
const grande = []; for (let i = 0; i < 3000; i++) grande.push(['', '', '', 'SKU-' + i, '', 100 + i, 'Reemplazar todo', 'Rebaja', 80 + i, ini, fin]);
const g = ctx.f(grande, 'g.xlsx'); const s2g = leerZip(g.data).find(x => x.nom === 'xl/worksheets/sheet2.xml').data.toString();
t((s2g.match(/<row r="/g) || []).length === 9 + 3000 && s2g.includes('<dimension ref="A1:K3009"/>'), '3000 filas: 3009 renglones, dimension A1:K3009');
// un dato malo se avisa, no se sube en silencio
let err = ''; try { ctx.f([['', '', '', 'X', '', 'abc', 'Reemplazar todo', 'Rebaja', 1, ini, fin]], 'e.xlsx'); } catch (e) { err = e.message; }
t(/no numerico/.test(err), 'precio no numerico truena con mensaje');
err = ''; try { ctx.f([['', '', '', 'X', '', 1, 'Reemplazar todo', 'Rebaja', 1, 'hoy', fin]], 'e.xlsx'); } catch (e) { err = e.message; }
t(/Fecha invalida/.test(err), 'fecha mala truena con mensaje');
// wmConstruirXlsx_ ya no usa el export de Google
const c = wp.match(/function wmConstruirXlsx_\(filas\) \{[\s\S]*?\n\}\n/);
t(!!c && /wmXlsxDePlantilla_/.test(c[0]) && !/exportarXlsx_|SpreadsheetApp\.create/.test(c[0]), 'wmConstruirXlsx_ usa la plantilla y no exporta de Google');
console.log('t136: ' + ok + ' ok' + (mal ? ', ' + mal + ' FALLAN' : ''));
if (process.argv[2]) fs.writeFileSync(process.argv[2], b.data);
process.exit(mal ? 1 : 0);
