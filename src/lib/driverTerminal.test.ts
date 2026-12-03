import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { terminalDefaultView, terminalNavOrder, terminalViewOnVisibility, terminalLoginEmails } from './driverTerminal';
import { terminalDailySummary, terminalRouteAllowed, terminalVerdict, terminalUnitDescription, terminalUnitEconomicNumber, terminalOptionKey, terminalEndpointKm, terminalPassengerCounts, terminalTripDuration, terminalTripPoints, terminalVehicleStyle, terminalSelectedOption, terminalJournalRows, terminalPauseLabel } from './driverTerminal';

test('la terminal abre y vuelve al lector QR al reanudarse, sin cambiar pestaña al ocultarse', () => {
  assert.equal(terminalDefaultView, 'lector');
  assert.equal(terminalNavOrder[0], 'lector');
  assert.equal(terminalViewOnVisibility('panel', 'visible'), 'lector');
  assert.equal(terminalViewOnVisibility('mapa', 'visible'), 'lector');
  assert.equal(terminalViewOnVisibility('lector', 'visible'), 'lector');
  assert.equal(terminalViewOnVisibility('mapa', 'hidden'), 'mapa');
});

test('el acceso por teléfono prioriza el correo registrado y normaliza lada 52 sin duplicados', () => {
  assert.deepEqual(terminalLoginEmails('+52 644 101 7252', 'chofer@ejemplo.mx'), ['chofer@ejemplo.mx', '526441017252@todocerca.app', '6441017252@todocerca.app']);
  assert.deepEqual(terminalLoginEmails('6441017252', '6441017252@todocerca.app'), ['6441017252@todocerca.app']);
});

