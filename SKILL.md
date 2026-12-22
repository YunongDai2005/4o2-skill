---
name: 4o2-connect
description: Add text or a private file action to a tool or game. Use shared text, a local engine or an optional Drive bridge.
---

# Connect one action

Start with synthetic data. Keep instructions, validation and state in the app. Get consent before sharing input. Several providers can receive the same text. Keep the draft editable and label written fallbacks.

## Browser

Use HTTPS or loopback. Allow the module in script-src and the API in connect-src.

```js
const { ask } = await import("https://4o2.org/4o2.mjs")
const { outputText, op } = await ask("Write a title.", "A boat at dusk.")
```

Shared text needs no account or key. For offline loading, embed https://4o2.org/4o2.js and call `O4O2.ask` on click. For each turn create `const job = new AbortController()`. Pass `{ signal: job.signal, onText: showPreview }` to `ask`. Render previews as plain text. On Stop or edit call `job.abort()`, clear the preview and ignore late results. Only use the final `outputText` after validation. Keep content out of logs. Let game code decide outcomes.

The SDK sets no timer for shared text. A 12-second app deadline includes queuing, provider switches and streaming. Give slower tasks a Stop button. Cancellation can follow dispatch.

## Terminal

Use Node 22+. Run `npx create-4o2@2.0.3 ask "Title" "A boat at dusk."` or save https://4o2.org/tools/setup.mjs in a fresh directory. Check https://4o2.org/tools/release.json when downloading modules.

```sh
node setup.mjs init note.html
node setup.mjs ask "Title" "A boat at dusk."
```

Preview https://4o2.org/tools/starter.html or save https://4o2.org/tools/note as note.html. Compare the download with the tools/starter.html hash. The file opens offline. Clicking sends the note to the shared pool. Report the destination, exit status and what actually ran.

## HTTP and receipts

POST https://4o2.org/v2/invoke/text with a JSON pair of nonblank strings `[task,input]` up to 65,536 UTF-8 bytes including JSON. Read SSE `choices[0].delta.content` to `[DONE]`. Reject empty results, errors and `finish_reason: "length"`. For equal-expiry elastic slots at the default tier, ahead=1 gives OpenCode Go → Groq → OpenAI → Google. With ahead=0 or no credit row, the order is OpenCode Go → Groq → Google → OpenAI. Only eligible cyclic refusals (429 or 503) can advance to another provider.

Public text defaults to 2,048 output tokens including reasoning. Choose 512, 1024, 2048, 4096 or 5120 via `ask(task, input, { tier: 4096 })` or `[task,input,4096]`. The last two skip Groq. The seven-day maintenance log includes plaintext Origin, a salted IP hash and usage metadata. The whole upstream stream must fit in 2,097,152 bytes, including framing. A completed receipt describes transport. Discard the preview if `ask` throws, including `Truncated`.

For priority, pass `{ token }` to `ask` on a trusted server. A dispatch retires one slot even on refusal. A pre-dispatch 429 creates no receipt. Keep grants out of clients, logs and URLs.

For raw HTTP save `Date.now()+"."+crypto.randomUUID()` immediately before POST (within 60 s of server time even after queuing). Send it as `Idempotency-Key`. A shared 429 can follow dispatch and omit `X-4O2-Operation`. Reuse the key and authorization on `GET /v2/receipt/text`. In the SDK check `error.op`. An ID can precede admission. Read `state`, `cost` and `retired` (cyclic slots). For an unexpected 400 check the device clock and pair. A 409 can mean duplicate. Never replay automatically.

## Private files

Get the origin, route name, format and grant from the operator. Use a server environment. POST raw data to `/v2/invoke/NAME` with `Authorization: Bearer TOKEN`. Or save https://4o2.org/bytes.mjs beside a server module.

