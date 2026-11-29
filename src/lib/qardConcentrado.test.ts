import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { addressTrafficLight, concentratedStatement, referenceFor, presenceProgress, calendarDay, recentCalendarMonths, printDate, type DocumentMovement, type DocumentSource, type PresenceEvent } from '../../supabase/functions/_shared/qardConcentrado';

const source: DocumentSource = { qard: '5226030000000100', index: 0, name: 'ANA MARÍA LÓPEZ', balance: 0, principal_id: 'personal', card_id: 'personal', start: '2026-11-01T07:00:00Z', end: '2026-12-01T06:59:59Z', issued_at: '2026-11-28T20:00:00Z', address: null, movements: [] };
const movement = (patch: Partial<DocumentMovement>): DocumentMovement => ({ id: 'a', tipo: 'recarga', monto_mxn: 200, sub_qr_id: null, descripcion: null, created_at: '2026-11-07T20:00:00Z', ...patch });
test('referencia usa únicamente nueve dígitos de una QaRd completa', () => {
  assert.equal(referenceFor(movement({ metadata: { counterparty_qard: '5226030000000100' } })), '000000100');
  assert.equal(referenceFor(movement({ metadata: { origen: 'QRD-20261107-ABC123', destino_last4: '0100', referencia: '6624124381' } })), '');
});
test('saldo inicial cero, entradas 200, salidas incluyendo comisión 15 y saldo final 185', () => {
  const result = concentratedStatement({ ...source, balance: 185, movements: [movement({ metadata: { monto_transferido: 200, comision_recarga: 15 } })] });
  assert.deepEqual([result.initial, result.income, result.outgoing, result.final], [0, 200, 15, 185]);
  assert.equal(result.rows[0].concept, 'Saldo Inicial'); assert.equal(result.rows[0].balance, 0);
  const last = result.rows[result.rows.length - 1];
  assert.equal(last.concept, 'Saldo Final'); assert.equal(last.isTotal, true);
  assert.deepEqual([last.income, last.outgoing, last.balance], [200, 15, 185]);
  assert.equal(printDate(result.rows[0].date), '01/nov/2026');
  assert.equal(printDate(last.date), '30/nov/2026');
});
test('devolución recibida suma entrada real y pagada suma salida', () => {
  for (const received of [true, false]) {
    const result = concentratedStatement({ ...source, balance: received ? 100 : -100, movements: [movement({ tipo: 'devolucion', monto_mxn: -100, metadata: { refund_received: received } })] });
    assert.equal(result.income, received ? 100 : 0); assert.equal(result.outgoing, received ? 0 : 100);
  }
});
test('empresarial no mezcla fondos personales', () => {
  const result = concentratedStatement({ ...source, index: 1, balance: 50, card_id: 'emp', movements: [movement({}), movement({ id: 'b', tipo: 'cobro_recibido', monto_mxn: 50, ambito: 'cobros' })] });
  assert.equal(result.income, 50); assert.equal(result.initial, 0);
});
test('Ahorro 10 recibe depósito y devuelve exclusivamente a 00', () => {
  const result = concentratedStatement({ ...source, index: 10, balance: 75, movements: [movement({ monto_mxn: -100, metadata: { bolsillo_id: 'p' } }), movement({ id: 'b', tipo: 'transferencia_p2p_in', monto_mxn: 25, metadata: { bolsillo_id: 'p' } })] });
  assert.deepEqual([result.initial, result.income, result.outgoing, result.final], [0, 100, 25, 75]);
  assert.equal(result.rows[1].reference, '000000100');
});
test('bono 02 mantiene su saldo y excluye bono de otra tarjeta', () => {
  const result = concentratedStatement({ ...source, index: 2, card_id: 'bono2', balance: 50, movements: [movement({ tipo: 'bono_recibido', ambito: 'bonos', sub_qr_id: 'bono2', monto_mxn: 50 }), movement({ id: 'b', tipo: 'bono_recibido', ambito: 'bonos', sub_qr_id: 'bono4', monto_mxn: 300 })] });
  assert.equal(result.income, 50); assert.equal(result.final, 50);
});
test('concentración no pierde centavos ni movimientos de una misma referencia', () => {
  const movements = Array.from({ length: 1100 }, (_, i) => movement({ id: String(i), monto_mxn: .01, metadata: { counterparty_qard: source.qard } }));
  const result = concentratedStatement({ ...source, balance: 11, movements });
  assert.equal(result.rows.length, 3); assert.equal(result.income, 11); assert.equal(result.initial, 0); assert.equal(result.reconciled, true);
  assert.equal(result.rows[2].concept, 'Saldo Final');
  assert.equal(result.rows[2].income, 11);
});
test('mes pasado descuenta movimientos posteriores para conciliar saldo del último día', () => {
  const oct = concentratedStatement({
    ...source,
    start: '2026-10-01T07:00:00Z',
    end: '2026-11-01T06:59:59Z',
    balance: 1875,
    movements: [movement({ id: 'oct1', tipo: 'recarga', monto_mxn: 2000, created_at: '2026-10-15T18:00:00Z' }), movement({ id: 'oct2', tipo: 'cobro_comercio', monto_mxn: -312.94, created_at: '2026-10-20T18:00:00Z' })],
    after_movements: [movement({ id: 'nov1', tipo: 'cobro_comercio', monto_mxn: -812.06, created_at: '2026-11-07T18:00:00Z' })],
  });
  assert.deepEqual([oct.initial, oct.income, oct.outgoing, oct.final], [1000, 2000, 312.94, 2687.06]);
  assert.equal(oct.reconciled, true);
  assert.equal(printDate(oct.rows[0].date), '01/oct/2026');
  assert.equal(printDate(oct.rows[oct.rows.length - 1].date), '31/oct/2026');
});
test('lista de meses calendario usa últimos días reales incluido febrero', () => {
  const months = recentCalendarMonths('2026-11-29T01:03:00Z', 10);
  assert.equal(months[0].value, '2026-11');
  assert.match(months[0].label, /01\/nov - 30\/nov/);
  const feb = months.find(m => m.value === '2026-02');
  assert.ok(feb && /01\/feb - 28\/feb/.test(feb.label));
});

