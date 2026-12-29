/**
 * PDF de la hoja membretada, generado a partir de la plantilla oficial
 * `public/plantillas/hoja-membretada.docx`.
 *
 * No se dibuja un diseño propio: se leen de la plantilla el tamaño de hoja, los márgenes,
 * las imágenes de encabezado y pie, y cada párrafo con su alineación, sangría, interlineado,
 * negritas y tamaño de letra; también la sección de firmas a dos columnas. Así, si se edita
 * el Word, el PDF sigue esos cambios. Aptos no se puede incrustar, así que el texto usa
 * Helvetica (fuente sans estándar de PDF) con las mismas medidas.
 */
import type { PDFFont, PDFImage, PDFPage } from "pdf-lib";
import type { TimetableDocument, TimetableRow } from "@/services/schedulePdfService";
import {
  HOJA_MEMBRETADA_URL,
  commonPeriod,
  formatFechaSolicitud,
  formatNombre,
  readTemplate,
  sortTimetableRows,
  type HojaMembretadaData,
} from "@/services/hojaMembretadaService";

const TW = 20; // twips por punto
const EMU = 12700; // EMU por punto

interface Run { text: string; bold: boolean; size: number }
interface Para {
  runs: Run[];
  jc: "left" | "center" | "right" | "both";
  firstLine: number;
  indLeft: number;
  indRight: number;
  line: number; // multiplicador (lineRule auto)
  before: number;
  after: number;
  markSize: number;
  horario?: boolean;
}
interface Section { paras: Para[]; cols: number; colSpace: number }
interface PageSetup { width: number; height: number; top: number; right: number; bottom: number; left: number }

const attr = (xml: string, name: string) => xml.match(new RegExp(`${name}="([^"]*)"`))?.[1];
const decode = (s: string) =>
  s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");

function parseRunProps(rPr: string, fallbackSize: number) {
  const b = rPr.match(/<w:b(?:\s+w:val="([^"]*)")?\s*\/>/);
  const bold = !!b && !["0", "false"].includes(b[1] ?? "");
  const sz = rPr.match(/<w:sz w:val="(\d+)"/)?.[1];
  return { bold, size: sz ? Number(sz) / 2 : fallbackSize };
}

function parseParagraph(p: string, defaultSize: number): Para {
  const pPr = p.match(/<w:pPr>([\s\S]*?)<\/w:pPr>/)?.[1] ?? "";
  const pPrNoRun = pPr.replace(/<w:rPr>[\s\S]*?<\/w:rPr>/, "").replace(/<w:sectPr[\s\S]*?<\/w:sectPr>/, "");
  const markRPr = pPr.match(/<w:rPr>([\s\S]*?)<\/w:rPr>/)?.[1] ?? "";
  const mark = parseRunProps(markRPr, defaultSize);
  const jcRaw = pPrNoRun.match(/<w:jc w:val="([^"]+)"/)?.[1] ?? "left";
  const jc = (jcRaw === "both" || jcRaw === "distribute" ? "both" : jcRaw === "center" ? "center" : jcRaw === "right" || jcRaw === "end" ? "right" : "left") as Para["jc"];
  const ind = pPrNoRun.match(/<w:ind [^>]*>/)?.[0] ?? "";
  const spacing = pPrNoRun.match(/<w:spacing [^>]*>/)?.[0] ?? "";
  const lineRule = attr(spacing, "w:lineRule") ?? "auto";
  const lineVal = Number(attr(spacing, "w:line") ?? 240);
  const runs: Run[] = [];
  for (const r of p.matchAll(/<w:r[ >][\s\S]*?<\/w:r>/g)) {
    const rPr = r[0].match(/<w:rPr>([\s\S]*?)<\/w:rPr>/)?.[1] ?? "";
    const { bold, size } = parseRunProps(rPr, mark.size);
    let text = "";
    for (const piece of r[0].matchAll(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>|<w:tab\/>|<w:br\/>/g))
      text += piece[0].startsWith("<w:t") ? decode(piece[1]) : piece[0] === "<w:tab/>" ? "\t" : "\n";
    if (text) runs.push({ text, bold, size });
  }
  // Une corridas con el mismo formato ("[", "Fecha", "]" → "[Fecha]") para poder reemplazar.
  const merged: Run[] = [];
  for (const r of runs) {
    const last = merged[merged.length - 1];
    if (last && last.bold === r.bold && last.size === r.size) last.text += r.text;
    else merged.push({ ...r });
  }
  return {
    runs: merged,
    jc,
    firstLine: Number(attr(ind, "w:firstLine") ?? 0) / TW - Number(attr(ind, "w:hanging") ?? 0) / TW,
    indLeft: Number(attr(ind, "w:left") ?? attr(ind, "w:start") ?? 0) / TW,
    indRight: Number(attr(ind, "w:right") ?? attr(ind, "w:end") ?? 0) / TW,
    line: lineRule === "auto" ? lineVal / 240 : 1,
    before: Number(attr(spacing, "w:before") ?? 0) / TW,
    after: Number(attr(spacing, "w:after") ?? 0) / TW,
    markSize: mark.size,
  };
}