```js
import { invoke, operation, receipt } from "./bytes.mjs"
export async function transfer(name, body, destination, options, saveID) {
  const op = operation()
  await saveID(op)
  const response = await invoke(name, body, { ...options, op })
  await response.body.pipeTo(destination)
  return receipt(name, op, options)
}
```

Pass `{ base, token, type, signal }`, a WritableStream and a durable ID writer. Discard partial output. For private file budgets use `fund`, `balance` and `close` from the full SDK with the same base and token. Pass the channel on invokes. Each call reserves its ceiling unless you pass `mode: "online"` to charge by usage. A busy close returns 409. Close again after settlement.

## Local

Save https://4o2.org/tools/local.mjs beside setup.mjs. Save this as an owner-only POSIX file named engine.json. Use a trusted HTTP loopback engine. Choose an installed model. Check its logging and network policy.

```json
{"kind":"ollama","url":"http://127.0.0.1:11434","model":"qwen2.5:7b","trusted":true,"owner":true}
```

```sh
chmod 600 engine.json
node setup.mjs --direct engine.json ask "Title" < note.txt
```

For an OpenAI-compatible base use `openai-compat`. For an exact byte endpoint use `raw` with `invoke bytes`. Node exports include `readPrivate`, `nodeLocal`, `askLocal`, `pipeLocal`, `engineGate` and `mountV2`. Direct calls stay local and need no Drive.

## Optional Drive

Build 4o2-drive 2.0.0 from source (v2.0.0). Start `4o2-drive serve --confirm` with a trusted model. With Drive running on PATH under the same OS account, use `node setup.mjs --local ask "Title" < note.txt`.

For browsers, serve HTTPS or loopback. Use https://4o2.org/link.mjs on an allowed origin. On click, call `const send = await attach("", { confirm: digits => comparison.textContent = digits })` with a visible comparison element. Compare the origin and digits before pressing Return in Drive. On a separate click read the saved link with `const send = await restore()` and stop if falsy. Reload after restarting Drive. Pair again after revocation. An undefined sender selects shared text. Use `ask(task, input, { send })` or `open({task,device:send})` for link+duplex. Use `forget()` here or `4o2-drive rotate-token` for all links.

For another device configure a private IPv4 address with `--lan-ip`, `--wt-bind` and the exact site with `--allow-origin`. Use `4o2-drive invite --origin https://app.example`. Pass the one-use invite privately to `attach(invite)` within two minutes. Requires pinned WebTransport, UDP and browser permission.

Manual `drive(code)` from https://4o2.org/drive.mjs stays in memory. Only offer `hybrid(send, task, input, { allowCloud: true })` for an approved text turn. Only a local pre-execution 429 permits a switch.

## Change hosts

`node setup.mjs studio` writes `title(note, { signal, onText })`. Remove browser keys, the Google client and Vite key injection. Revoke exposed keys, remove old bundles and inspect rebuilt files. See https://4o2.org/docs#studio.

`node setup.mjs verify title.task.json --sha256 DIGEST` checks the reviewed task offline. Only append `--base ORIGIN` for an authorized live check. See https://4o2.org/docs#verify.

`node setup.mjs eject` writes a self-hosted text Worker. Bind a dedicated D1 as `DB`, set `API_KEY`, `MODEL`, `UPSTREAM` and protect access. The same public tiers and byte limits apply. Duplicate operations and excess calls return 429. `DAILY_CALLS` defaults to 100 per UTC day. Use exact origins for `base` and `APP_ORIGIN` (no trailing slash). Rebuild. Grants and receipts stay on the original host. See https://4o2.org/docs#eject.

## Optional imports

[4O2 Take](https://parts.4o2.org/v2/) builds a local action and lists its permissions.

- https://4o2.org/zerosum.mjs for local matching or slot exchange.
- https://4o2.org/prefix.mjs for stream receipts.
- https://4o2.org/q1.mjs for group spending bounds.

Authenticate paid work and keep balances in one transactional store. Guide https://4o2.org/docs and privacy https://4o2.org/privacy. Contact contact@4o2.org.
