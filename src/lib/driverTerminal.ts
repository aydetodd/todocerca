export type TerminalDirection = 'AB' | 'BA';
export type TerminalScanResult = { ok: boolean; tipo?: 'sube' | 'baja' | 'pago'; geocerca?: string; error?: string };

export function terminalVerdict(result: TerminalScanResult) {
  if (!result.ok) {
    const error = (result.error ?? '').toLowerCase();
    const title = error.includes('saldo') ? 'Saldo insuficiente'
      : error.includes('gps') ? 'Esperando ubicación GPS'
      : error.includes('parada') || error.includes('geocerca') ? 'Fuera de la parada de cobro'
      : error.includes('momento') || error.includes('registrada') ? 'Tarjeta ya registrada; espera un momento'
      : error.includes('red') ? 'Sin conexión. No se confirmó el cobro'
      : 'Tarjeta inválida o no disponible';
    return { tone: 'error' as const, title, detail: 'No autorizado' };
  }
  if (result.tipo === 'sube') return { tone: 'standby' as const, title: 'Subida registrada (Origen)', detail: 'Esperando punto de bajada…' };
  if (result.tipo === 'baja') return { tone: 'success' as const, title: 'Cobro finalizado por tramos', detail: 'Bajada registrada' };
  return { tone: 'success' as const, title: 'Cobro exitoso', detail: 'Cobro directo' };
}

export function terminalRouteAllowed(driverType: string, routeType: string, unitType: string) {
  if (driverType !== unitType) return false;
  return driverType === 'publico' ? ['urbana', 'publica'].includes(routeType)
    : driverType === 'foraneo' ? routeType === 'foranea'
    : driverType === 'taxi_colectivo' && routeType === 'taxi_colectivo';
}

export const terminalDirectionLabel = (direction: TerminalDirection | null) => direction === 'BA' ? 'B → A' : 'A → B';
export function terminalDailySummary<T extends { jornada_date?: string | null; fecha?: string; started_at?: string; inicio_at: string | null; fin_at: string | null }>(trips: T[], day: string) {
  const completed = trips.filter(t => (t.jornada_date ?? t.fecha) === day && t.fin_at !== null);
  return { totalTrips: completed.length, totalMinutes: Math.round(completed.reduce((sum, trip) => sum + Math.max(0, (Date.parse(trip.fin_at ?? '') - Date.parse(trip.inicio_at ?? '')) / 60000 || 0), 0)) };
}