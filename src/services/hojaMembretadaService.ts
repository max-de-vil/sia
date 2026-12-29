/**
 * Hoja membretada para los trámites de horario.
 *
 * Usa la plantilla oficial `public/plantillas/hoja-membretada.docx` tal cual: solo se
 * reemplaza el texto de los espacios marcados dentro de `word/document.xml`. Encabezado,
 * pie de página, imágenes, estilos y firmas se copian sin tocar (los bytes comprimidos de
 * esas partes se conservan), así que el documento conserva el formato original.
 *
 * Espacios que se llenan:
 *  - `[Nombre del profesor]` → nombre del profesor del horario (párrafo y firma).
 *  - `[Fecha]` → fecha en que se solicita, p. ej. "28 de diciembre de 2026".
 *  - `[Horario]` → tabla con las clases (materia, grupo, día, horario y aula).
 *  - `[202X-A/B]` → periodo, cuando todas las clases son del mismo periodo.
 * `#folio/año` se deja como está.
 */

import type { TimetableDocument, TimetableRow } from "@/services/schedulePdfService";

export const HOJA_MEMBRETADA_URL = "/plantillas/hoja-membretada.docx";
const DOCUMENT_PART = "word/document.xml";

export interface HojaMembretadaData {
  /** Nombre completo del profesor, como debe aparecer en el documento. */
  teacherName: string;
  /** Fecha de solicitud; por defecto, hoy. */
  date?: Date;
  /** Clases para el espacio [Horario]. Sin este campo, el espacio queda como en la plantilla. */
  rows?: TimetableRow[];
  /** Periodo para [202X-A/B] (p. ej. "2027-A"). Sin este campo, queda como en la plantilla. */
  period?: string;
}

const MONTHS = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];

/** "28 de diciembre de 2026", con la fecha de la Ciudad de México. */
export function formatFechaSolicitud(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Mexico_City",
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(date);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return `${get("day")} de ${MONTHS[get("month") - 1]} de ${get("year")}`;
}

/** "FERNANDO RAFAEL ALONZO" → "Fernando Rafael Alonzo" (como las demás firmas de la hoja). */
export function formatNombre(...parts: Array<string | null | undefined>): string {
  return parts
    .filter((p): p is string => !!p && !!p.trim())
    .join(" ")
    .trim()
    .replace(/\s+/g, " ")
    .toLocaleLowerCase("es-MX")
    .replace(/(^|[\s-])(\p{L})/gu, (_, sep: string, ch: string) => sep + ch.toLocaleUpperCase("es-MX"));
}

const escapeXml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c]!);

const DAY_ORDER = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"];
const dayIndex = (d: string) => {
  const i = DAY_ORDER.indexOf(d.toLocaleLowerCase("es-MX"));
  return i < 0 ? 99 : i;
};

/** Ordena las clases por día y hora de inicio. */
export function sortTimetableRows(rows: TimetableRow[]): TimetableRow[] {
  return [...rows].sort((a, b) => dayIndex(a.day) - dayIndex(b.day) || a.start.localeCompare(b.start) || a.subject.localeCompare(b.subject, "es"));
}

/** Periodo común a todas las clases, o undefined si hay varios o no está definido. */
export function commonPeriod(rows: TimetableRow[]): string | undefined {
  const periods = new Set(rows.map((r) => r.period.trim()).filter(Boolean));
  if (periods.size !== 1) return undefined;
  const [period] = periods;
  return /por verificar|^calendario$/i.test(period) ? undefined : period;
}

// Mismo tipo de letra y tamaño que el cuerpo de la plantilla (Aptos).
const RUN_PROPS = (bold: boolean, size: number) =>
  `<w:rPr><w:rFonts w:ascii="Aptos" w:hAnsi="Aptos"/>${bold ? "<w:b/><w:bCs/>" : ""}<w:sz w:val="${size}"/><w:szCs w:val="${size}"/><w:lang w:val="es-MX"/></w:rPr>`;
const cellXml = (text: string, width: number, bold = false, align = "left") =>
  `<w:tc><w:tcPr><w:tcW w:w="${width}" w:type="dxa"/><w:vAlign w:val="center"/></w:tcPr>` +
  `<w:p><w:pPr><w:spacing w:before="40" w:after="40" w:line="240" w:lineRule="auto"/><w:jc w:val="${align}"/>${RUN_PROPS(bold, 20)}</w:pPr>` +
  `<w:r>${RUN_PROPS(bold, 20)}<w:t xml:space="preserve">${escapeXml(text)}</w:t></w:r></w:p></w:tc>`;

