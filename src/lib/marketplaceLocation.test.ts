import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { parseNominatimBusinessLocation } from './marketplaceLocation';

test('una dirección localizada conserva coordenadas y nombre legible', () => {
  assert.deepEqual(parseNominatimBusinessLocation([{ lat: '29.0729', lon: '-110.9559', display_name: 'Centro, Hermosillo' }]), {
    latitude: 29.0729,
    longitude: -110.9559,
    displayName: 'Centro, Hermosillo',
  });
});

test('una vitrina no acepta resultados vacíos o coordenadas inválidas', () => {
  for (const value of [[], [{}], [{ lat: '91', lon: '-110' }], [{ lat: '0', lon: '0' }], [{ lat: 'abc', lon: '-110' }]]) {
    assert.equal(parseNominatimBusinessLocation(value), null);
  }
});
