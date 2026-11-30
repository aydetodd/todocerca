import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { legacyTickMayAdvance } from './tripOwnership.ts';

Deno.test('legacy geofence engine never advances a unit owned by an active kiosk', () => {
  assertEquals(legacyTickMayAdvance({ id: 'terminal-session' }, null), false);
});
Deno.test('legacy geofence engine never rewrites a kiosk trip even after session lookup', () => {
  assertEquals(legacyTickMayAdvance(null, { session_id: 'terminal-session' }), false);
});
Deno.test('existing non-kiosk journeys retain their geofence engine', () => {
  assertEquals(legacyTickMayAdvance(null, { session_id: null }), true);
  assertEquals(legacyTickMayAdvance(null, null), true);
});