/** Tabla del horario, del ancho del texto de la hoja (12240 − 1928 − 1134 = 9178 twips). */
export function horarioTableXml(rows: TimetableRow[]): string {
  const cols: Array<[string, number, string]> = [
    ["Materia", 3400, "left"],
    ["Grupo", 1100, "center"],
    ["Día", 1300, "center"],
    ["Horario", 1700, "center"],
    ["Aula", 1678, "center"],
  ];
  const border = '<w:top w:val="single" w:sz="4" w:space="0" w:color="000000"/><w:left w:val="single" w:sz="4" w:space="0" w:color="000000"/><w:bottom w:val="single" w:sz="4" w:space="0" w:color="000000"/><w:right w:val="single" w:sz="4" w:space="0" w:color="000000"/><w:insideH w:val="single" w:sz="4" w:space="0" w:color="000000"/><w:insideV w:val="single" w:sz="4" w:space="0" w:color="000000"/>';
  const header =
    '<w:tr><w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>' +
    cols.map(([label, w, align]) => cellXml(label, w, true, align === "left" ? "left" : "center")).join("") +
    "</w:tr>";
  const body = sortTimetableRows(rows)
    .map((r) => {
      const group = r.semester ? `${r.semester}° ${r.group}` : r.group;
      const values = [`${r.code} · ${r.subject}`, group, r.day, `${r.start}–${r.end}`, r.room];
      return "<w:tr><w:trPr><w:cantSplit/></w:trPr>" + values.map((v, i) => cellXml(v, cols[i][1], false, cols[i][2])).join("") + "</w:tr>";
    })
    .join("");
  const spacer = `<w:p><w:pPr><w:spacing w:line="360" w:lineRule="auto"/>${RUN_PROPS(false, 22)}</w:pPr></w:p>`;
  return (
    spacer +
    `<w:tbl><w:tblPr><w:tblW w:w="9178" w:type="dxa"/><w:jc w:val="center"/><w:tblBorders>${border}</w:tblBorders>` +
    '<w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="85" w:type="dxa"/><w:right w:w="85" w:type="dxa"/></w:tblCellMar><w:tblLook w:val="04A0" w:firstRow="1" w:lastRow="0" w:firstColumn="0" w:lastColumn="0" w:noHBand="0" w:noVBand="1"/></w:tblPr>' +
    `<w:tblGrid>${cols.map(([, w]) => `<w:gridCol w:w="${w}"/>`).join("")}</w:tblGrid>${header}${body}</w:tbl>` +
    // Párrafos vacíos con el interlineado de la plantilla para separar la tabla del texto.
    spacer
  );
}

