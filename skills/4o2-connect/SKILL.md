---
name: 4o2-connect
description: Integrate 4O2 (https://4o2.org) into independent web apps, browser extensions, or scripts — an unburdened path to device-based passwordless sign-in and a shared base quota for lightweight AI compute.
---

# 4O2 Connect

## Core rule

Never ask ordinary end users to paste AI provider API keys. Users approve the app with a Passkey at `https://4o2.org/auth`. Use a top-level redirect or a popup opened by a user gesture. Keep the developer owner token in developer tooling.

## Discover the live contract

Fetch [OAuth metadata](https://4o2.org/.well-known/oauth-authorization-server) or [llms.md](https://4o2.org/llms.md) (with [llms.txt](https://4o2.org/llms.txt) as the fallback), read the [Sign in with 4O2 branding & connect guidelines](https://4o2.org/docs/connect.md), and see the [full integration guide](https://4o2.org/docs/ai-guide.md).

## Connect a browser app

1. Load [`4o2.js`](https://4o2.org/4o2.js) for `window.O4O2` or import named/default exports from [`4o2.mjs`](https://4o2.org/4o2.mjs). For the recommended Tier 1 sign-in button, render it with `client.renderButton(container, { type: 'standard', theme: 'auto', shape: 'rectangular', size: 'large', align: 'center', text: 'continue_with', onClick })` (styled by [`4o2-button.css`](https://4o2.org/4o2-button.css) with the official `≤` mark from [`4o2-mark.svg`](https://4o2.org/4o2-mark.svg), `font-family: inherit`, `8px` default icon-text gap, and optional `--o4o2-radius` / `--o4o2-height` / `--o4o2-font-size` / `--o4o2-shadow-hover` CSS overrides) and display it above the fold with equal prominence alongside other third-party sign-in buttons. For a local-only path, pass a `preferLocal` function to `client.run`. Return a value to finish locally. Returning `undefined` allows the hosted request to proceed.
2. Register the app with `POST /v1/dev/apps`, supplying `name`, `origin`, and `redirect_uris` with the exact callback URL. Use HTTPS in production or loopback HTTP for development. Retain the returned `app_id` and keep the `owner_token` private. With that owner token as a Bearer credential, register a slot at `POST /v1/dev/apps/:appId/slots` and retain its `slot_id`. Supply `capability_tier` (for example, `t1-lite`), `modality`, `system_prompt`, and `max_tokens_cap`. For `strict_json`, also supply an `output_schema_json` object.
3. Create `client = O4O2.connect({ appId })`. Call `await client.createPkceChallenge()` for `codeVerifier` and `codeChallenge` and `await client.createDpopSigner()` for the ES256 signer. Generate a fresh random `state`. Preserve the verifier and state in session storage and keep the signer's non-extractable `keyPair` across navigation, for example in IndexedDB.
4. Navigate to `client.authorizeUrl({ redirectUri, codeChallenge, state, dpopJkt: signer.jkt, scope: 'openid invoke' })` on user gesture (use `scope: 'openid'` when only identity sign-in is needed, and upgrade to `'openid invoke'` only when invoking hosted AI features). On return, verify the state before using the code and clear the callback parameters from the URL. Recreate the signer with `await client.createDpopSigner(keyPair)`. Exchange once using `await client.exchangeCode({ code, codeVerifier, redirectUri, dpopJkt: signer.jkt })`, then clear the one-time transaction. For popup flows, also check the callback origin and popup source.
5. Pass `grant.access_token` as `grantToken` and call `client.run(slotId, payload, { grantToken, dpopSigner: signer.sign })`. For text input, pass `{ input: 'Describe this sample.' }`. Keep the grant out of URLs, logs, and feedback.

## Slots, feedback, and capacity

- `strict_json` returns schema-validated `outputJson` in a buffered result. `light_vision` accepts a small image plus a prompt. Follow the slot's input and image limits.
- On a slot without an output schema, set `stream: true` in the payload or run options to receive a raw SSE `Response`. Read the receipt ID from `response.headers.get('X-Receipt-Id')` and treat a stream that ends before `data: [DONE]` as incomplete.
- For zero-PII feedback, call `client.feedback({ slotId, kind: 'rating_submitted', detail: { rating: 5 } })` with an integer rating from 1 to 5. Keep prompts, responses, emails, free text, and credentials out of feedback.
- Use `GET /v1/pool/status` and read `gauge` for the public capacity summary. Use `POST /v1/estimate` with daily input and output units per user and an optional user count, for example `{"daily_input_units":800,"daily_output_units":200,"concurrent_users":5}`.

See the [runnable integration examples](https://github.com/YunongDai2005/4o2-skill/tree/main/examples). Read the [Sign in with 4O2 branding guide](https://4o2.org/docs/connect.md) and [button reference](references/button-adaptation-roadmap.md) for standard button tiers, localization, equal prominence, and Do/Don't rules.
