// Libro de Excel hecho a mano: un .xlsx es un zip con unos pocos XML.
import { completado, D, descartado, esfuerzo, ETIQUETAS, fijado, mio, quedan, traer, traerBuscador } from './nucleo.js?v=dev';

const TABLA = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = TABLA[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
export async function zip(archivos) {
  const partes = [], indice = []; let pos = 0;
  for (const [nombre, texto] of archivos) {
    const n = new TextEncoder().encode(nombre), d = new TextEncoder().encode(texto), z = new Uint8Array(await new Response(new Blob([d]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
    const comun = new DataView(new ArrayBuffer(26)); // versión, marcas, método, fecha, crc y tamaños
    [[0, 20, 2], [2, 0x800, 2], [4, 8, 2], [6, 0, 2], [8, 0x5C21, 2], [10, crc(d), 4], [14, z.length, 4], [18, d.length, 4], [22, n.length, 2], [24, 0, 2]].forEach(([o, v, t]) => t === 2 ? comun.setUint16(o, v, true) : comun.setUint32(o, v, true));
    partes.push(new Uint8Array([0x50, 0x4B, 3, 4]), new Uint8Array(comun.buffer), n, z);
    const fin = new DataView(new ArrayBuffer(14)); fin.setUint32(10, pos, true);
    indice.push(new Uint8Array([0x50, 0x4B, 1, 2, 20, 0]), new Uint8Array(comun.buffer), new Uint8Array(fin.buffer), n);
    pos += 30 + n.length + z.length;
  }
  const tam = indice.reduce((s, p) => s + p.length, 0), cola = new DataView(new ArrayBuffer(22));
  cola.setUint32(0, 0x06054B50, true); cola.setUint16(8, archivos.length, true); cola.setUint16(10, archivos.length, true); cola.setUint32(12, tam, true); cola.setUint32(16, pos, true);
  return new Blob([...partes, ...indice, cola.buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
const xml = s => String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const letra = i => i < 26 ? String.fromCharCode(65 + i) : letra(Math.floor(i / 26) - 1) + letra(i % 26);
// Tipos de columna: t texto, n número, d decimal, p porcentaje (0-100), f fecha (segundos)
const ESTILO = { t: 0, n: 2, d: 3, p: 4, f: 5 };
const serial = t => { const d = new Date(t * 1000); return (Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000) + 25569; };
function hoja(columnas, filas) {
  const fin = `${letra(columnas.length - 1)}${filas.length + 1}`, c = [];
  c.push(`<row r="1">${columnas.map(([n], i) => `<c r="${letra(i)}1" s="1" t="inlineStr"><is><t>${xml(n)}</t></is></c>`).join('')}</row>`);
  filas.forEach((f, y) => c.push(`<row r="${y + 2}">${f.map((v, i) => { if (v == null || v === '') return ''; const t = columnas[i][1], r = `${letra(i)}${y + 2}`; return t === 't' ? `<c r="${r}" t="inlineStr"><is><t xml:space="preserve">${xml(v)}</t></is></c>` : `<c r="${r}" s="${ESTILO[t]}"><v>${t === 'p' ? v / 100 : t === 'f' ? serial(v) : v}</v></c>`; }).join('')}</row>`));
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><dimension ref="A1:${fin}"/><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${columnas.map(([, , w], i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${c.join('')}</sheetData><autoFilter ref="A1:${fin}"/></worksheet>`;
}
export async function exportar() {
  const orden = [...D.juegos].sort((a, b) => a.n.localeCompare(b.n, 'es')), indice = new Map(await traerBuscador()), redondo = n => n == null ? null : Math.round(n * 10) / 10;
  const hojas = [
    ['Juegos', [['Juego', 't', 42], ['AppID', 'n', 11], ['Logros', 'n', 10], ['Total', 'n', 9], ['Completado', 'p', 13], ['Horas jugadas', 'd', 15], ['Horas que quedan', 'd', 18], ['Esfuerzo', 'd', 11], ['Último día jugado', 'f', 19], ['Primer logro', 'f', 14], ['Último logro', 'f', 14], ['Estado', 't', 22]],
      orden.map(j => [j.n, j.id, j.u, j.c, j.u / j.c * 100, j.m == null ? null : redondo(j.m / 60), completado(j) ? null : redondo(quedan(j)), completado(j) ? null : redondo(esfuerzo(j)), j.r, j.f, j.l, completado(j) ? 'Completado' : j.x ? 'Fuera de la biblioteca' : fijado(j) ? 'En el plan' : descartado(j) ? 'Descartado' : j.u ? 'En curso' : 'Sin empezar'])],
    ['Logros', [['Juego', 't', 34], ['Logro', 't', 34], ['Descripción', 't', 60], ['Lo tiene', 'p', 11], ['Conseguido', 't', 13]], orden.flatMap(j => (indice.get(j.id) ?? []).map(([n, d, p, u]) => [j.n, n, d, p, u ? 'Sí' : 'No']))],
    ['Años', [['Año', 'n', 9], ['Logros', 'n', 10], ['Juegos completados', 'n', 20], ['Días con logros', 'n', 17], ['Mejor racha (días)', 'n', 19]], Object.entries(D.est.anos).map(([a, e]) => [Number(a), e.total, e.completados.length, e.diasActivos, e.racha.n])],
  ];
  const notas = [];
  for (const [id, x] of Object.entries(mio.notas)) { const f = await traer(`logros/${id}.json`).catch(() => null); if (f) for (const l of f.logros) if (x[l.i]) notas.push([f.nombre, l.n, x[l.i].e.map(e => ETIQUETAS[e].nombre).join(', '), x[l.i].t]); }
  if (notas.length) hojas.push(['Notas', [['Juego', 't', 34], ['Logro', 't', 34], ['Etiquetas', 't', 26], ['Nota', 't', 70]], notas]);
  const c = 'xmlns="http://schemas.openxmlformats.org/', p = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  return zip([
    ['[Content_Types].xml', `${p}<Types ${c}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${hojas.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`],
    ['_rels/.rels', `${p}<Relationships ${c}package/2006/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${p}<workbook ${c}spreadsheetml/2006/main" xmlns:r="${rel}"><sheets>${hojas.map(([n], i) => `<sheet name="${n}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets><definedNames>${hojas.map(([n, col, f], i) => `<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">'${n}'!$A$1:$${letra(col.length - 1)}$${f.length + 1}</definedName>`).join('')}</definedNames></workbook>`],
    ['xl/_rels/workbook.xml.rels', `${p}<Relationships ${c}package/2006/relationships">${hojas.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${rel}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId99" Type="${rel}/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', `${p}<styleSheet ${c}spreadsheetml/2006/main"><numFmts count="2"><numFmt numFmtId="164" formatCode="0.0%"/><numFmt numFmtId="165" formatCode="#,##0.0"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF2A2436"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="6"><xf xfId="0"/><xf xfId="0" fontId="1" fillId="2" applyFont="1" applyFill="1"/><xf xfId="0" numFmtId="1" applyNumberFormat="1"/><xf xfId="0" numFmtId="165" applyNumberFormat="1"/><xf xfId="0" numFmtId="164" applyNumberFormat="1"/><xf xfId="0" numFmtId="14" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`],
    ...hojas.map(([, col, f], i) => [`xl/worksheets/sheet${i + 1}.xml`, hoja(col, f)]),
  ]);
}
