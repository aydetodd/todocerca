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
export const terminalOptionKey = (option: { assignment_id: string; producto_id: string }) => `${option.assignment_id}:${option.producto_id}`;

// Only the existing direct-charge route families can be shown as Directos.
// No discounted passenger category is inferred from a passenger's identity.
export function terminalPassengerCounts(trips: { route_type: string; digital_count: number }[]) {
  return {
    total: trips.reduce((sum, trip) => sum + Number(trip.digital_count), 0),
    directos: trips.filter(trip => ['urbana', 'publica', 'taxi_colectivo'].includes(trip.route_type)).reduce((sum, trip) => sum + Number(trip.digital_count), 0),
    estudiantes: 0, terceraEdad: 0, sinCategoria1: 0, sinCategoria2: 0,
  };
}

export function terminalUnitDescription(unit: { descripcion?: string | null; marca?: string | null; modelo?: string | null; unit_name?: string | null }) {
  return unit.descripcion?.trim() || [unit.marca, unit.modelo].filter(Boolean).join(' ') || unit.unit_name?.trim() || 'Sin descripción registrada';
}

// Distance to the persisted endpoint, not an invented road distance or ETA.
export function terminalEndpointKm(position: { lat: number; lng: number } | null, lat: number | null, lng: number | null) {
  if (!position || lat === null || lng === null || ![position.lat, position.lng, lat, lng].every(Number.isFinite)) return null;
  const rad = (degrees: number) => degrees * Math.PI / 180;
  const a = Math.sin(rad(lat - position.lat) / 2) ** 2 + Math.cos(rad(position.lat)) * Math.cos(rad(lat)) * Math.sin(rad(lng - position.lng) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(Math.min(1, Math.max(0, a))));
}
export function terminalDailySummary<T extends { jornada_date?: string | null; fecha?: string; started_at?: string; inicio_at: string | null; fin_at: string | null }>(trips: T[], day: string) {
  const completed = trips.filter(t => (t.jornada_date ?? t.fecha) === day && t.fin_at !== null);
  return { totalTrips: completed.length, totalMinutes: Math.round(completed.reduce((sum, trip) => sum + Math.max(0, (Date.parse(trip.fin_at ?? '') - Date.parse(trip.inicio_at ?? '')) / 60000 || 0), 0)) };
}