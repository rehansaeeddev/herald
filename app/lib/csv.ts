/**
 * Minimal, dependency-free CSV parsing/serialising for contact import/export.
 * Handles the cases real merchant exports hit: quoted fields, escaped quotes
 * ("" inside a quoted field), and commas / newlines inside quotes. Not a full
 * RFC-4180 implementation, but correct for well-formed spreadsheet CSVs.
 */

/** Parses CSV text into rows of string cells. Blank rows are dropped. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let field = "";
  let row: string[] = [];
  let inQuotes = false;

  const endField = () => {
    row.push(field);
    field = "";
  };
  const endRow = () => {
    endField();
    rows.push(row);
    row = [];
  };

  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++; // skip the escaped quote
        } else {
          inQuotes = false;
        }
      } else {
        field += c;
      }
    } else if (c === '"') {
      inQuotes = true;
    } else if (c === ",") {
      endField();
    } else if (c === "\n") {
      endRow();
    } else if (c === "\r") {
      // ignore — handles \r\n; a lone \r is rare and treated as no-op
    } else {
      field += c;
    }
  }
  // Flush the trailing field/row (files often don't end with a newline).
  if (field.length > 0 || row.length > 0) endRow();

  return rows.filter((r) => r.some((cell) => cell.trim() !== ""));
}

/** Quotes a single cell if it contains a comma, quote or newline. */
function escapeCell(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

/** Serialises rows (header + data) into a CSV string. */
export function toCsv(rows: (string | number)[][]): string {
  return rows.map((r) => r.map((c) => escapeCell(String(c))).join(",")).join("\r\n");
}
