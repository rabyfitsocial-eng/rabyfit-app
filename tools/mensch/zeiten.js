// Schreibt je Übung die Dauer einer Wiederholung. Aufruf nach „npm test“: node tools/mensch/zeiten.js > zeiten.json
const { CATALOG } = require('../../.test-out/src/lib/catalog.js');
const { moveFor } = require('../../.test-out/src/lib/moves.js');
const ids = [...CATALOG.map((c) => c.id), 'test_single_leg'];
console.log(JSON.stringify(Object.fromEntries(ids.map((id) => [id, { ms: moveFor(id).cycleMs, hold: !!moveFor(id).hold }]))));
