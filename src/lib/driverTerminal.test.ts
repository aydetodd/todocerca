import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { terminalDailySummary, terminalRouteAllowed, terminalVerdict } from './driverTerminal';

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
  assert.equal(verdict.title, 'Saldo insuficiente');
  assert.equal(JSON.stringify(verdict).includes('27.50'), false);
  assert.equal(JSON.stringify(verdict).includes('$'), false);
});
test('subida foránea solo registra espera y bajada confirma cobro', () => {
  assert.equal(terminalVerdict({ ok: true, tipo: 'sube' }).tone, 'standby');
  assert.equal(terminalVerdict({ ok: true, tipo: 'baja' }).tone, 'success');
  assert.equal(terminalVerdict({ ok: true, tipo: 'pago' }).detail, 'Cobro directo');
});
test('reporte diario reúne mañana y noche de sesiones diferentes, no otro día', () => {
  const summary = terminalDailySummary([
    { jornada_date: '2026-11-29', inicio_at: '2026-11-29T10:28:00-07:00', fin_at: '2026-11-29T10:56:00-07:00' },
    { jornada_date: '2026-11-29', inicio_at: '2026-11-29T11:04:00-07:00', fin_at: '2026-11-29T11:40:00-07:00' },
    { jornada_date: '2026-11-28', inicio_at: '2026-11-28T10:00:00-07:00', fin_at: '2026-11-28T11:00:00-07:00' },
  ], '2026-11-29');
  assert.deepEqual(summary, { totalTrips: 2, totalMinutes: 64 });
});