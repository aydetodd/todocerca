export type TerminalDirection = 'AB' | 'BA';
export type TerminalView = 'panel' | 'mapa' | 'lector';
export const terminalDefaultView: TerminalView = 'lector';
export const terminalNavOrder: readonly TerminalView[] = ['lector', 'panel', 'mapa'];
export const terminalViewOnVisibility = (view: TerminalView, visibility: DocumentVisibilityState): TerminalView => visibility === 'visible' ? terminalDefaultView : view;

export function terminalLoginEmails(phone: string, resolvedEmail?: string | null): string[] {
  const candidates = new Set<string>();
  if (resolvedEmail?.trim()) candidates.add(resolvedEmail.trim());
  const digits = phone.replace(/\D/g, '');
  if (digits) candidates.add(`${digits}@todocerca.app`);
  if (digits.startsWith('52') && digits.length > 10) candidates.add(`${digits.slice(2)}@todocerca.app`);
  return Array.from(candidates);
}
export type TerminalScanResult = { ok: boolean; tipo?: 'sube' | 'baja' | 'pago'; categoria?: string | null; geocerca?: string; error?: string };
export type TerminalVehicleStyle = 'camion_blanco' | 'taxi_blanco' | 'camion_azul' | 'camion_amarillo';
export type TerminalStopReason = 'break' | 'mechanical' | 'end_of_shift';
export type TerminalPause = { id: string; reason: 'break' | 'mechanical'; started_at: string; ended_at: string | null; viaje_id: string | null };
export type TerminalJournalRow =
  | { kind: 'trip'; id: string; numero_viaje: number; direccion: TerminalDirection | null; inicio_at: string | null; fin_at: string | null; isCurrent: boolean; isPaused: boolean; sortAt: number }
  | { kind: 'pause'; id: string; label: string; started_at: string; ended_at: string | null; isOpen: boolean; sortAt: number };

export const terminalPauseLabel = (reason: 'break' | 'mechanical') => reason === 'mechanical' ? 'Mecánico' : 'Descanso';

export function terminalJournalRows<T extends { id: string; numero_viaje: number; estado: string; inicio_at: string | null; fin_at: string | null; direccion: TerminalDirection | null; session_id: string | null }>(
  trips: T[],
  pauses: TerminalPause[],
  activeSessionId: string | null,
): TerminalJournalRow[] {
  const tripRows: TerminalJournalRow[] = trips
    .filter(trip => trip.estado === 'en_curso' || trip.estado === 'completado')
    .map(trip => {
      const isCurrent = Boolean(activeSessionId && trip.session_id === activeSessionId && trip.estado === 'en_curso');
      const isPaused = !isCurrent && trip.estado === 'en_curso';
      const sortAt = Date.parse(trip.fin_at ?? trip.inicio_at ?? '') || 0;
      return { kind: 'trip', id: trip.id, numero_viaje: trip.numero_viaje, direccion: trip.direccion, inicio_at: trip.inicio_at, fin_at: trip.fin_at, isCurrent, isPaused, sortAt };
    });
  const pauseRows: TerminalJournalRow[] = pauses.map(pause => ({
    kind: 'pause', id: pause.id, label: terminalPauseLabel(pause.reason),
    started_at: pause.started_at, ended_at: pause.ended_at, isOpen: pause.ended_at === null,
    sortAt: Date.parse(pause.ended_at ?? pause.started_at) || 0,
  }));
  const rank = (row: TerminalJournalRow) => row.kind === 'pause' && row.isOpen ? 3
    : row.kind === 'trip' && row.isCurrent ? 2
    : row.kind === 'trip' && row.isPaused ? 1 : 0;
  return [...tripRows, ...pauseRows].sort((a, b) => {
    const diff = rank(b) - rank(a);
    if (diff !== 0) return diff;
    if (b.sortAt !== a.sortAt) return b.sortAt - a.sortAt;
    if (a.kind === 'trip' && b.kind === 'trip') return b.numero_viaje - a.numero_viaje;
    return 0;
  });
}

function terminalFareCategory(categoria?: string | null) {
  const normalized = (categoria ?? '').trim().toLowerCase();
  if (normalized === 'estudiante') return 'Estudiante';
  if (normalized === 'tercera_edad' || normalized === '3ra_edad') return 'Tercera edad';
  return 'Pago completo';
}

