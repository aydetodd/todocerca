/** Presentation-only release boundary; never changes balances or server authorization. */
export const PAUSED_MODULE_PATHS = [
  '/qard', '/saldo', '/wallet/familiar', '/panel/qard-maestra',
  '/fletes',
  '/eventos', '/pase', '/validar-evento', '/suscripciones', '/donar', '/extraviados',
] as const;
export function isModulePaused(pathname: string, search = ''): boolean {
  const path = pathname.replace(/\/+$/, '') || '/';
  return PAUSED_MODULE_PATHS.some(prefix => path === prefix || path.startsWith(`${prefix}/`));
}
export function isProfileSectionAvailable(section: string): boolean {
  return ['perfil', 'tracking', 'rutas_privadas', 'productos', 'apartados', 'citas', 'horarios'].includes(section);
}
