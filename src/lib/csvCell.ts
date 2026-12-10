/** Quote a CSV cell and neutralize spreadsheet formulas (=, +, -, @, tab, CR). */
export const csvCell = (value: unknown): string => {
  let text = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
};
