import { useEffect, useRef } from 'react';

/** Main entry script of an HTML document (Vite emits one module script per build). */
export function terminalEntryScript(html: string): string | null {
  const match = html.match(/<script[^>]+type="module"[^>]+src="([^"]+)"/i) ?? html.match(/<script[^>]+src="([^"]+)"[^>]+type="module"/i);
  return match ? match[1] : null;
}

function currentEntryScript(): string | null {
  const el = document.querySelector<HTMLScriptElement>('script[type="module"][src]');
  return el ? el.getAttribute('src') : null;
}

/**
 * Kiosk terminals stay open for hours, so a published update never reaches them.
 * Poll the app shell and reload once a new build is live and the terminal is idle.
 */
export function useTerminalAutoUpdate(isIdle: () => boolean) {
  const idleRef = useRef(isIdle);
  idleRef.current = isIdle;
  useEffect(() => {
    const loaded = currentEntryScript();
    if (!loaded || loaded.startsWith('/src/')) return; // dev server: hot reload already applies changes
    let pending = false;
    const check = async () => {
      if (!pending) {
        try {
          const res = await fetch(`/?terminal-version=${Date.now()}`, { cache: 'no-store' });
          const latest = res.ok ? terminalEntryScript(await res.text()) : null;
          if (latest && latest !== loaded) pending = true;
        } catch { /* offline: try again later */ }
      }
      if (pending && idleRef.current()) window.location.reload();
    };
    const interval = window.setInterval(() => void check(), 60000);
    const visible = () => { if (document.visibilityState === 'visible') void check(); };
    document.addEventListener('visibilitychange', visible);
    window.addEventListener('online', visible);
    void check();
    return () => { window.clearInterval(interval); document.removeEventListener('visibilitychange', visible); window.removeEventListener('online', visible); };
  }, []);
}