function parseDocument(xml: string) {
  const body = xml.match(/<w:body>([\s\S]*)<\/w:body>/)?.[1] ?? "";
  const sectOf = (s: string) => ({
    cols: Number(s.match(/<w:cols [^>]*w:num="(\d+)"/)?.[1] ?? 1),
    colSpace: Number(s.match(/<w:cols [^>]*w:space="(\d+)"/)?.[1] ?? 708) / TW,
    pgSz: s.match(/<w:pgSz [^>]*>/)?.[0] ?? "",
    pgMar: s.match(/<w:pgMar [^>]*>/)?.[0] ?? "",
  });
  const defaultSize = 12;
  const sections: Section[] = [];
  let current: Para[] = [];
  let setupXml = { pgSz: "", pgMar: "" };
  for (const m of body.matchAll(/<w:p[ >][\s\S]*?<\/w:p>|<w:sectPr[\s\S]*?<\/w:sectPr>/g)) {
    const block = m[0];
    if (block.startsWith("<w:sectPr")) {
      const s = sectOf(block);
      sections.push({ paras: current, cols: s.cols, colSpace: s.colSpace });
      setupXml = s;
      current = [];
      continue;
    }
    current.push(parseParagraph(block, defaultSize));
    const inner = block.match(/<w:sectPr[\s\S]*?<\/w:sectPr>/)?.[0];
    if (inner) {
      const s = sectOf(inner);
      sections.push({ paras: current, cols: s.cols, colSpace: s.colSpace });
      if (!setupXml.pgSz) setupXml = s;
      current = [];
    }
  }
  if (current.length) sections.push({ paras: current, cols: 1, colSpace: 35.4 });
  const setup: PageSetup = {
    width: Number(attr(setupXml.pgSz, "w:w") ?? 12240) / TW,
    height: Number(attr(setupXml.pgSz, "w:h") ?? 15840) / TW,
    top: Number(attr(setupXml.pgMar, "w:top") ?? 1440) / TW,
    right: Number(attr(setupXml.pgMar, "w:right") ?? 1440) / TW,
    bottom: Number(attr(setupXml.pgMar, "w:bottom") ?? 1440) / TW,
    left: Number(attr(setupXml.pgMar, "w:left") ?? 1440) / TW,
  };
  return { sections, setup };
}

function fillParagraphs(sections: Section[], data: Required<Pick<HojaMembretadaData, "teacherName" | "date">> & HojaMembretadaData) {
  const fecha = formatFechaSolicitud(data.date);
  for (const s of sections)
    for (const p of s.paras) {
      const text = p.runs.map((r) => r.text).join("");
      if (data.rows && text.trim() === "[Horario]") { p.horario = true; p.runs = []; continue; }
      for (const r of p.runs) {
        r.text = r.text.split("[Nombre del profesor]").join(data.teacherName).replace("[Fecha]", fecha);
        if (data.period) r.text = r.text.replace("[202X-A/B]", data.period);
      }
    }
}

/* ---------- Dibujo ---------- */

interface Fonts { regular: PDFFont; bold: PDFFont }
const LINE_FACTOR = 1.2; // altura de línea sencilla respecto al tamaño de letra
const ASCENT = 0.86;

function safeText(font: PDFFont, s: string) {
  let out = "";
  for (const ch of s) {
    try { font.encodeText(ch); out += ch; } catch { out += ch === "\u2212" ? "-" : "?"; }
  }
  return out;
}

interface Token { text: string; bold: boolean; size: number; space: boolean; rule?: boolean; width: number }

function tokenize(runs: Run[], fonts: Fonts): Token[] {
  const tokens: Token[] = [];
  for (const r of runs) {
    const font = r.bold ? fonts.bold : fonts.regular;
    for (const part of r.text.replace(/\t/g, " ").split(/( +|\n)/)) {
      if (!part) continue;
      const space = /^ +$/.test(part);
      const text = part === "\n" ? "\n" : safeText(font, part);
      tokens.push({ text, bold: r.bold, size: r.size, space, rule: /^_{5,}$/.test(part), width: text === "\n" ? 0 : font.widthOfTextAtSize(text, r.size) });
    }
  }
  return tokens;
}

