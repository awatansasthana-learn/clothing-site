/**
 * Formula-injection-safe RFC-4180 CSV serializer and client download utility.
 * Neutralizes cells starting with =, +, -, @, \t, or \r to protect spreadsheet users.
 */
export function csvEscapeCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  let str = String(value);

  // Neutralize CSV formula injection (OWASP CSV Injection defense)
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }

  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function toCsvString(
  headers: string[],
  rows: Array<Array<unknown>>,
): string {
  const lines = [
    headers.map(csvEscapeCell).join(','),
    ...rows.map((row) => row.map(csvEscapeCell).join(',')),
  ];
  return lines.join('\r\n');
}

export function downloadCsvFile(
  filename: string,
  headers: string[],
  rows: Array<Array<unknown>>,
): void {
  const csv = toCsvString(headers, rows);
  // Prepend UTF-8 BOM so Excel displays INR (₹) cleanly
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
