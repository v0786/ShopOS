/**
 * Serialize cells for spreadsheet applications without interpreting user input as formulas.
 *
 * A leading "=", "+", or "@" is always neutralized. A leading "-" is neutralized only when
 * it does not start a plain number, so ordinary values such as "-10 Main Road" stay readable.
 * Leading whitespace and control bytes are ignored when deciding, because spreadsheets skip
 * them before evaluating a cell.
 */
function stripLeadingBlanks(cell: string): string {
  let index = 0;
  while (index < cell.length && cell.charCodeAt(index) <= 32) index += 1;
  return cell.slice(index);
}

export function serializeCsv(rows: readonly (readonly unknown[])[]): string {
  return rows.map(row => row.map(value => {
    let cell = String(value ?? '');
    const candidate = stripLeadingBlanks(cell);
    const startsFormula = /^[=+@]/.test(candidate)
      || (/^-/.test(candidate) && !/^-\d+(?:\.\d+)?(?:\s|$)/.test(candidate));
    if (startsFormula) cell = `'${cell}`;
    return `"${cell.replaceAll('"', '""')}"`;
  }).join(',')).join('\r\n');
}
