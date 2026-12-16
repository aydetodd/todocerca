import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { sendTripGeofenceTick, type TripGeofenceClient } from './tripGeofence';

const input = { unidadId: 'unidad-1', lat: 29.1, lng: -110.9 };

test('sin una sesión abierta no envía una llamada anónima', async () => {
  let invocations = 0;
  const client: TripGeofenceClient = {
    auth: { getSession: async () => ({ data: { session: null }, error: null }) },
    functions: { invoke: async () => { invocations += 1; } },
  };

  await sendTripGeofenceTick(client, input);
  assert.equal(invocations, 0);
});

test('el conteo automático envía el token de la sesión ya abierta', async () => {
  let received: { name: string; options: unknown } | null = null;
  const client: TripGeofenceClient = {
    auth: {
      getSession: async () => ({
        data: { session: { access_token: 'token-de-prueba' } },
        error: null,
      }),
    },
    functions: {
      invoke: async (name, options) => { received = { name, options }; },
    },
  };

  await sendTripGeofenceTick(client, input);
  assert.deepEqual(received, {
    name: 'trip-geofence-tick',
    options: {
      body: { unidad_id: 'unidad-1', lat: 29.1, lng: -110.9 },
      headers: { Authorization: 'Bearer token-de-prueba' },
    },
  });
});
