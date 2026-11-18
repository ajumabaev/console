import type { ExportFormat } from "@/content/dashboard/export";

export type ExportColumn = {
  key: string;
  label: string;
};

export type ExportRow = Record<string, string | number | null | undefined>;

function escapeCsvCell(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

function cellText(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  return String(value);
}

function toCsv(columns: ExportColumn[], rows: ExportRow[]): string {
  const header = columns.map((col) => escapeCsvCell(col.label)).join(",");
  const body = rows.map((row) =>
    columns.map((col) => escapeCsvCell(cellText(row[col.key]))).join(","),
  );
  return `\uFEFF${[header, ...body].join("\n")}`;
}

function toJson(columns: ExportColumn[], rows: ExportRow[]): string {
  const data = rows.map((row) => {
    const item: Record<string, string | number> = {};
    for (const col of columns) {
      const value = row[col.key];
      item[col.label] = value === null || value === undefined ? "" : value;
    }
    return item;
  });
  return `${JSON.stringify(data, null, 2)}\n`;
}

/** SpreadsheetML that Excel opens; light enough without a dependency. */
function toSpreadsheetXml(columns: ExportColumn[], rows: ExportRow[]): string {
  const headerCells = columns
    .map(
      (col) =>
        `<Cell><Data ss:Type="String">${escapeXml(col.label)}</Data></Cell>`,
    )
    .join("");
  const bodyRows = rows
    .map((row) => {
      const cells = columns
        .map((col) => {
          const raw = row[col.key];
          if (typeof raw === "number" && Number.isFinite(raw)) {
            return `<Cell><Data ss:Type="Number">${raw}</Data></Cell>`;
          }
          return `<Cell><Data ss:Type="String">${escapeXml(cellText(raw))}</Data></Cell>`;
        })
        .join("");
      return `<Row>${cells}</Row>`;
    })
    .join("");

  return `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Worksheet ss:Name="Export">
  <Table>
   <Row>${headerCells}</Row>
   ${bodyRows}
  </Table>
 </Worksheet>
</Workbook>`;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function extensionFor(format: ExportFormat): string {
  if (format === "csv") return "csv";
  if (format === "json") return "json";
  return "xls";
}

function mimeFor(format: ExportFormat): string {
  if (format === "csv") return "text/csv;charset=utf-8";
  if (format === "json") return "application/json;charset=utf-8";
  return "application/vnd.ms-excel;charset=utf-8";
}

export function downloadExportFile(options: {
  filename: string;
  format: ExportFormat;
  columns: ExportColumn[];
  rows: ExportRow[];
}): void {
  const { filename, format, columns, rows } = options;
  const content =
    format === "csv"
      ? toCsv(columns, rows)
      : format === "json"
        ? toJson(columns, rows)
        : toSpreadsheetXml(columns, rows);

  const blob = new Blob([content], { type: mimeFor(format) });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  const safeName = filename.replace(/[^\w.-]+/g, "-").replace(/-+/g, "-");
  anchor.href = url;
  anchor.download = `${safeName}.${extensionFor(format)}`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
