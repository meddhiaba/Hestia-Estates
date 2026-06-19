## Google Calendar Busy Workflow

This workflow exposes an n8n webhook that the backend can call to read live Google Calendar busy intervals before proposing or confirming appointment slots.

### File

- `pfe_backend/n8n/google_calendar_busy_workflow.json`

### Webhook path

- `POST /webhook/google-calendar-busy`
- In test mode: `POST /webhook-test/google-calendar-busy`

The backend already derives this path automatically from `N8N_WEBHOOK_BASE_URL` when `N8N_GOOGLE_BUSY_WEBHOOK_URL` is not set.

### Request contract

```json
{
  "agentId": "agent-uuid",
  "calendarId": "agent@example.com",
  "from": "2026-06-10T00:00:00.000Z",
  "to": "2026-06-24T23:59:59.999Z",
  "timezone": "Africa/Tunis"
}
```

### Required header

```http
x-integration-key: <N8N_INTEGRATION_KEY>
```

### Success response

```json
{
  "success": true,
  "busy": [
    {
      "start": "2026-06-12T09:00:00.000Z",
      "end": "2026-06-12T10:00:00.000Z"
    }
  ]
}
```

### Failure response

```json
{
  "success": false,
  "message": "Google Calendar lookup failed"
}
```

### Import steps

1. Open n8n.
2. Import `google_calendar_busy_workflow.json`.
3. Open the `Fetch Google Busy Slots` node.
4. Rebind its credential to your real Google Calendar OAuth2 credential.
5. Activate the workflow.

### Backend settings

The backend-side feature is already implemented. To use this workflow live:

1. Keep `N8N_WEBHOOK_BASE_URL` reachable from the backend.
2. Ensure `n8ntest=false` for the real active webhook path, or keep `true` while testing with the test webhook.
3. Optional: set `N8N_GOOGLE_BUSY_WEBHOOK_URL` explicitly if you want a custom URL.
4. Optional: set `GOOGLE_AVAILABILITY_STRICT=true` if bookings must fail whenever live Google availability cannot be checked.

### Recommended rollout

1. Import workflow.
2. Connect Google credential.
3. Test manually in n8n using a real calendar id.
4. Confirm backend can reach the webhook.
5. Switch from `n8ntest=true` to `n8ntest=false`.
6. Activate strict mode only after the webhook is stable.

### Quick manual test

Example payload:

```json
{
  "agentId": "demo-agent",
  "calendarId": "contact.hestiaestates@gmail.com",
  "from": "2026-06-10T08:00:00.000Z",
  "to": "2026-06-10T18:00:00.000Z",
  "timezone": "Africa/Tunis"
}
```

If the workflow is active and credentials are valid, you should get a `success: true` response with a `busy` array.
