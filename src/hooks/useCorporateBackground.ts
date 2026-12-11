import { useEffect } from 'react';

type CorporateBackgroundVariant = 'auth' | 'dashboard' | 'attendance' | 'content';

const PUBLIC_PREFIXES = ['/landing', '/comparativa', '/buscar-transporte', '/guia-formalizacion', '/verificar/'];
const FULLSCREEN_PREFIXES = ['/terminal-asistencia', '/terminal-chofer'];

function variantForPath(pathname: string): CorporateBackgroundVariant | null {
  const path = pathname.replace(/\/+$/, '') || '/';
  if (path === '/' || PUBLIC_PREFIXES.some(prefix => path.startsWith(prefix)) || FULLSCREEN_PREFIXES.some(prefix => path.startsWith(prefix))) return null;
  if (path === '/auth' || path === '/login' || path === '/reset-password' || path === '/rescate') return 'auth';
  if (path === '/home' || path === '/dashboard') return 'dashboard';
  if (path === '/asistencia') return 'attendance';
  return 'content';
}

export function useCorporateBackground(pathname: string | null) {
  useEffect(() => {
    if (pathname === null) return;
    const body = document.body;
    const variant = variantForPath(pathname);
    body.classList.toggle('corporate-background', variant !== null);
    if (variant) body.dataset.corporateBackground = variant;
    else delete body.dataset.corporateBackground;

    return () => {
      body.classList.remove('corporate-background');
      delete body.dataset.corporateBackground;
    };
  }, [pathname]);
}
