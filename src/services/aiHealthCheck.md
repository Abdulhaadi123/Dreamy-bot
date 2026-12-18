# AI Server Health Check Cron Job

**File:** `src/services/aiHealthCheck.ts`
**Activated by:** `src/index.ts` when `ENABLE_AI_HEALTH_CHECK=true`

---

## What it does

Every 10 minutes this cron job sends a real HTTP request to the AI server's `/chat/generate` endpoint and validates the response end-to-end. If the server is unhealthy, it sends an alert email with full diagnostic information.

The check is not a simple ping — it submits an actual chat payload and verifies that the response is structurally correct, including checking for errors that the AI server may bury inside a 200 response (e.g. a streaming failure where OpenRouter returned a 401 mid-stream).

---

## Schedule

```
*/10 * * * *   →  every 10 minutes
```

---

## Configuration (environment variables)

| Variable | Required | Description |
|---|---|---|
| `AI_API_URL` | Yes | Base URL of the Python AI server. Cron will not start if missing. |
| `HEALTH_CHECK_EMAILS` | Yes | Comma-separated list of email addresses to alert. |
| `ENABLE_AI_HEALTH_CHECK` | Yes | Must be `"true"` to activate the cron. |

---

## How a single check works

```
Every 10 minutes
      │
      ▼
POST {AI_API_URL}/chat/generate
  with health-check payload
  timeout: 120s
      │
      ├─ Axios throws (timeout / network) ──────────────────────┐
      │                                                         │
      ├─ HTTP status ≠ 200 ────────────────────────────────────►│
      │                                                         │
      ├─ response.data.statusCode ≠ 200 ───────────────────────►│  consecutiveFailures++
      │                                                         │
      ├─ response.data.data.error exists (streaming error)  ───►│
      │                                                         │
      ├─ response.data.data.response is empty/missing ─────────►│
      │                                                         │
      └─ All checks pass                                        │
            │                                                   ▼
            ▼                              consecutiveFailures >= 2?
     consecutiveFailures = 0                        │
     Log "OK (Xms)"                        No ──────┘   Yes
                                                         │
                                                         ▼
                                                   handleAlert()
                                                         │
                                              throttle check (30min window)
                                                         │
                                              send alert email
                                              write throttle file
```

---

## Health check payload

The payload is intentionally minimal — it uses `feature: "general_chat"` with a one-word prompt. This hits the cheapest code path on the AI server, avoids building a system prompt from missing user data (memory bank, dream logs, onboarding), and consumes the least credits per check.

```json
{
  "user_id": "health-check-bot",
  "user_type": "free",
  "chat_mode": "general",
  "feature": "general_chat",
  "last_messages": [],
  "model": "",
  "temperature": 0.7,
  "system_prompt": "You are a helpful assistant.",
  "user_prompt": "Say OK.",
  "name": "Health Check",
  "gender": ""
}
```

`user_id: "health-check-bot"` is a synthetic ID so health check traffic never appears in real user logs or data on the Python side.

---

## Response validation (4 layers)

### 1. HTTP status
The outer HTTP response must be `200`. A non-200 (e.g. 502, 504) means the AI server process or its reverse proxy is down.

### 2. Internal status code
Even when HTTP is 200, the AI server wraps its result in a JSON envelope:
```json
{ "statusCode": 200, "message": "...", "data": { ... } }
```
`statusCode` must equal `200`. Any other value (401, 500, etc.) is treated as an error. The full payload is captured and included in the alert.

### 3. Embedded / streaming error
OpenRouter can fail partway through a streamed response. In that case the AI server may still return HTTP 200 and `statusCode: 200` but embed the provider error inside `data.data.error`:

```json
{
  "statusCode": 401,
  "message": "API error: 401",
  "data": {
    "error": "{\"error\":{\"message\":\"User not found.\",\"code\":401}}"
  }
}
```

`data.data.error` is checked and parsed (it is typically a JSON string). If present it is treated as an error regardless of the outer status codes.

### 4. Response content
`data.data.response` must be a non-empty string. An empty or missing response means the AI model returned nothing useful.

---

## Consecutive failure requirement

A single failed check does **not** send an email. The failure counter must reach **2 consecutive failures** before `handleAlert` is called. This eliminates single transient blips (a brief OpenRouter hiccup, a momentary network stutter) from generating noise.

The counter resets to `0` on any successful check.

```
Check 1 fails  →  consecutiveFailures = 1  →  no email
Check 2 fails  →  consecutiveFailures = 2  →  email sent
Check 3 passes →  consecutiveFailures = 0  →  back to normal
```

---

## Email throttle

At most **2 alert emails are sent per 30-minute window**, regardless of how many checks fail. This prevents an inbox flood during an extended outage.

The throttle state is persisted to a temp file (`{os.tmpdir()}/dreamybot-health-throttle.json`) so that PM2 process restarts do not reset it. On restart the file is read back and the window is honoured.

If the temp file is missing or unreadable (e.g. first run, OS cleared `/tmp`), the throttle starts fresh — worst case this means one extra email batch.

---

## What the alert email contains

| Section | Description |
|---|---|
| Root cause suggestion | Automatically classified from payload content (API key, credits, rate limit, model not found) |
| Error message | The specific check that failed and why |
| Consecutive failures | How many checks in a row failed before this alert was sent |
| Full response payload | The complete JSON the AI server returned, pretty-printed |
| Embedded / streaming error | Parsed content of `data.data.error` if present |
| CURL command | A ready-to-run `curl` that reproduces the exact request |
| Stack trace | Node.js stack trace where applicable |

---

## Root cause classification

The following patterns are scanned across the full response payload (including the embedded error):

| Pattern detected | Classification |
|---|---|
| `"user not found"`, `code: 401`, `status: 401` | Invalid or expired API key |
| `"insufficient_quota"`, `"credits"`, `code: 402` | Insufficient credits / plan expired |
| `"rate_limit"`, `code: 429` | Rate limit exceeded |
| `"model_not_found"`, `"no endpoints"` | Model unavailable or removed |

---

## Timeout

Requests time out after **120 seconds** (2 minutes). LLM calls can take 15–60 seconds cold, especially for a freshly launched model container. 120 seconds gives enough headroom to distinguish a genuinely unresponsive server from a slow-starting one.

---

## Key constants

| Constant | Value | Purpose |
|---|---|---|
| `HEALTH_CHECK_TIMEOUT_MS` | `120000` (2 min) | Per-request timeout |
| `CONSECUTIVE_FAILURES_BEFORE_ALERT` | `2` | Failures before email is sent |
| `THROTTLE_WINDOW_MS` | `1800000` (30 min) | Rolling window for email cap |
| `MAX_EMAILS_PER_WINDOW` | `2` | Max emails per window |
| `THROTTLE_FILE` | `{tmpdir}/dreamybot-health-throttle.json` | Persisted throttle state |
