/** Presentation-only release boundary; never changes balances or server authorization. */
export const PAUSED_MODULE_PATHS = [
  '/qard', '/saldo', '/wallet/familiar', '/panel/qard-maestra',
  '/mis-productos', '/gestion-pedidos', '/proveedor', '/fletes',
  '/eventos', '/pase', '/validar-evento', '/suscripciones', '/donar', '/extraviados',
] as const;
export function isModulePaused(pathname: string, search = ''): boolean {
  const path = pathname.replace(/\/+$/, '') || '/';
  if (path === '/search') return new URLSearchParams(search).get('category') !== 'rutas';
  if (/^\/\d+$/.test(path)) return true;
  return PAUSED_MODULE_PATHS.some(prefix => path === prefix || path.startsWith(`${prefix}/`));
}
export function isProfileSectionAvailable(section: string): boolean {
  return ['perfil', 'tracking', 'rutas_privadas'].includes(section);
}
