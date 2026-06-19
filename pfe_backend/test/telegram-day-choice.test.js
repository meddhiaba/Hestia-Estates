const assert = require('node:assert/strict');
const { describe, it } = require('node:test');

const integrationV5 = require('../src/services/integration_v5.service');

const { chooseDayFromText, fallbackExtractDay, normalizeAiDateToDayIso } = integrationV5._private;

describe('Telegram day choice resolution', () => {
  it('maps a French weekday name to the matching available day choice', () => {
    const dayChoices = [
      { dateIso: '2026-06-15T23:00:00.000Z', label: 'Demain (Mar, 16/06/2026)' },
      { dateIso: '2026-06-16T23:00:00.000Z', label: 'Mer, 17/06/2026' },
      { dateIso: '2026-06-17T23:00:00.000Z', label: 'Jeu, 18/06/2026' },
      { dateIso: '2026-06-18T23:00:00.000Z', label: 'Ven, 19/06/2026' },
      { dateIso: '2026-06-19T23:00:00.000Z', label: 'Sam, 20/06/2026' },
    ];

    const choice = chooseDayFromText('vendredi', dayChoices);

    assert.ok(choice);
    assert.equal(choice.dateIso, '2026-06-18T23:00:00.000Z');
    assert.match(choice.label, /^Ven,/);
  });

  it('still supports numeric menu selection for available day choices', () => {
    const dayChoices = [
      { dateIso: '2026-06-15T23:00:00.000Z', label: 'Demain (Mar, 16/06/2026)' },
      { dateIso: '2026-06-16T23:00:00.000Z', label: 'Mer, 17/06/2026' },
    ];

    const choice = chooseDayFromText('1', dayChoices);

    assert.ok(choice);
    assert.equal(choice.dateIso, '2026-06-15T23:00:00.000Z');
  });

  it('extracts vendredi as a future Friday date in fallback parsing', () => {
    const extracted = fallbackExtractDay('vendredi');

    assert.ok(extracted);
    assert.equal(new Date(extracted).getDay(), 5);
  });

  it('parses French dd/mm/yyyy correction dates', () => {
    const extracted = normalizeAiDateToDayIso('19/06/2026');

    assert.ok(extracted);
    assert.equal(extracted, '2026-06-18T23:00:00.000Z');
  });

  it('matches an explicit dd/mm/yyyy correction to the right available day choice', () => {
    const dayChoices = [
      { dateIso: '2026-06-15T23:00:00.000Z', label: 'Demain (Mar, 16/06/2026)' },
      { dateIso: '2026-06-16T23:00:00.000Z', label: 'Mer, 17/06/2026' },
      { dateIso: '2026-06-17T23:00:00.000Z', label: 'Jeu, 18/06/2026' },
      { dateIso: '2026-06-18T23:00:00.000Z', label: 'Ven, 19/06/2026' },
    ];

    const choice = chooseDayFromText('19/06/2026, 9:30, 30 minutes', dayChoices);

    assert.ok(choice);
    assert.equal(choice.dateIso, '2026-06-18T23:00:00.000Z');
    assert.match(choice.label, /^Ven,/);
  });
});