test('terminal solo admite las tres familias solicitadas y no cruza rutas/unidades', () => {
  assert.equal(terminalRouteAllowed('publico', 'urbana', 'publico'), true);
  assert.equal(terminalRouteAllowed('foraneo', 'foranea', 'foraneo'), true);
  assert.equal(terminalRouteAllowed('taxi_colectivo', 'taxi_colectivo', 'taxi_colectivo'), true);
  assert.equal(terminalRouteAllowed('publico', 'foranea', 'publico'), false);
  assert.equal(terminalRouteAllowed('foraneo', 'foranea', 'publico'), false);
  assert.equal(terminalRouteAllowed('privado', 'privada', 'privado'), false);
  assert.equal(terminalRouteAllowed('taxi', 'taxi', 'taxi'), false);
});
test('veredictos no revelan saldos ni tarifas del mensaje heredado', () => {
  const verdict = terminalVerdict({ ok: false, error: 'Saldo insuficiente. Saldo: $27.50 · pasaje: $9.00' });
  assert.equal(verdict.title, 'Pago incorrecto');
  assert.equal(verdict.detail, 'Saldo insuficiente');
  assert.equal(JSON.stringify(verdict).includes('27.50'), false);
  assert.equal(JSON.stringify(verdict).includes('$'), false);
});
test('subida foránea solo registra espera y bajada confirma cobro', () => {
  assert.equal(terminalVerdict({ ok: true, tipo: 'sube' }).tone, 'standby');
  assert.equal(terminalVerdict({ ok: true, tipo: 'baja' }).tone, 'success');
  assert.equal(terminalVerdict({ ok: true, tipo: 'pago' }).title, 'Pago exitoso');
  assert.equal(terminalVerdict({ ok: true, tipo: 'pago' }).detail, 'Pago completo');
  assert.equal(terminalVerdict({ ok: true, tipo: 'pago', categoria: 'estudiante' }).detail, 'Estudiante');
  assert.equal(terminalVerdict({ ok: true, tipo: 'pago', categoria: 'tercera_edad' }).detail, 'Tercera edad');
});
test('reporte diario reúne mañana y noche de sesiones diferentes, no otro día', () => {
  const summary = terminalDailySummary([
    { jornada_date: '2026-11-29', inicio_at: '2026-11-29T10:28:00-07:00', fin_at: '2026-11-29T10:56:00-07:00' },
    { jornada_date: '2026-11-29', inicio_at: '2026-11-29T11:04:00-07:00', fin_at: '2026-11-29T11:40:00-07:00' },
    { jornada_date: '2026-11-28', inicio_at: '2026-11-28T10:00:00-07:00', fin_at: '2026-11-28T11:00:00-07:00' },
  ], '2026-11-29');
  assert.deepEqual(summary, { totalTrips: 2, totalMinutes: 64 });
});
test('unidad lee la descripción real aunque marca y modelo estén vacíos', () => {
  assert.equal(terminalUnitDescription({ descripcion: 'S a ia 98', marca: null, modelo: null, unit_name: 'Trek05' }), 'S a ia 98');
  assert.equal(terminalUnitDescription({ marca: 'Mercedes Benz', modelo: '2015' }), 'Mercedes Benz 2015');
});
test('dos rutas de la misma asignación tienen claves distintas sin cambiar unidad', () => {
  assert.notEqual(terminalOptionKey({ assignment_id: 'asignada', producto_id: 'ruta-1' }), terminalOptionKey({ assignment_id: 'asignada', producto_id: 'ruta-3' }));
});
test('la terminal sigue la ruta y unidad confirmadas al llegar una nueva asignación', () => {
  const oldOption = { assignment_id: 'ayer', chofer_id: 'X men', producto_id: 'Ruta 3', unidad_id: 'Trek05', is_assigned: false };
  const assigned = { ...oldOption, assignment_id: 'hoy', producto_id: 'Ruta 1 Blvd -200', is_assigned: true };
  assert.equal(terminalSelectedOption([assigned], null, terminalOptionKey(oldOption))?.producto_id, 'Ruta 1 Blvd -200');
  assert.equal(terminalSelectedOption([assigned], { chofer_id: 'X men', producto_id: assigned.producto_id, unidad_id: 'Trek05' }, '')?.unidad_id, 'Trek05');
});
test('un viaje que todavía está en Ruta 3 no se presenta como Ruta 1 antes de confirmar el cambio', () => {
  const oldOption = { assignment_id: 'hoy', chofer_id: 'X men', producto_id: 'Ruta 3', unidad_id: 'Trek05', is_assigned: false };
  const assigned = { ...oldOption, producto_id: 'Ruta 1 Blvd -200', is_assigned: true };
  assert.equal(terminalSelectedOption([oldOption, assigned], oldOption, terminalOptionKey(assigned))?.producto_id, 'Ruta 3');
});
test('kilómetros solo se calculan con GPS y destino reales', () => {
  assert.equal(terminalEndpointKm(null, 27, -110), null);
  assert.equal(terminalEndpointKm({ lat: 27, lng: -110 }, null, -110), null);
  assert.equal(terminalEndpointKm({ lat: 27, lng: -110 }, 27, -110), 0);
  assert.ok(Math.abs((terminalEndpointKm({ lat: 0, lng: 0 }, 0, 1) ?? 0) - 111.195) < 0.001);
});
test('los cobros urbanos directos suman los pasajeros reales de todos los viajes', () => {
  const counts = terminalPassengerCounts([{ route_type: 'urbana', digital_count: 7 }, { route_type: 'urbana', digital_count: 4 }]);
  assert.equal(counts.total, 11);
  assert.equal(counts.directos, 11);
});
test('las cuatro categorías todavía sin descuentos permanecen en cero', () => {
  const counts = terminalPassengerCounts([{ route_type: 'urbana', digital_count: 11 }]);
  assert.deepEqual([counts.estudiantes, counts.terceraEdad, counts.sinCategoria1, counts.sinCategoria2], [0, 0, 0, 0]);
});
test('los cobros foráneos por tramos no se presentan como directos', () => {
  const counts = terminalPassengerCounts([{ route_type: 'foranea', digital_count: 5 }]);
  assert.equal(counts.total, 5);
  assert.equal(counts.directos, 0);
});
test('número económico usa numero_economico o nombre real de la unidad', () => {
  assert.equal(terminalUnitEconomicNumber({ numero_economico: '42', unit_name: 'Trek05' }), '42');
  assert.equal(terminalUnitEconomicNumber({ numero_economico: null, unit_name: 'Trek05' }), 'Trek05');
});
test('viaje en curso no inventa duración y viajes cerrados muestran H:mm con puntos A/B', () => {
  assert.equal(terminalTripDuration('2026-11-29T10:36:00-07:00', null), '');
  assert.equal(terminalTripDuration('2026-11-29T09:15:00-07:00', '2026-11-29T10:30:00-07:00'), '1:15');
  assert.equal(terminalTripDuration('2026-11-29T07:45:00-07:00', '2026-11-29T09:02:00-07:00'), '1:17');
  assert.deepEqual(terminalTripPoints('AB'), { start: 'A', end: 'B' });
  assert.deepEqual(terminalTripPoints('BA'), { start: 'B', end: 'A' });
});
test('cada familia de transporte usa el ícono del color original de la app', () => {
  assert.equal(terminalVehicleStyle('urbana'), 'camion_blanco');
  assert.equal(terminalVehicleStyle('taxi_colectivo'), 'taxi_blanco');
  assert.equal(terminalVehicleStyle('taxi'), 'taxi_blanco');
  assert.equal(terminalVehicleStyle('foranea'), 'camion_azul');
  assert.equal(terminalVehicleStyle('privada'), 'camion_amarillo');
});
test('pausa de descanso aparece arriba mientras está apagada y conserva el viaje pausado sin cerrarlo', () => {
  const rows = terminalJournalRows(
    [
      { id: 't2', numero_viaje: 2, estado: 'en_curso', inicio_at: '2026-11-30T09:15:00-07:00', fin_at: null, direccion: 'AB', session_id: 's1' },
      { id: 't1', numero_viaje: 1, estado: 'completado', inicio_at: '2026-11-30T08:00:00-07:00', fin_at: '2026-11-30T09:10:00-07:00', direccion: 'BA', session_id: 's1' },
    ],
    [{ id: 'p1', reason: 'break', started_at: '2026-11-30T09:42:00-07:00', ended_at: null, viaje_id: 't2' }],
    null,
  );
  assert.equal(rows[0]?.kind, 'pause');
  assert.equal(rows[0]?.kind === 'pause' && rows[0].label, 'Descanso');
  assert.equal(rows[1]?.kind, 'trip');
  assert.equal(rows[1]?.kind === 'trip' && rows[1].numero_viaje, 2);
  assert.equal(rows[1]?.kind === 'trip' && rows[1].isPaused, true);
});
test('al encender tras descanso el mismo viaje vuelve arriba y el descanso queda registrado con su tiempo', () => {
  const rows = terminalJournalRows(
    [
      { id: 't2', numero_viaje: 2, estado: 'en_curso', inicio_at: '2026-11-30T09:15:00-07:00', fin_at: null, direccion: 'AB', session_id: 's2' },
      { id: 't1', numero_viaje: 1, estado: 'completado', inicio_at: '2026-11-30T08:00:00-07:00', fin_at: '2026-11-30T09:10:00-07:00', direccion: 'BA', session_id: 's1' },
    ],
    [{ id: 'p1', reason: 'break', started_at: '2026-11-30T09:42:00-07:00', ended_at: '2026-11-30T10:02:00-07:00', viaje_id: 't2' }],
    's2',
  );
  assert.equal(rows[0]?.kind === 'trip' && rows[0].numero_viaje === 2 && rows[0].isCurrent, true);
  assert.equal(rows[1]?.kind === 'pause' && rows[1].label === 'Descanso' && !rows[1].isOpen, true);
  assert.equal(terminalTripDuration('2026-11-30T09:42:00-07:00', '2026-11-30T10:02:00-07:00'), '0:20');
  assert.equal(terminalPauseLabel('mechanical'), 'Mecánico');
});