/** Reemplaza los espacios de la plantilla dentro de document.xml. */
export function fillDocumentXml(
  xml: string,
  data: Omit<HojaMembretadaData, "date"> & { date: Date },
): string {
  const name = escapeXml(data.teacherName);
  const fecha = escapeXml(formatFechaSolicitud(data.date));
  let out = xml.split("[Nombre del profesor]").join(name);
  // En la plantilla, "[", "Fecha" y "]" están en tres corridas de texto distintas.
  out = out.replace(
    /<w:t>\[<\/w:t>((?:(?!<w:t[ >]).)*?)<w:t>Fecha<\/w:t>((?:(?!<w:t[ >]).)*?)<w:t>\]<\/w:t>/s,
    `<w:t></w:t>$1<w:t>${fecha}</w:t>$2<w:t></w:t>`,
  );
  if (data.period) {
    // "[", "202X-A/B" y "]" también están en corridas separadas.
    out = out.replace(
      /<w:t>\[<\/w:t>((?:(?!<w:t[ >]).)*?)<w:t>202X-A\/B<\/w:t>((?:(?!<w:t[ >]).)*?)(<w:t(?: [^>]*)?>)\]/s,
      (_, a: string, b: string, open: string) => `<w:t></w:t>${a}<w:t>${escapeXml(data.period!)}</w:t>${b}${open}`,
    );
  }
  if (data.rows) {
    // El párrafo "[Horario]" completo se sustituye por la tabla (una tabla no puede ir dentro de un párrafo).
    const horarioParagraph = /<w:p [^>]*>(?:(?!<w:p[ >]).)*?<w:t>\[Horario<\/w:t>(?:(?!<w:p[ >]).)*?<\/w:p>/s;
    if (!horarioParagraph.test(out))
      throw new Error("La plantilla de la hoja membretada cambió y no se pudo colocar el horario.");
    out = out.replace(horarioParagraph, () =>
      data.rows!.length
        ? horarioTableXml(data.rows!)
        : `<w:p><w:pPr><w:spacing w:line="360" w:lineRule="auto"/><w:jc w:val="center"/>${RUN_PROPS(false, 22)}</w:pPr><w:r>${RUN_PROPS(false, 22)}<w:t>Sin horario confirmado.</w:t></w:r></w:p>`,
    );
  }
  if (out.includes("[Nombre del profesor]") || />Fecha</.test(out))
    throw new Error("La plantilla de la hoja membretada cambió y no se pudieron llenar sus datos.");
  return out;
}

export async function buildHojaMembretada(data: HojaMembretadaData): Promise<Blob> {
  const res = await fetch(HOJA_MEMBRETADA_URL, { cache: "no-cache" });
  if (!res.ok) throw new Error("No se encontró la plantilla de la hoja membretada.");
  const template = new Uint8Array(await res.arrayBuffer());
  const entries = readZip(template);
  const doc = entries.find((e) => e.name === DOCUMENT_PART);
  if (!doc) throw new Error("La plantilla de la hoja membretada no es un documento de Word válido.");
  const xml = new TextDecoder().decode(await inflateEntry(doc));
  const filled = fillDocumentXml(xml, { ...data, date: data.date ?? new Date() });
  const bytes = writeZip(entries, DOCUMENT_PART, new TextEncoder().encode(filled));
  return new Blob([new Uint8Array(bytes)], {
    type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  });
}

/** Hoja membretada a partir del mismo documento que usaba el PDF de horarios. */
export function buildHorarioDocx(doc: TimetableDocument, date?: Date): Promise<Blob> {
  return buildHojaMembretada({
    teacherName: formatNombre(doc.teacher),
    date,
    rows: doc.rows,
    period: commonPeriod(doc.rows),
  });
}

/** Abre la plantilla (.docx) y deja leer sus partes: XML como texto e imágenes como bytes. */
export async function readTemplate(url: string = HOJA_MEMBRETADA_URL) {
  const res = await fetch(url, { cache: "no-cache" });
  if (!res.ok) throw new Error("No se encontró la plantilla de la hoja membretada.");
  const entries = readZip(new Uint8Array(await res.arrayBuffer()));
  const parts = new Map<string, Uint8Array>();
  await Promise.all(entries.map(async (e) => parts.set(e.name, await inflateEntry(e))));
  return {
    bytes: (name: string) => parts.get(name),
    text: (name: string) => {
      const b = parts.get(name);
      return b ? new TextDecoder().decode(b) : undefined;
    },
  };
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

/* ---------- ZIP mínimo (sin dependencias) ---------- */

interface ZipEntry {
  name: string;
  nameBytes: Uint8Array;
  method: number;
  flags: number;
  time: number;
  date: number;
  crc: number;
  compressedSize: number;
  size: number;
  extra: Uint8Array;
  comment: Uint8Array;
  internalAttr: number;
  externalAttr: number;
  versionMadeBy: number;
  versionNeeded: number;
  data: Uint8Array; // bytes tal como están guardados (comprimidos o no)
}

function readZip(buf: Uint8Array): ZipEntry[] {
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--)
    if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error("La plantilla de la hoja membretada no es un documento de Word válido.");
  const count = view.getUint16(eocd + 10, true);
  let p = view.getUint32(eocd + 16, true);
  const entries: ZipEntry[] = [];
  for (let n = 0; n < count; n++) {
    if (view.getUint32(p, true) !== 0x02014b50) throw new Error("ZIP dañado.");
    const nameLen = view.getUint16(p + 28, true);
    const extraLen = view.getUint16(p + 30, true);
    const commentLen = view.getUint16(p + 32, true);
    const localOffset = view.getUint32(p + 42, true);
    const compressedSize = view.getUint32(p + 20, true);
    const localNameLen = view.getUint16(localOffset + 26, true);
    const localExtraLen = view.getUint16(localOffset + 28, true);
    const dataStart = localOffset + 30 + localNameLen + localExtraLen;
    const nameBytes = buf.slice(p + 46, p + 46 + nameLen);
    entries.push({
      name: new TextDecoder().decode(nameBytes),
      nameBytes,
      versionMadeBy: view.getUint16(p + 4, true),
      versionNeeded: view.getUint16(p + 6, true),
      flags: view.getUint16(p + 8, true),
      method: view.getUint16(p + 10, true),
      time: view.getUint16(p + 12, true),
      date: view.getUint16(p + 14, true),
      crc: view.getUint32(p + 16, true),
      compressedSize,
      size: view.getUint32(p + 24, true),
      extra: buf.slice(p + 46 + nameLen, p + 46 + nameLen + extraLen),
      comment: buf.slice(p + 46 + nameLen + extraLen, p + 46 + nameLen + extraLen + commentLen),
      internalAttr: view.getUint16(p + 36, true),
      externalAttr: view.getUint32(p + 38, true),
      data: buf.slice(dataStart, dataStart + compressedSize),
    });
    p += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

async function inflateEntry(e: ZipEntry): Promise<Uint8Array> {
  if (e.method === 0) return e.data;
  if (e.method !== 8) throw new Error("Formato de compresión no soportado en la plantilla.");
  const stream = new Blob([new Uint8Array(e.data)]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

let crcTable: Uint32Array | null = null;
function crc32(data: Uint8Array): number {
  if (!crcTable) {
    crcTable = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      crcTable[n] = c >>> 0;
    }
  }
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i++) crc = crcTable[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

/** Reescribe el ZIP: la parte `replaceName` se guarda sin comprimir con su nuevo contenido. */
function writeZip(entries: ZipEntry[], replaceName: string, replacement: Uint8Array): Uint8Array {
  const items = entries.map((e) =>
    e.name === replaceName
      ? { ...e, method: 0, crc: crc32(replacement), size: replacement.length, compressedSize: replacement.length, data: replacement }
      : e,
  ).map((e) => ({ ...e, flags: e.flags & ~0x0008 })); // tamaños y CRC van en la cabecera local
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [];
  let offset = 0;
  for (const e of items) {
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true);
    h.setUint16(4, e.versionNeeded, true);
    h.setUint16(6, e.flags, true);
    h.setUint16(8, e.method, true);
    h.setUint16(10, e.time, true);
    h.setUint16(12, e.date, true);
    h.setUint32(14, e.crc, true);
    h.setUint32(18, e.compressedSize, true);
    h.setUint32(22, e.size, true);
    h.setUint16(26, e.nameBytes.length, true);
    h.setUint16(28, 0, true);
    offsets.push(offset);
    chunks.push(new Uint8Array(h.buffer), e.nameBytes, e.data);
    offset += 30 + e.nameBytes.length + e.data.length;
  }
  const cdStart = offset;
  items.forEach((e, i) => {
    const h = new DataView(new ArrayBuffer(46));
    h.setUint32(0, 0x02014b50, true);
    h.setUint16(4, e.versionMadeBy, true);
    h.setUint16(6, e.versionNeeded, true);
    h.setUint16(8, e.flags, true);
    h.setUint16(10, e.method, true);
    h.setUint16(12, e.time, true);
    h.setUint16(14, e.date, true);
    h.setUint32(16, e.crc, true);
    h.setUint32(20, e.compressedSize, true);
    h.setUint32(24, e.size, true);
    h.setUint16(28, e.nameBytes.length, true);
    h.setUint16(30, e.extra.length, true);
    h.setUint16(32, e.comment.length, true);
    h.setUint16(34, 0, true);
    h.setUint16(36, e.internalAttr, true);
    h.setUint32(38, e.externalAttr, true);
    h.setUint32(42, offsets[i], true);
    chunks.push(new Uint8Array(h.buffer), e.nameBytes, e.extra, e.comment);
    offset += 46 + e.nameBytes.length + e.extra.length + e.comment.length;
  });
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, items.length, true);
  end.setUint16(10, items.length, true);
  end.setUint32(12, offset - cdStart, true);
  end.setUint32(16, cdStart, true);
  chunks.push(new Uint8Array(end.buffer));
  const out = new Uint8Array(chunks.reduce((n, c) => n + c.length, 0));
  let p = 0;
  for (const c of chunks) { out.set(c, p); p += c.length; }
  return out;
}
