const test = require('node:test');
const assert = require('node:assert/strict');
const {resolveN8NSideEffectsWebhookUrl} = require('../src/services/integration_v5.service');

test('resolveN8NSideEffectsWebhookUrl returns null when no valid base URL exists', () => {
  const url = resolveN8NSideEffectsWebhookUrl({
    n8ntest: 'false',
    N8N_SIDE_EFFECTS_WEBHOOK_URL: '',
    N8N_WEBHOOK_BASE_URL: '',
    N8N_BASE_URL: '',
    NGROK_URL: '',
    WEBHOOK_URL: '',
  });

  assert.equal(url, null);
});

test('resolveN8NSideEffectsWebhookUrl ignores undefined/null placeholders', () => {
  const url = resolveN8NSideEffectsWebhookUrl({
    n8ntest: 'false',
    NGROK_URL: 'undefined',
    WEBHOOK_URL: 'null',
  });

  assert.equal(url, null);
});

test('resolveN8NSideEffectsWebhookUrl uses explicit side-effects URL when provided', () => {
  const url = resolveN8NSideEffectsWebhookUrl({
    N8N_SIDE_EFFECTS_WEBHOOK_URL: 'https://n8n.example.com/webhook/appointment-side-effects',
    NGROK_URL: 'https://ignored.example.com',
  });

  assert.equal(url, 'https://n8n.example.com/webhook/appointment-side-effects');
});

test('resolveN8NSideEffectsWebhookUrl builds webhook URL from base URL', () => {
  const url = resolveN8NSideEffectsWebhookUrl({
    n8ntest: 'false',
    N8N_WEBHOOK_BASE_URL: 'https://n8n.example.com',
  });

  assert.equal(url, 'https://n8n.example.com/webhook/appointment-side-effects');
});

test('resolveN8NSideEffectsWebhookUrl builds webhook-test URL in test mode', () => {
  const url = resolveN8NSideEffectsWebhookUrl({
    n8ntest: 'true',
    N8N_WEBHOOK_BASE_URL: 'https://n8n.example.com',
  });

  assert.equal(url, 'https://n8n.example.com/webhook-test/appointment-side-effects');
});

test('resolveN8NSideEffectsWebhookUrl appends endpoint when base already contains /webhook', () => {
  const url = resolveN8NSideEffectsWebhookUrl({
    n8ntest: 'true',
    N8N_WEBHOOK_BASE_URL: 'https://n8n.example.com/webhook',
  });

  assert.equal(url, 'https://n8n.example.com/webhook/appointment-side-effects');
});