/** Corta un párrafo en líneas para el ancho dado. */
function layoutLines(p: Para, width: number, fonts: Fonts) {
  const tokens = tokenize(p.runs, fonts);
  const lines: Token[][] = [];
  let line: Token[] = [];
  let used = 0;
  let avail = width - p.firstLine;
  const push = () => { while (line.length && line[line.length - 1].space) line.pop(); lines.push(line); line = []; used = 0; avail = width; };
  for (const t of tokens) {
    if (t.text === "\n") { push(); continue; }
    if (t.rule && t.width > avail) t.width = avail; // línea de firma: no más ancha que la columna
    if (t.space && !line.length) continue;
    if (!t.space && used + t.width > avail && line.length) push();
    line.push(t);
    used += t.width;
  }
  if (line.length || !lines.length) push();
  return lines;
}

function paraHeight(p: Para, width: number, fonts: Fonts) {
  const lineH = (p.runs.length ? Math.max(...p.runs.map((r) => r.size)) : p.markSize) * LINE_FACTOR * p.line;
  const lines = p.runs.length ? layoutLines(p, width - p.indLeft - p.indRight, fonts).length : 1;
  return p.before + lines * lineH + p.after;
}

interface Art { img: PDFImage; x: number; y: number; w: number; h: number }

class Writer {
  page!: PDFPage;
  y = 0; // distancia desde arriba
  private pdf: import("pdf-lib").PDFDocument;
  private setup: PageSetup;
  private fonts: Fonts;
  private header: Art | null;
  private footer: Art | null;
  private black: ReturnType<typeof import("pdf-lib").rgb>;
  constructor(pdf: import("pdf-lib").PDFDocument, setup: PageSetup, fonts: Fonts, header: Art | null, footer: Art | null, black: ReturnType<typeof import("pdf-lib").rgb>) {
    this.black = black;
    this.pdf = pdf;
    this.setup = setup;
    this.fonts = fonts;
    this.header = header;
    this.footer = footer;
    this.newPage();
  }
  get contentWidth() { return this.setup.width - this.setup.left - this.setup.right; }
  get bottomLimit() { return this.setup.height - this.setup.bottom; }
  newPage() {
    this.page = this.pdf.addPage([this.setup.width, this.setup.height]);
    const H = this.setup.height;
    for (const art of [this.header, this.footer])
      if (art) this.page.drawImage(art.img, { x: art.x, y: H - art.y - art.h, width: art.w, height: art.h });
    this.y = this.setup.top;
  }
  ensure(h: number) { if (this.y + h > this.bottomLimit + 0.5 && this.y > this.setup.top) this.newPage(); }

  drawParagraph(p: Para, x0: number, width: number, top: number) {
    const H = this.setup.height;
    const size = p.runs.length ? Math.max(...p.runs.map((r) => r.size)) : p.markSize;
    const lineH = size * LINE_FACTOR * p.line;
    let y = top + p.before;
    if (!p.runs.length) return y + lineH + p.after;
    const inner = width - p.indLeft - p.indRight;
    const lines = layoutLines(p, inner, this.fonts);
    lines.forEach((line, i) => {
      const first = i === 0;
      const avail = inner - (first ? p.firstLine : 0);
      const natural = line.reduce((s, t) => s + t.width, 0);
      const spaces = line.filter((t) => t.space).length;
      const last = i === lines.length - 1;
      let x = x0 + p.indLeft + (first ? p.firstLine : 0);
      let extra = 0;
      if (p.jc === "center") x += (avail - natural) / 2;
      else if (p.jc === "right") x += avail - natural;
      else if (p.jc === "both" && !last && spaces) extra = (avail - natural) / spaces;
      const baseline = H - (y + size * ASCENT);
      for (const t of line) {
        if (t.space) { x += t.width + extra; continue; }
        if (t.rule) {
          this.page.drawLine({ start: { x, y: baseline - 1 }, end: { x: x + t.width, y: baseline - 1 }, thickness: 0.6, color: this.black });
        } else {
          this.page.drawText(t.text, { x, y: baseline, size: t.size, font: t.bold ? this.fonts.bold : this.fonts.regular });
        }
        x += t.width;
      }
      y += lineH;
    });
    return y + p.after;
  }

  flow(p: Para) {
    const h = paraHeight(p, this.contentWidth, this.fonts);
    this.ensure(h);
    this.y = this.drawParagraph(p, this.setup.left, this.contentWidth, this.y);
  }

