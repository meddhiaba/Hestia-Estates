const assert = require('node:assert/strict');
const { afterEach, describe, it } = require('node:test');

const integrationV5 = require('../src/services/integration_v5.service');

const { sendTelegramMessage } = integrationV5._private;

const originalFetch = global.fetch;
const originalToken = process.env.TELEGRAM_BOT_TOKEN;
const originalRetryAttempts = process.env.TELEGRAM_SEND_MAX_ATTEMPTS;
const originalRetryDelay = process.env.TELEGRAM_SEND_RETRY_DELAY_MS;

afterEach(() => {
  global.fetch = originalFetch;
  process.env.TELEGRAM_BOT_TOKEN = originalToken;
  process.env.TELEGRAM_SEND_MAX_ATTEMPTS = originalRetryAttempts;
  process.env.TELEGRAM_SEND_RETRY_DELAY_MS = originalRetryDelay;
});

describe('Telegram delivery retries', () => {
  it('retries a transient fetch failure before succeeding', async () => {
    let attempts = 0;

    process.env.TELEGRAM_BOT_TOKEN = 'test-token';
    process.env.TELEGRAM_SEND_MAX_ATTEMPTS = '2';
    process.env.TELEGRAM_SEND_RETRY_DELAY_MS = '0';

    global.fetch = async () => {
      attempts += 1;

      if (attempts === 1) {
        throw new TypeError('fetch failed');
      }

      return new Response(JSON.stringify({ ok: true, result: { message_id: 1 } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    };

    const result = await sendTelegramMessage(123456, 'hello world');

    assert.equal(attempts, 2);
    assert.equal(result.ok, true);
    assert.equal(result.result.message_id, 1);
  });

  it('does not retry non-retryable telegram API failures', async () => {
    let attempts = 0;

    process.env.TELEGRAM_BOT_TOKEN = 'test-token';
    process.env.TELEGRAM_SEND_MAX_ATTEMPTS = '3';
    process.env.TELEGRAM_SEND_RETRY_DELAY_MS = '0';

    global.fetch = async () => {
      attempts += 1;
      return new Response(
        JSON.stringify({ ok: false, description: 'Bad Request: chat not found' }),
        {
          status: 400,
          headers: { 'Content-Type': 'application/json' },
        }
      );
    };

    await assert.rejects(
      () => sendTelegramMessage(123456, 'hello world'),
      (error) => {
        assert.equal(attempts, 1);
        assert.equal(error.statusCode, 400);
        assert.equal(error.retryable, false);
        assert.match(error.message, /Telegram sendMessage failed/);
        return true;
      }
    );
  });
});
