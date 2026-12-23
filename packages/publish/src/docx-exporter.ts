import {
  Document,
  Paragraph,
  TextRun,
  HeadingLevel,
  AlignmentType,
  Packer,
  Footer,
  PageNumber,
  NumberFormat,
  Table,
  TableRow,
  TableCell,
  WidthType,
  BorderStyle,
} from "docx";

/** Markdown tablo satırını hücrelere böler: "| a | b |" -> ["a", "b"] */
export function splitTableRow(line: string): string[] {
  let trimmed = line.trim();
  if (trimmed.startsWith("|")) trimmed = trimmed.slice(1);
  if (trimmed.endsWith("|")) trimmed = trimmed.slice(0, -1);
  return trimmed.split("|").map((cell) => cell.trim());
}

/** "|---|:---:|" gibi hizalama/ayraç satırlarını tanır */
export function isTableSeparator(line: string): boolean {
  const cells = splitTableRow(line);
  return cells.length > 0 && cells.every((c) => /^:?-{2,}:?$/.test(c));
}

function buildTable(rows: string[][]): Table {
  const columnCount = Math.max(...rows.map((r) => r.length));
  const border = { style: BorderStyle.SINGLE, size: 4, color: "94A3B8" };
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: border,
      bottom: border,
      left: border,
      right: border,
      insideHorizontal: border,
      insideVertical: border,
    },
    rows: rows.map(
      (cells, rowIdx) =>
        new TableRow({
          tableHeader: rowIdx === 0,
          children: Array.from({ length: columnCount }, (_, i) =>
            new TableCell({
              children: [
                new Paragraph({
                  children: rowIdx === 0
                    ? [new TextRun({ text: (cells[i] ?? "").replace(/\*\*/g, ""), bold: true })]
                    : parseInlineFormatting(cells[i] ?? ""),
                }),
              ],
            })
          ),
        })
    ),
  });
}

export async function convertMarkdownToDocx(markdownText: string): Promise<Buffer> {
  const lines = markdownText.split("\n");
  const children: (Paragraph | Table)[] = [];

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const line = rawLine.trim();

    if (!line) {
      // Boş satır -> boşluk paragrafı
      children.push(new Paragraph({ spacing: { after: 120 } }));
      continue;
    }

    // Markdown tablo (| a | b |) -> Word tablosu
    if (line.startsWith("|")) {
      const tableRows: string[][] = [];
      let j = i;
      while (j < lines.length && lines[j].trim().startsWith("|")) {
        const rowLine = lines[j].trim();
        if (!isTableSeparator(rowLine)) tableRows.push(splitTableRow(rowLine));
        j++;
      }
      if (tableRows.length > 0) {
        children.push(buildTable(tableRows));
        children.push(new Paragraph({ spacing: { after: 120 } }));
      }
      i = j - 1;
      continue;
    }

    // Heading 1 (# Başlık)
    if (line.startsWith("# ")) {
      const headingText = line.substring(2).trim();
      children.push(
        new Paragraph({
          text: headingText,
          heading: HeadingLevel.HEADING_1,
          alignment: AlignmentType.CENTER,
          spacing: { before: 240, after: 200 },
        })
      );
      continue;
    }

    // Heading 2 (## Başlık)
    if (line.startsWith("## ")) {
      const headingText = line.substring(3).trim();
      children.push(
        new Paragraph({
          text: headingText,
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 280, after: 140 },
        })
      );
      continue;
    }

    // Heading 3 (### Başlık)
    if (line.startsWith("### ")) {
      const headingText = line.substring(4).trim();
      children.push(
        new Paragraph({
          text: headingText,
          heading: HeadingLevel.HEADING_3,
          spacing: { before: 200, after: 100 },
        })
      );
      continue;
    }

    // Blockquote (> Uyarı / Not)
    if (line.startsWith("> ")) {
      const content = line.substring(2).trim();
      children.push(
        new Paragraph({
          children: parseInlineFormatting(content),
          spacing: { before: 100, after: 100 },
        })
      );
      continue;
    }

    // Bullet List (- veya *)
    if (line.startsWith("- ") || line.startsWith("* ")) {
      const content = line.substring(2).trim();
      children.push(
        new Paragraph({
          children: parseInlineFormatting(content),
          bullet: { level: 0 },
          spacing: { after: 80 },
        })
      );
      continue;
    }

    // Numbered List (1. veya 2.)
    const numberedMatch = line.match(/^(\d+)\.\s+(.*)$/);
    if (numberedMatch) {
      const content = numberedMatch[2].trim();
      children.push(
        new Paragraph({
          children: [
            new TextRun({ text: `${numberedMatch[1]}. `, bold: true }),
            ...parseInlineFormatting(content),
          ],
          spacing: { after: 80 },
        })
      );
      continue;
    }

    // Normal Paragraf
    children.push(
      new Paragraph({
        children: parseInlineFormatting(line),
        alignment: AlignmentType.JUSTIFIED,
        spacing: { line: 276, after: 140 }, // 1.15 satır aralığı, paragraf sonrası boşluk
      })
    );
  }

  const doc = new Document({
    styles: {
      default: {
        document: {
          run: {
            font: "Calibri",
            size: 24, // 12pt (docx kütüphanesinde half-points: 24 = 12pt)
            color: "111827",
          },
        },
        heading1: {
          run: {
            font: "Calibri",
            size: 36, // 18pt
            bold: true,
            color: "1E293B",
          },
        },
        heading2: {
          run: {
            font: "Calibri",
            size: 28, // 14pt
            bold: true,
            color: "0F172A",
          },
        },
        heading3: {
          run: {
            font: "Calibri",
            size: 24, // 12pt
            bold: true,
            color: "334155",
          },
        },
      },
    },
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: 1440, // 1 inch (2.54 cm)
              right: 1440,
              bottom: 1440,
              left: 1440,
            },
          },
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    children: [PageNumber.CURRENT],
                    size: 18,
                    color: "64748B",
                  }),
                ],
              }),
            ],
          }),
        },
        children,
      },
    ],
  });

  return await Packer.toBuffer(doc);
}

export function parseInlineFormatting(text: string): TextRun[] {
  const runs: TextRun[] = [];
  // Basit Markdown bold / italic parser (**kalın**, *italik*, _italik_)
  const regex = /(\*\*.*?\*\*|\*.*?\*|_.*?_|[^_*]+)/g;
  let match;

  while ((match = regex.exec(text)) !== null) {
    const chunk = match[0];
    if (chunk.startsWith("**") && chunk.endsWith("**") && chunk.length >= 4) {
      runs.push(
        new TextRun({
          text: chunk.slice(2, -2),
          bold: true,
        })
      );
    } else if (
      (chunk.startsWith("*") && chunk.endsWith("*") && chunk.length >= 2) ||
      (chunk.startsWith("_") && chunk.endsWith("_") && chunk.length >= 2)
    ) {
      runs.push(
        new TextRun({
          text: chunk.slice(1, -1),
          italics: true,
        })
      );
    } else {
      runs.push(
        new TextRun({
          text: chunk,
        })
      );
    }
  }

  if (runs.length === 0) {
    runs.push(new TextRun({ text }));
  }

  return runs;
}
