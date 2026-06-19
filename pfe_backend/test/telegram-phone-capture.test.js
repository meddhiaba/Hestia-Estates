const assert = require('node:assert/strict');
const { describe, it } = require('node:test');

const integrationV5 = require('../src/services/integration_v5.service');

const {
  normalizeTunisianPhone,
  extractPhone,
  extractPhoneFromTelegramMessage,
  buildPhoneRequestReplyMarkup,
} = integrationV5._private;

describe('Telegram phone capture helpers', () => {
  it('normalizes Tunisian phone numbers from local and +216 formats', () => {
    assert.equal(normalizeTunisianPhone('22123456'), '22123456');
    assert.equal(normalizeTunisianPhone('+216 22 123 456'), '22123456');
    assert.equal(normalizeTunisianPhone('00216 22 123 456'), '22123456');
  });

  it('extracts a Tunisian phone number from free text', () => {
    assert.equal(extractPhone('My number is +216 22 123 456'), '22123456');
    assert.equal(extractPhone('Call me on 12345678'), null);
  });

  it('accepts Telegram contact shares from the same user', () => {
    const result = extractPhoneFromTelegramMessage({
      from: { id: 987654321 },
      contact: {
        user_id: 987654321,
        phone_number: '+216 22 123 456',
      },
    });

    assert.deepEqual(result, {
      phone: '22123456',
      source: 'contact',
      error: null,
    });
  });

  it('rejects Telegram contact shares belonging to another user', () => {
    const result = extractPhoneFromTelegramMessage({
      from: { id: 111 },
      contact: {
        user_id: 222,
        phone_number: '+216 22 123 456',
      },
    });

    assert.deepEqual(result, {
      phone: null,
      source: 'contact',
      error: 'contact_user_mismatch',
    });
  });

  it('falls back to typed text when no Telegram contact payload exists', () => {
    const result = extractPhoneFromTelegramMessage({
      from: { id: 111 },
      text: '22123456',
    });

    assert.deepEqual(result, {
      phone: '22123456',
      source: 'text',
      error: null,
    });
  });

  it('builds a reply keyboard that requests the Telegram contact', () => {
    const markup = buildPhoneRequestReplyMarkup('en');

    assert.equal(markup.resize_keyboard, true);
    assert.equal(markup.one_time_keyboard, true);
    assert.equal(markup.keyboard[0][0].request_contact, true);
    assert.equal(markup.keyboard[0][0].text, 'Share my phone number');
  });
});