  /** Sección a varias columnas (firmas), equilibrada como en Word. */
  columns(s: Section) {
    const colW = (this.contentWidth - s.colSpace * (s.cols - 1)) / s.cols;
    // Los párrafos vacíos al final de la sección no cuentan para equilibrar las columnas.
    const paras = [...s.paras];
    while (paras.length && !paras[paras.length - 1].runs.some((r) => r.text.trim())) paras.pop();
    const heights = paras.map((p) => paraHeight(p, colW, this.fonts));
    const total = heights.reduce((a, b) => a + b, 0);
    const target = total / s.cols;
    const groups: Para[][] = Array.from({ length: s.cols }, () => []);
    let col = 0;
    let acc = 0;
    paras.forEach((p, i) => {
      if (col < s.cols - 1 && acc + heights[i] / 2 > target * (col + 1) && groups[col].length) col++;
      groups[col].push(p);
      acc += heights[i];
    });
    // Una raya de firma ("_____") nunca se queda al final de una columna, separada de su nombre.
    const isRule = (p: Para) => /^_{5,}$/.test(p.runs.map((r) => r.text).join("").trim());
    for (let c = 0; c < s.cols - 1; c++)
      while (groups[c].length > 1 && isRule(groups[c][groups[c].length - 1])) groups[c + 1].unshift(groups[c].pop()!);
    const tallest = Math.max(...groups.map((g) => g.reduce((a, p) => a + paraHeight(p, colW, this.fonts), 0)));
    this.ensure(tallest);
    const top = this.y;
    groups.forEach((g, c) => {
      let y = top;
      for (const p of g) y = this.drawParagraph(p, this.setup.left + c * (colW + s.colSpace), colW, y);
    });
    this.y = top + tallest;
  }

  /** Tabla del horario: mismas columnas que en el Word (Materia, Grupo, Día, Horario, Aula). */
  table(rows: TimetableRow[], spacerSize: number) {
    const H = this.setup.height;
    const spacer = spacerSize * LINE_FACTOR * 1.5;
    const widthsTw = [3400, 1100, 1300, 1700, 1678];
    const scale = this.contentWidth / (widthsTw.reduce((a, b) => a + b, 0) / TW);
    const widths = widthsTw.map((w) => (w / TW) * scale);
    const aligns = ["left", "center", "center", "center", "center"] as const;
    const size = 10;
    const padX = 85 / TW;
    const padY = 2;
    const lineH = size * LINE_FACTOR;
    const wrap = (text: string, w: number, bold: boolean) => {
      const font = bold ? this.fonts.bold : this.fonts.regular;
      const words = safeText(font, text).split(/\s+/).filter(Boolean);
      const lines: string[] = [];
      let cur = "";
      for (const word of words) {
        const next = cur ? cur + " " + word : word;
        if (cur && font.widthOfTextAtSize(next, size) > w) { lines.push(cur); cur = word; } else cur = next;
      }
      lines.push(cur);
      return lines;
    };
    const rowCells = (values: string[], bold: boolean) => values.map((v, i) => wrap(v, widths[i] - padX * 2, bold));
    const header = rowCells(["Materia", "Grupo", "Día", "Horario", "Aula"], true);
    const body = sortTimetableRows(rows).map((r) =>
      rowCells([`${r.code} · ${r.subject}`, r.semester ? `${r.semester}° ${r.group}` : r.group, r.day, `${r.start}–${r.end}`, r.room], false),
    );
    const heightOf = (cells: string[][]) => Math.max(...cells.map((c) => c.length)) * lineH + padY * 2;
    const drawRow = (cells: string[][], bold: boolean) => {
      const h = heightOf(cells);
      let x = this.setup.left;
      cells.forEach((lines, i) => {
        this.page.drawRectangle({ x, y: H - this.y - h, width: widths[i], height: h, borderWidth: 0.5, borderColor: this.black });
        const font = bold ? this.fonts.bold : this.fonts.regular;
        const textH = lines.length * lineH;
        let ty = this.y + (h - textH) / 2;
        for (const line of lines) {
          const lw = font.widthOfTextAtSize(line, size);
          const tx = aligns[i] === "left" ? x + padX : x + (widths[i] - lw) / 2;
          this.page.drawText(line, { x: tx, y: H - (ty + size * ASCENT + (lineH - size) / 2), size, font });
          ty += lineH;
        }
        x += widths[i];
      });
      this.y += h;
    };
    this.ensure(spacer + heightOf(header) + (body[0] ? heightOf(body[0]) : 0));
    this.y += spacer;
    drawRow(header, true);
    for (const cells of body) {
      if (this.y + heightOf(cells) > this.bottomLimit) { this.newPage(); drawRow(header, true); }
      drawRow(cells, false);
    }
    this.y += spacer;
  }
}

