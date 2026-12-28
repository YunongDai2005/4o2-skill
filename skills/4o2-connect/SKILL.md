---
name: 4o2-connect
description: Add a bounded text action to existing JavaScript or TypeScript apps, servers, games, extensions and agent workflows using the SDK or HTTP.
---

# Add a call to an existing action

Find the action in the project. Keep its interface, framework, state and tests. Add one bounded `ask()` call from a local `4o2.mjs` or `create-4o2/sdk`, or use `POST https://4o2.org/v2/invoke/text` directly. Do not scaffold HTML or install the CLI unless asked. No shared account, key or task registration is required. Test with synthetic input. Never send drafts or run live checks without permission.

```js
import { ask } from "./4o2.mjs"

export function run(task, input) {
  return ask(task, input)
}
```

Adapt the existing function. The app chooses the task. Each request contains one task and one input. The host keeps history, tool permissions, game rules and further steps. Headless agents can use an authorized tool call. For UI actions, send deliberately, never on render or every edit.

Only send approved public, non-personal text. Several providers may receive and retain both fields. Keep text out of logs, generated files and telemetry. See [Terms](https://4o2.org/terms) and [Privacy](https://4o2.org/privacy).

Standard (18+) is the default. It omits the mode header and keeps all four providers eligible. For ages 13–17 with prior guardian consent or mixed-age apps without an 18+ gate, use `ask(task, input, { mode: "restricted" })` or send `X-4O2-Mode: restricted`. Keep Restricted on every shared call, retry and export. No shared calls under 13. Restricted allows only OpenCode Go and eligible OpenAI. A Groq or Gemini selection stops with 429. Stop on missing consent or an unsupported gateway. Never downgrade or replay automatically.

## HTTP contract

```http
POST https://4o2.org/v2/invoke/text
Content-Type: application/json

["Summarize the change.","The last train now leaves at nine."]
```

Use two nonblank strings in `[task,input]`. Keep the whole JSON body within 65,536 UTF-8 bytes. Anonymous shared calls default to 2,048 output tokens including reasoning. An optional numeric third item selects 512, 1024, 2048, 4096 or 5120. Priority, private text and local bindings require a pair. Pass only needed options because spreading `ask.defaults` adds a tier.

Require HTTP success and `text/event-stream`. Decode UTF-8 incrementally and join data lines per SSE event. Accumulate `choices[0].delta.content`. Require `[DONE]`, clean EOF and nonblank text. Cap the stream at 2,097,152 bytes (2 MiB) including framing. Reject malformed events, errors, incomplete streams and `finish_reason: "length"`.

For receipts, save an `Idempotency-Key` before POST. Use a 13-digit Unix millisecond timestamp, a dot and a lowercase UUID v4 within 60 seconds of server time at admission. A 400 may indicate shape or clock, 413 size, 409 a duplicate. A 429 or cancellation can follow dispatch. An ID can precede admission. Check `error.op` if available and reuse the key, original origin and authorization on `GET /v2/receipt/text`. A receipt describes transfer only.

## Host integration

Use the matching package subpath or keep [4o2.mjs](https://4o2.org/4o2.mjs), [4o2.d.mts](https://4o2.org/4o2.d.mts) and the [MIT license](https://4o2.org/LICENSE.txt) together. Check [v2.0.5 hashes](https://4o2.org/tools/release.json) and gateway support before relying on Restricted. Hosted URLs can change. Bundle locally in [extensions](https://4o2.org/docs#extensions). Keep browser code out of server-only actions.

Pass a fresh AbortSignal as `signal`. Set the host deadline. Cancel on edit or disposal. Show `onText` fragments only as plain preview text. Validate the final `outputText`, discard stale results and keep the original state on failure. `op` may be null. A custom sender must enforce mode, destination and cancellation and throw on non-success HTTP responses.

Use existing tests for success, refusal, missing end, truncation, cancellation, stale results and domain validation. Report the runtime, route and checks actually run. Keep shared grants and private file credentials on trusted servers. See [priority](https://4o2.org/docs#priority), [files and budgets](https://4o2.org/docs#files) and [settlement](https://4o2.org/docs#settlement).

## Optional paths

- [Local engine](https://4o2.org/docs#local) needs no Drive. For [Drive](https://4o2.org/docs#drive), if `restore()` throws or returns `undefined`, stop and reconnect. Never pass a missing sender to `ask` or omit it to retry. Omitting `send` selects shared text. Only an explicitly approved public text turn with a local pre-execution busy refusal may use a shared alternative. Preserve the original restriction.
- [Terminal](https://4o2.org/docs#terminal) uses `FOURO2_MODE=restricted` for restricted shared calls and exports. Keep partial output separate until exit code zero. [Offline CI checks](https://4o2.org/docs#verify) are optional. A vector digest cannot authenticate the CLI.
- [Eject](https://4o2.org/docs#eject) writes one personal or team gateway for adult or organization account holders. It rejects Restricted before admission. Set `MODEL`, HTTPS chat completions `UPSTREAM` and exact browser `APP_ORIGIN`. Run `node worker.mjs` on Node 22.13+ with a hidden RAM-only key prompt or server `API_KEY`. Default `http://127.0.0.1:8787`. Set `DB_FILE` for durable SQLite or bind D1 as `DB` on Cloudflare Workers. Protect access and set provider limits. `DAILY_CALLS` defaults to 100 per UTC day, 0 pauses. No shared receipts.
- Use the same `ask(task, input, { base })` without pairing. For a trusted server with `ACCESS_TOKEN`, pass `{ base, token }`. Never ship secrets in a browser. Omit both for a new approved public call to `https://4o2.org`. Never fall back automatically.
