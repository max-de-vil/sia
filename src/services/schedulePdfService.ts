export interface TimetableRow {
  subject: string;
  code: string;
  group: string;
  semester: number;
  day: string;
  start: string;
  end: string;
  room: string;
  period: string;
}
export interface TimetableDocument {
  teacher: string;
  teacherCode: string;
  rows: TimetableRow[];
}
export const INSTITUTION = "Universidad de Guadalajara";
export const SCHOOL = "Preparatoria Regional de Tala";
const clean = (v: string) => v.replace(/[\r\n\t]/g, " ").replace(/[^\x20-\x7e\xa0-\xff]/g, "");
export async function buildTimetablePdf(doc: TimetableDocument): Promise<Uint8Array> {
  const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
  const pdf = await PDFDocument.create();
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const chunks: Array<TimetableRow[]> = [];
  for (let i = 0; i < doc.rows.length; i += 25) chunks.push(doc.rows.slice(i, i + 25));
  if (!chunks.length) chunks.push([]);
  const columns = [
    { x: 28, width: 230 },
    { x: 264, width: 49 },
    { x: 320, width: 42 },
    { x: 368, width: 73 },
    { x: 447, width: 92 },
    { x: 545, width: 78 },
    { x: 629, width: 178 },
  ];
  function fit(text: string, width: number, size: number) {
    let result = clean(text);
    while (regular.widthOfTextAtSize(result, size) > width && result.length > 1)
      result = result.slice(0, -1);
    return result;
  }
  chunks.forEach((rows, index) => {
    const page = pdf.addPage([842, 595]);
    const text = (v: string, x: number, y: number, size = 9, header = false) =>
      page.drawText(clean(v), {
        x,
        y,
        size,
        font: header ? bold : regular,
        color: rgb(0.06, 0.12, 0.25),
      });
    text(INSTITUTION, 28, 565, 13, true);
    text(SCHOOL, 28, 546, 11, true);
    text("Horario académico confirmado", 28, 520, 12, true);
    text(`${doc.teacher} · Código ${doc.teacherCode}`, 28, 500, 11);
    text(`Emisión: ${new Date().toLocaleDateString("es-MX")}`, 28, 480);
    ["Materia / clave", "Grupo", "Sem.", "Día", "Horario", "Aula", "Periodo"].forEach((label, i) =>
      text(label, columns[i].x, 454, 9, true),
    );
    rows.forEach((r, j) => {
      const y = 433 - j * 15;
      [
        `${r.code} · ${r.subject}`,
        r.group,
        String(r.semester),
        r.day,
        `${r.start}-${r.end}`,
        r.room,
        r.period,
      ].forEach((v, i) => text(fit(v, columns[i].width, 8), columns[i].x, y, 8));
    });
    if (index === chunks.length - 1) {
      page.drawLine({ start: { x: 110, y: 45 }, end: { x: 330, y: 45 }, thickness: 0.8, color: rgb(0.2, 0.2, 0.2) });
      page.drawLine({ start: { x: 510, y: 45 }, end: { x: 730, y: 45 }, thickness: 0.8, color: rgb(0.2, 0.2, 0.2) });
      text("Elaboró / Secretaría", 160, 31, 8);
      text("Vo. Bo. / Dirección", 570, 31, 8);
    }
    // Full names are preserved in a separate appendix; no information is lost by column fitting.
  });
  const appendix = pdf.addPage([842, 595]);
  let y = 563;
  let page = appendix;
  const lines = [
    `${INSTITUTION} · ${SCHOOL}`,
    "Detalle completo de materias y periodos",
    ...doc.rows.map(
      (r) =>
        `${r.code}: ${r.subject} | Grupo ${r.group} | ${r.semester}° | ${r.day} ${r.start}-${r.end} | Aula ${r.room} | ${r.period}`,
    ),
  ];
  for (const line of lines) {
    let rest = clean(line);
    while (rest) {
      let part = rest.slice(0, 150);
      while (regular.widthOfTextAtSize(part, 9) > 780) part = part.slice(0, -1);
      if (y < 30) {
        page = pdf.addPage([842, 595]);
        y = 563;
      }
      page.drawText(part, { x: 28, y, size: 9, font: regular });
      y -= 15;
      rest = rest.slice(part.length);
    }
  }
  pdf.getPages().forEach((page, i) =>
    page.drawText(`Página ${i + 1} de ${pdf.getPageCount()}`, {
      x: 28,
      y: 20,
      size: 8,
      font: regular,
    }),
  );
  pdf.setTitle(`Horario ${doc.teacherCode}`);
  pdf.setAuthor(SCHOOL);
  return pdf.save();
}
export function downloadPdf(bytes: Uint8Array, filename: string) {
  const blob = new Blob([new Uint8Array(bytes)], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
export function printTimetable(doc: TimetableDocument) {
  const w = window.open("", "_blank");
  if (!w) throw new Error("Permite abrir la ventana para imprimir.");
  const escape = (s: string) =>
    s.replace(
      /[&<>"']/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!,
    );
  w.document.write(
    `<html><head><title>Horario</title><style>@page{size:A4 landscape;margin:12mm}body{font:12px Arial;color:#10213d}table{border-collapse:collapse;width:100%}th,td{border:1px solid #ccc;padding:6px;text-align:left}tr{break-inside:avoid}thead{display:table-header-group}</style></head><body><h1>${SCHOOL}</h1><p>${INSTITUTION}</p><h2>${escape(doc.teacher)} · ${escape(doc.teacherCode)}</h2><table><thead><tr>${["Materia", "Clave", "Periodo", "Grupo", "Semestre", "Día", "Horario", "Aula"].map((x) => `<th>${x}</th>`).join("")}</tr></thead><tbody>${doc.rows.map((r) => `<tr>${[r.subject, r.code, r.period, r.group, String(r.semester), r.day, `${r.start}–${r.end}`, r.room].map((x) => `<td>${escape(x)}</td>`).join("")}</tr>`).join("")}</tbody></table></body></html>`,
  );
  w.document.close();
  w.focus();
  w.print();
}

export function openPdf(bytes: Uint8Array) {
  const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: "application/pdf" }));
  const a = document.createElement("a");
  a.href = url;
  a.target = "_blank";
  a.rel = "noopener";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