const event = (day: number, patch: Partial<PresenceEvent> = {}): PresenceEvent => ({ time: `2026-11-${String(day).padStart(2, '0')}T17:00:00Z`, trusted: true, distance: 100, accuracy: 12, lifeHash: `life-${day}`, receipt: `session-${day}`, ...patch });
const now = '2026-11-23T20:00:00Z';
test('tres días calendáricos distintos aprobados, no tres veces el mismo día', () => {
  assert.equal(presenceProgress([event(21), event(22), event(23)], now), 3);
  assert.equal(presenceProgress([event(23), event(23, { lifeHash: 'other', receipt: 'other' }), event(23, { lifeHash: 'third', receipt: 'third' })], now), 1);
});
test('ventana de siete días excluye evidencia vencida', () => {
  assert.equal(presenceProgress([event(15), event(22), event(23)], now), 2);
});
test('entre primera y tercera evidencia deben pasar al menos 24 horas', () => {
  const sameWindow = [event(22, { time: '2026-11-22T06:59:00Z' }), event(22, { time: '2026-11-22T07:00:00Z', receipt: 's2', lifeHash: 'l2' }), event(23, { time: '2026-11-23T07:00:00Z' })];
  assert.equal(presenceProgress(sameWindow, now), 3);
  assert.equal(presenceProgress(sameWindow.slice(0, 2), now), 2);
});
test('radio máximo 100 metros y precisión válida obligatorios', () => {
  assert.equal(presenceProgress([event(21), event(22), event(23, { distance: 100.01 })], now), 2);
  assert.equal(presenceProgress([event(21), event(22), event(23, { accuracy: 0 })], now), 2);
});
test('misma prueba de vida o recibo no cuentan dos veces', () => {
  assert.equal(presenceProgress([event(21), event(22, { lifeHash: 'life-21' }), event(23)], now), 2);
  assert.equal(presenceProgress([event(21), event(22, { receipt: 'session-21' }), event(23)], now), 2);
});
test('selfie/GPS sin proveedor confiable y evidencia futura no verifican domicilio', () => {
  assert.equal(presenceProgress([event(21, { trusted: false }), event(22, { trusted: false }), event(23, { trusted: false })], now), 0);
  assert.equal(presenceProgress([event(24)], now), 0);
});
test('días de presencia usan calendario de Hermosillo, no UTC', () => {
  assert.equal(calendarDay('2026-11-23T06:59:00Z'), '2026-11-22');
  assert.equal(calendarDay('2026-11-23T07:00:00Z'), '2026-11-23');
});
test('semáforo de domicilio 0/3→3/3 solo abre candado en 3/3 con estado válido', () => {
  assert.deepEqual(addressTrafficLight(0, 'pending'), { level: 0, step: 'Sin domicilio', label: '0/3 · Sin domicilio registrado', tone: 'none', lock: 'closed' });
  assert.equal(addressTrafficLight(1, 'pending').label, '1/3 · Autodeclarado');
  assert.equal(addressTrafficLight(2, 'pending').label, '2/3 · Prueba de vida');
  assert.equal(addressTrafficLight(3, 'pending').level, 2);
  assert.equal(addressTrafficLight(3, 'valid').lock, 'open');
  assert.equal(addressTrafficLight(3, 'valid', true).level, 0);
});
test('items de movimientos conservan tipo, signo y sello TCB cuando existe', () => {
  const result = concentratedStatement({
    ...source,
    balance: 150,
    movements: [
      movement({ id: 'in1', tipo: 'recarga', monto_mxn: 200 }),
      movement({ id: 'out1', tipo: 'cobro_comercio', monto_mxn: -50, created_at: '2026-11-08T20:00:00Z', tcb_hash: 'abcdef1234567890' }),
    ],
  });
  assert.equal(result.items.length, 2);
  assert.equal(result.items[0].kind, 'salida');
  assert.equal(result.items[0].amount, -50);
  assert.equal(result.items[0].hash, 'abcdef1234567890');
  assert.equal(result.items[1].kind, 'entrada');
  assert.equal(result.items[1].hash, null);
});