export function terminalVerdict(result: TerminalScanResult) {
  if (!result.ok) {
    const error = (result.error ?? '').toLowerCase();
    const detail = error.includes('saldo') ? 'Saldo insuficiente'
      : error.includes('gps') ? 'Esperando ubicación GPS'
      : error.includes('parada') || error.includes('geocerca') ? 'Fuera de la parada de cobro'
      : error.includes('momento') || error.includes('registrada') ? 'Tarjeta ya registrada; espera un momento'
      : error.includes('red') ? 'Sin conexión. No se confirmó el cobro'
      : 'Tarjeta inválida o no disponible';
    return { tone: 'error' as const, title: 'Pago incorrecto', detail };
  }
  if (result.tipo === 'sube') return { tone: 'standby' as const, title: 'Subida registrada', detail: 'Origen · esperando bajada' };
  if (result.tipo === 'baja') return { tone: 'success' as const, title: 'Pago exitoso', detail: terminalFareCategory(result.categoria) };
  return { tone: 'success' as const, title: 'Pago exitoso', detail: terminalFareCategory(result.categoria) };
}

export function terminalRouteAllowed(driverType: string, routeType: string, unitType: string) {
  if (driverType !== unitType) return false;
  return driverType === 'publico' ? ['urbana', 'publica'].includes(routeType)
    : driverType === 'foraneo' ? routeType === 'foranea'
    : driverType === 'taxi_colectivo' && routeType === 'taxi_colectivo';
}

export const terminalDirectionLabel = (direction: TerminalDirection | null) => direction === 'BA' ? 'B → A' : 'A → B';
export const terminalOptionKey = (option: { assignment_id: string; producto_id: string }) => `${option.assignment_id}:${option.producto_id}`;
export function terminalSelectedOption<T extends { assignment_id: string; chofer_id: string; producto_id: string; unidad_id: string; is_assigned: boolean }>(options: T[], session: { chofer_id: string; producto_id: string; unidad_id: string } | null, selection: string) {
  if (session) return options.find(option => option.chofer_id === session.chofer_id && option.producto_id === session.producto_id && option.unidad_id === session.unidad_id);
  return options.find(option => terminalOptionKey(option) === selection) ?? options.find(option => option.is_assigned) ?? options[0];
}

export function terminalOperationError(error: unknown) {
  const value = error as { message?: string; code?: string } | null;
  const message = value?.message?.toLowerCase() ?? '';
  if (message.includes('pendientes de bajada')) return 'Hay pasajeros pendientes de bajada. Registra su salida antes de continuar.';
  if (message.includes('viaje abierto')) return 'Hay un viaje en otra ruta o unidad. Continúa su ruta antes de cambiar.';
  if (message.includes('otro chofer')) return 'Esta unidad está operando con otro chofer.';
  if (message.includes('asignaci') || message.includes('no asignada') || message.includes('familia')) return 'La asignación cambió. Revisa la ruta y unidad actualizadas.';
  if (message.includes('sesión') || message.includes('unauthorized') || value?.code === '42501') return 'Tu acceso cambió. Vuelve a entrar a la terminal.';
  if (value?.code?.startsWith('PGRST') || value?.code === '42702' || value?.code === '42703') return 'La terminal no pudo guardar el cambio. No es un fallo de tu conexión.';
  return 'No se pudo confirmar el cambio. Intenta de nuevo; si continúa, vuelve a entrar a la terminal.';
}
export const terminalTripPoints = (direction: TerminalDirection | null) => direction === 'BA' ? { start: 'B', end: 'A' } : { start: 'A', end: 'B' };

export function terminalUnitEconomicNumber(unit: { numero_economico?: string | null; unit_name?: string | null }) {
  return unit.numero_economico?.trim() || unit.unit_name?.trim() || '—';
}

export function terminalTripDuration(inicioAt: string | null, finAt: string | null) {
  if (!inicioAt || !finAt) return '';
  const startMs = Date.parse(inicioAt);
  const endMs = Date.parse(finAt);
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs < startMs) return '';
  const totalMinutes = Math.round((endMs - startMs) / 60000);
  return `${Math.floor(totalMinutes / 60)}:${String(totalMinutes % 60).padStart(2, '0')}`;
}

export function terminalVehicleStyle(routeType: string | null): TerminalVehicleStyle {
  if (routeType === 'taxi_colectivo' || routeType === 'taxi') return 'taxi_blanco';
  if (routeType === 'foranea' || routeType === 'foraneo') return 'camion_azul';
  if (routeType === 'privada' || routeType === 'privado') return 'camion_amarillo';
  return 'camion_blanco';
}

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