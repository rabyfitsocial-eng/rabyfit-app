import assert from 'node:assert/strict';
import { test } from 'node:test';

import { mergeHealth, pickNewer, toRemote, type SyncedData } from '../src/lib/sync';

const base = { logs: [], weights: [], checkins: [], levelTests: [], plan: null };

test('Sicherung: Gesundheitsangaben werden nie hochgeladen', () => {
  const profile = { goal: 'fitness', health: { redFlags: ['chestPain'], conditions: [], injuries: [], consentAt: 'x' } } as never;
  const remote = toRemote({ ...base, profile } as SyncedData);
  assert.ok(!('health' in (remote.profile as object)));
  assert.ok(JSON.stringify(remote).indexOf('chestPain') === -1);
  // und kommen beim Herunterladen vom Handy zurück
  const back = mergeHealth(remote, profile);
  assert.ok(JSON.stringify(back).includes('chestPain'));
});

test('Sicherung: neuerer Stand gewinnt', () => {
  assert.equal(pickNewer('2026-12-21T10:00:00Z', '2026-12-21T11:00:00Z'), 'remote');
  assert.equal(pickNewer('2026-12-21T12:00:00Z', '2026-12-21T11:00:00Z'), 'local');
  assert.equal(pickNewer(undefined, '2026-12-21T11:00:00Z'), 'remote');
  assert.equal(pickNewer('2026-12-21T11:00:00Z', undefined), 'local');
});
