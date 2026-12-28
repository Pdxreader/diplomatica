// Smallest reader for .xlsx sheets (a zip of XML files), so one source does not need a new
// dependency. Returns { sheetName: [[cell, ...], ...] } with text and numbers as strings.
// Handles shared and inline strings; dates, styles and formulas are not interpreted.
import zlib from 'node:zlib';

export function unzip(buf) {
  let e = buf.length - 22;
  while (e >= 0 && buf.readUInt32LE(e) !== 0x06054b50) e--;
  if (e < 0) throw new Error('not a zip file');
  const files = new Map();
  let p = buf.readUInt32LE(e + 16);
  for (let i = 0, n = buf.readUInt16LE(e + 10); i < n; i++) {
    const method = buf.readUInt16LE(p + 10), size = buf.readUInt32LE(p + 20), nameLen = buf.readUInt16LE(p + 28), at = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nameLen);
    const start = at + 30 + buf.readUInt16LE(at + 26) + buf.readUInt16LE(at + 28);
    const data = buf.subarray(start, start + size);
    files.set(name, () => (method === 0 ? data : zlib.inflateRawSync(data)).toString('utf8'));
    p += 46 + nameLen + buf.readUInt16LE(p + 30) + buf.readUInt16LE(p + 32);
  }
  return files;
}
const unxml = (s) => s.replace(/&#(x?)([0-9a-f]+);/gi, (_, x, n) => String.fromCodePoint(parseInt(n, x ? 16 : 10))).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
const texts = (xml) => [...xml.matchAll(/<t(?: [^>]*)?>([^<]*)<\/t>/g)].map((m) => unxml(m[1])).join('');
const column = (ref) => [...ref.replace(/\d+/g, '')].reduce((a, c) => a * 26 + c.charCodeAt(0) - 64, 0) - 1;
export function readXlsx(buf) {
  const z = unzip(buf);
  const shared = z.has('xl/sharedStrings.xml') ? [...z.get('xl/sharedStrings.xml')().matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => texts(m[1])) : [];
  const rels = new Map([...z.get('xl/_rels/workbook.xml.rels')().matchAll(/<Relationship [^>]*>/g)].map((m) => [m[0].match(/ Id="([^"]+)"/)[1], m[0].match(/ Target="([^"]+)"/)[1]]));
  const out = {};
  for (const [tag] of z.get('xl/workbook.xml')().matchAll(/<sheet [^>]*>/g)) {
    const xml = z.get(`xl/${rels.get(tag.match(/r:id="([^"]+)"/)[1]).replace(/^\/xl\//, '')}`)();
    out[unxml(tag.match(/ name="([^"]+)"/)[1])] = [...xml.matchAll(/<row [^>]*?(?:\/>|>([\s\S]*?)<\/row>)/g)].map(([, row]) => {
      const cells = [];
      for (const [, attrs, body] of (row ?? '').matchAll(/<c ([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const v = body?.match(/<v>([^<]*)<\/v>/)?.[1];
        cells[column(attrs.match(/r="([A-Z]+)/)[1])] = /t="s"/.test(attrs) ? shared[Number(v)] : /t="inlineStr"/.test(attrs) ? texts(body) : v == null ? '' : unxml(v);
      }
      return Array.from(cells, (c) => c ?? '');
    });
  }
  return out;
}
