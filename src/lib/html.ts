/** Escape text before inserting it into an HTML string (Leaflet popups, print windows, SVG icons). */
export const escapeHtml = (value: unknown): string =>
  String(value ?? '').replace(/[&<>"'`]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' }[ch] as string));

/** JSON argument safe inside a single-quoted inline handler attribute. */
export const jsArg = (value: unknown): string =>
  JSON.stringify(value ?? null).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026').replace(/'/g, '\\u0027');
