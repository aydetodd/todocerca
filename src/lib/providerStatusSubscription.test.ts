import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { createClient } from '@supabase/supabase-js';
import { createProviderStatusSubscriptions, type UserStatus } from './providerStatusSubscription';

function setup() {
  const client = createClient('http://127.0.0.1:1', 'test-key');
  // Exercise the real SDK subscription guards without opening a socket.
  client.realtime.connect = () => {};
  const channels: ReturnType<typeof client.channel>[] = [];
  const removed: typeof channels = [];
  const statuses: UserStatus[] = [];
  const originalChannel = client.channel.bind(client);
  client.channel = (...args) => {
    const channel = originalChannel(...args);
    channels.push(channel);
    return channel;
  };
  client.removeChannel = async (channel) => { removed.push(channel); return 'ok'; };
  return { acquire: createProviderStatusSubscriptions(client, status => statuses.push(status)), channels, removed, statuses };
}

test('encabezado y mapa comparten una sola suscripción sin añadir callbacks después de subscribe', () => {
  const s = setup();
  const header = s.acquire('account');
  const map = s.acquire('account');
  assert.equal(s.channels.length, 1);
  assert.equal(s.channels[0].bindings.postgres_changes.length, 1);
  map();
  assert.equal(s.removed.length, 0);
  header();
  assert.equal(s.removed.length, 1);
});

test('cerrar y reabrir el mapa conserva la suscripción del encabezado', () => {
  const s = setup();
  const header = s.acquire('account');
  for (let i = 0; i < 5; i++) s.acquire('account')();
  assert.equal(s.channels.length, 1);
  assert.equal(s.removed.length, 0);
  header(); header();
  assert.equal(s.removed.length, 1);
});

test('remontaje crea canal nuevo aunque el anterior siga cerrándose', () => {
  const s = setup();
  s.acquire('account')();
  const release = s.acquire('account');
  assert.equal(s.channels.length, 2);
  assert.notEqual(s.channels[0].topic, s.channels[1].topic);
  release();
});

test('los cambios confirmados del servidor siguen transmitiéndose en tiempo real', () => {
  const s = setup();
  const header = s.acquire('account');
  const map = s.acquire('account');
  const callback = s.channels[0].bindings.postgres_changes[0].callback;
  for (const estado of ['available', 'busy', 'offline', 'invalid']) callback({ new: { estado } }, '', '');
  assert.deepEqual(s.statuses, ['available', 'busy', 'offline']);
  map(); header();
});

test('cuentas distintas nunca comparten el filtro de perfil', () => {
  const s = setup();
  const a = s.acquire('a'); const b = s.acquire('b');
  assert.equal(s.channels[0].bindings.postgres_changes[0].filter.filter, 'user_id=eq.a');
  assert.equal(s.channels[1].bindings.postgres_changes[0].filter.filter, 'user_id=eq.b');
  a(); b();
});