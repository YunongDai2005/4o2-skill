---
name: 4o2-connect
description: Add lightweight AI compute and device-based passwordless sign-in to independent web apps, browser extensions, or static HTML tools without building an auth/proxy backend or asking users to paste raw API keys (BYOK alternative). Use when a builder wants users to authorize AI features with a single Passkey tap via https://4o2.org.
---

# 4O2 Connect

## Core rule

Never ask ordinary end users to paste AI provider API keys. Users authorize the app with a Passkey on `https://4o2.org` (via `renderButton({ onAuthorize })`, `authorize()`, modal, popup, or top-level redirect). Keep the developer `owner_token` strictly in developer tooling.

## Discover the live contract

Fetch [llms.md](https://4o2.org/llms.md) (fallback: [llms.txt](https://4o2.org/llms.txt)), and reference [ai-guide.md](https://4o2.org/docs/ai-guide.md), [connect.md](https://4o2.org/docs/connect.md), and [alternatives-to-byok.md](https://4o2.org/docs/alternatives-to-byok.md).

## Step 1 — Register the app & task slot (once)

1. Register an app in your browser with a Passkey at [`https://4o2.org/dev`](https://4o2.org/dev) or via `POST https://4o2.org/v1/dev/apps`:
   ```json
   {
     "name": "My Tool",
     "origin": "https://tool.example",
     "allow_localhost": true,
     "redirect_uris": ["https://tool.example/callback"]
   }
   ```
   - Use an HTTPS origin without a path/trailing slash, or `http://localhost:<port>` / `http://127.0.0.1:<port>` for local dev. Setting `"allow_localhost": true` lets the same `app_id` work across both local dev and production, and using the default centered popup SDK requires no `/callback` page route.
   - When registering via CLI/API, save the returned `app_id` and private `owner_token` (returned once). Passkey-created apps on `/dev` can be managed directly in the browser with your Passkey.

2. Register a hosted task slot (`POST https://4o2.org/v1/dev/apps/:appId/slots` with `Authorization: Bearer <owner_token>`):
   ```json
   {
     "capability_tier": "t1-lite",
     "modality": "strict_json",
     "system_prompt": "Summarize the input concisely.",
     "output_schema_json": {
       "type": "object",
       "properties": { "summary": { "type": "string" } },
       "required": ["summary"],
       "additionalProperties": false
     },
     "max_tokens_cap": 256
   }
   ```
   - `capability_tier`: `"t1-lite"`, `"t2-core"`, or `"t3-deep"`.
   - `modality`: `"strict_json"` (buffered, validated `outputJson`) or `"light_vision"` (bounded images + prompt; omit `output_schema_json` for SSE `stream: true`).

## Step 2 — Connect in 5 lines of browser code

Load [`https://4o2.org/4o2.js`](https://4o2.org/4o2.js) (or ES module [`https://4o2.org/4o2.mjs`](https://4o2.org/4o2.mjs)). The SDK manages PKCE `S256`, ES256 DPoP signing, modal/popup consent, token exchange, and in-memory session reuse automatically:

```html
<div id="o4o2-btn"></div>
<script src="https://4o2.org/4o2.js"></script>
<script>
  const ai = O4O2.connect({ appId: "YOUR_APP_ID" });
  ai.renderButton("#o4o2-btn", {
    onAuthorize: async () => {
      const result = await ai.run("YOUR_SLOT_ID", "Describe this sample.");
      console.log(result.outputJson ?? result.outputText);
    },
    onError: err => console.error(err.message),
  });
</script>
```

- **Imperative flow**: Call `await ai.authorize()` from any user click handler, then call `await ai.run(slotId, payload)` — `run()` automatically attaches the cached grant and fresh ES256 DPoP proof. Use `ai.getSession()` to inspect the active session or `ai.signOut()` to clear it.
- **Multi-device account linking & revocation**: Users can link additional devices (via cross-device QR or single-use pairing code) and revoke any app grant at [`https://4o2.org/connections`](https://4o2.org/connections).
- **Local-first fallback (`preferLocal`)**: Pass `preferLocal: (slot, input) => ...` to `ai.run(...)`; returning `undefined` falls through to hosted `/v1/run`.
- **Error recovery**: On `401`, `ai.run()` automatically clears the stale session so the next `authorize()` / `run(..., { autoAuthorize: true })` re-prompts cleanly. On `429`, respect `Retry-After` or fall back locally.

## Step 3 — Optional manual flow, feedback, and capacity

- **Manual PKCE + DPoP flow**: When implementing custom top-level redirects or popup relays, use `createPkceChallenge()`, `createDpopSigner()`, `authorizeUrl()`, and `exchangeCode()` (see [connect.md](https://4o2.org/docs/connect.md)).
- **Feedback**: Call `ai.feedback({ slotId, kind: 'rating_submitted', detail: { rating: 5 } })` (integers 1–5; never send prompts, emails, or free text).
- **Capacity & dedicated supply**: Read `GET /v1/pool/status` or `POST /v1/estimate`. If an app needs isolated capacity, bind a key with `POST /v1/dev/apps/:appId/dedicated-pool`.

See the [runnable integration examples](https://github.com/YunongDai2005/4o2-skill/tree/main/examples) and [button adaptation roadmap](references/button-adaptation-roadmap.md).