async function embedArt(
  pdf: import("pdf-lib").PDFDocument,
  files: Awaited<ReturnType<typeof readTemplate>>,
  setup: PageSetup,
  kind: "header" | "footer",
) {
  const docRels = files.text("word/_rels/document.xml.rels");
  const target = docRels?.match(new RegExp(`Type="[^"]*/${kind}" Target="([^"]+)"|Target="([^"]+)" Type="[^"]*/${kind}"`));
  const part = target ? "word/" + (target[1] ?? target[2]) : `word/${kind}1.xml`;
  const xml = files.text(part);
  const rels = files.text(part.replace("word/", "word/_rels/") + ".rels");
  if (!xml || !rels) return null;
  const embed = xml.match(/<a:blip r:embed="([^"]+)"/)?.[1];
  const imgTarget = embed && rels.match(new RegExp(`Id="${embed}"[^>]*Target="([^"]+)"`))?.[1];
  const bytes = imgTarget && files.bytes("word/" + imgTarget.replace(/^\.\.\//, ""));
  if (!bytes) return null;
  const img = /\.png$/i.test(imgTarget!) ? await pdf.embedPng(bytes) : await pdf.embedJpg(bytes);
  const ext = xml.match(/<wp:extent cx="(\d+)" cy="(\d+)"/);
  const w = ext ? Number(ext[1]) / EMU : setup.width;
  const h = ext ? Number(ext[2]) / EMU : (img.height / img.width) * w;
  const offX = Number(xml.match(/<wp:positionH[^>]*>\s*<wp:posOffset>(-?\d+)<\/wp:posOffset>/)?.[1] ?? 0) / EMU;
  const offY = Number(xml.match(/<wp:positionV[^>]*>\s*<wp:posOffset>(-?\d+)<\/wp:posOffset>/)?.[1] ?? 0) / EMU;
  const x = setup.left + offX;
  // Encabezado: relativo al margen superior. Pie: va pegado al borde inferior de la hoja.
  const y = kind === "header" ? Math.max(0, setup.top + offY) : setup.height - h;
  return { img, x, y, w, h };
}

export async function buildHojaMembretadaPdf(data: HojaMembretadaData): Promise<Uint8Array> {
  const files = await readTemplate(HOJA_MEMBRETADA_URL);
  const xml = files.text("word/document.xml");
  if (!xml) throw new Error("La plantilla de la hoja membretada no es un documento de Word válido.");
  const { sections, setup } = parseDocument(xml);
  fillParagraphs(sections, { ...data, date: data.date ?? new Date() });

  const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
  const pdf = await PDFDocument.create();
  const fonts = { regular: await pdf.embedFont(StandardFonts.Helvetica), bold: await pdf.embedFont(StandardFonts.HelveticaBold) };
  const header = await embedArt(pdf, files, setup, "header");
  const footer = await embedArt(pdf, files, setup, "footer");
  const w = new Writer(pdf, setup, fonts, header, footer, rgb(0, 0, 0));
  for (const s of sections) {
    // Párrafos vacíos al final del documento: no generan una hoja extra.
    if (s.cols > 1) { w.columns(s); continue; }
    for (const p of s.paras) {
      if (p.horario) {
        if (data.rows?.length) w.table(data.rows, p.markSize);
        else w.flow({ ...p, horario: false, runs: [{ text: "Sin horario confirmado.", bold: false, size: p.markSize }] });
      } else w.flow(p);
    }
  }
  // Quita hojas finales vacías que solo tengan encabezado y pie.
  while (pdf.getPageCount() > 1 && w.y <= setup.top + 0.1) { pdf.removePage(pdf.getPageCount() - 1); break; }
  pdf.setTitle("Asignación de horario docente");
  pdf.setAuthor("Escuela Preparatoria Regional de Tala");
  pdf.setSubject(data.teacherName);
  return pdf.save();
}

/** PDF de la hoja membretada a partir del mismo documento que usaba el PDF de horarios. */
export function buildHorarioPdf(doc: TimetableDocument, date?: Date): Promise<Uint8Array> {
  return buildHojaMembretadaPdf({
    teacherName: formatNombre(doc.teacher),
    date,
    rows: doc.rows,
    period: commonPeriod(doc.rows),
  });
}
