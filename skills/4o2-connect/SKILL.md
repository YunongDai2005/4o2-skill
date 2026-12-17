---
name: 4o2-connect
description: Add a V2 text or binary action to a web page, tool, game or Node project. Use the shared pool, direct local Node execution or an optional Drive bridge.
---

# Connect one action

Find the action in the existing project. Keep its instruction, input, validation and fallback there. Use a synthetic input for a first test. Tell the user what leaves their device before sending personal material.

## Browser

Use this in a module or async handler.

```js
const { ask } = await import("https://4o2.org/4o2.mjs")
const { outputText, op } = await ask("Write a five-word title.", note)
```

For a static file load `<script src="https://4o2.org/4o2.js"></script>` and call `O4O2.ask`. The shared text pool works without registration. Pass `{ onText: s => output.textContent += s, signal }` to stream fragments. Render as text. Keep the draft editable. On cancellation, incomplete output or a busy pool, preserve the draft and label any written fallback. Let game code decide scores and endings.

Shared text needs no account or installation. The gateway uses healthy cyclic capacity from OpenCode Go, Groq and Google before any funded OpenAI fallback. A refusal can send the same text to another provider. When slots fill, public network groups served least recently go first. Several callers can share one group.

With a private grant, use `ask(task, input, { token })` from a trusted host. A priority call dispatches once at most. The text receipt shows retired slots in `retired`. A pre-dispatch 429 spends nothing and creates no receipt. A refused dispatch still retires one slot. Keep tokens out of shipped games and pages. Capacity is best effort, with no guaranteed throughput for resale.

## Terminal

For a standalone example save https://4o2.org/tools/starter.html as note.html. It opens offline. The button sends the note to the shared service on request.

For the command line, save https://4o2.org/tools/setup.mjs in a new folder. Use Node 22 or newer.

```sh
node setup.mjs init note.html
node setup.mjs ask "Write a short title." "A boat at dusk."
```

The generated page matches the direct download. Check the process exit status. Report what you actually ran and which destination responded.

## Google AI Studio

For a text-only Vite or HTML export, save [setup.mjs](https://4o2.org/tools/setup.mjs) and run `node setup.mjs studio` (installed CLI `create-4o2 studio`). This writes a self-contained `service.mjs`. Existing files stay untouched.

1. Remove the old Google client and key literals. Delete the `GEMINI_API_KEY` injection from Vite’s `define`, any client env aliases and unused `loadEnv` code. Run `npm uninstall @google/genai` if unused. Revoke exposed keys and remove old public builds.
2. Copy the original text instruction into `task` in service.mjs. Import the action from your Vite service or a browser module. Keep the input editable and tell users that multiple providers may receive shared requests.

```js
import { title } from "./service.mjs"
const { outputText } = await title(note)
```

3. Rebuild and inspect the emitted JS and source maps for key values. Test with a sample note. Move files, tools and structured-output validation separately.

## Self-host text

Run `node setup.mjs eject` (installed CLI `create-4o2 eject`). Host the generated `worker.mjs` on your own Worker. Set the server secret `API_KEY`, a model ID in `MODEL`, a full HTTPS OpenAI-compatible chat completions URL in `UPSTREAM`, and the exact browser origin in `APP_ORIGIN`. The upstream must support streaming and `max_completion_tokens`. Add access controls and spending limits before opening traffic. Origin checks alone cannot authenticate callers.

Change one line in service.mjs and rebuild.

```js
const base = "https://api.example"
```

For an existing SDK call use `ask(task, input, { base })`. The handler serves anonymous V2 text SSE. It has no shared-pool grants, deduplication or receipts. Keep tokens off this route.

## HTTP and raw files

`POST https://4o2.org/v2/invoke/text` accepts a UTF-8 JSON pair `[task,input]` with a 16,384-byte maximum. Read SSE data, concatenate `choices[0].delta.content`, require `[DONE]`. Treat `finish_reason: "length"` as truncated even with a complete stream. To inspect an operation, copy `X-4O2-Operation` into the `Idempotency-Key` header of `GET /v2/receipt/text`.

A private capability has an operator-selected name and token. Keep the token in a server environment. Send a File, Uint8Array or stream with `invoke(name, body, { token, type, signal })` from https://4o2.org/bytes.mjs. Read the returned Response stream directly. The HTTP equivalent is `POST /v2/invoke/NAME` with `Authorization: Bearer TOKEN`. The body is the service input. Never put private credentials in browser builds, chat, ZIPs or URLs.

For a strict project limit, use `fund(name, credits, {token})` from the full module. Pass the returned `channel` with the same token on invokes. Use `balance(name, channel, {token})` to inspect it and `close(name, channel, {token})` after all calls settle. Keep unfinished files separate until EOF.

A 409 can mean an operation was already admitted. A 429 means capacity is unavailable. A transport error can follow a billable dispatch. On text failure check `error.op`. For a file, create `op` with `operation()` before starting and pass it with the options. Check the receipt before considering a new call. Avoid automatic retries.

## Direct local CLI and Node

For a trusted running engine, save https://4o2.org/tools/local.mjs beside setup.mjs. Use Node 22+. In a private folder save the following as engine.json, choose an installed model and run `chmod 600 engine.json`.

```json
{"kind":"ollama","url":"http://127.0.0.1:11434","model":"qwen2.5:7b","trusted":true,"owner":true}
```

Run `node setup.mjs --direct engine.json ask "Title" < note.txt`. The same module exports `nodeLocal(config)`, a sender for `ask(task, input, { send })`, and `askLocal(send, task, input)`. Use kind `openai-compat` with the local server base URL or `raw` with an exact loopback endpoint and `invoke bytes`. Engine hosts can use `engineGate` and `mountV2`. Direct calls need no Drive. Verify engine privacy and never switch a private request to the shared pool automatically.

## Optional desktop bridge

Use the optional Drive bridge on demand for a browser reaching a local engine or for unattended compute on another device. One click starts linking. Confirm the site and digits in the terminal once. The browser remembers the link without a camera. A macOS lab build used about 6.9 MiB of memory at idle.

Use the matching V2 source build and a trusted local engine. Start `4o2-drive serve --confirm` in a terminal. With Drive running on PATH, request a native ticket using `node setup.mjs --local ask "Write a title." < note.txt`. No pairing file is needed.

For a web app use a trusted HTTPS or loopback origin. Add its exact origin with `--allow-origin` when needed. Offer an explicit link action and display the six digits. The owner compares the exact site and number in Drive, then presses Return there. Use `restore()` on later visits. It reads only this origin’s IndexedDB.

```js
const { attach, restore, forget } = await import("https://4o2.org/link.mjs")
const send = await restore() ?? await attach("", {
  confirm: digits => statusLine.textContent = digits
})
// In a separate send action, after reviewing the destination and input
const reply = await ask(task, input, { send, signal })
```

Keep `link.mjs`, `drive.mjs` and `4o2.mjs` together for offline loading. If HTTPS to loopback is blocked, serve the app from a trusted loopback server. For another device, use `4o2-drive invite --origin https://app.example` with the correct LAN address. Pass the one-use invitation privately to `attach(invite)` within two minutes. This path needs browser permission and pinned WebTransport to that IPv4 address. Never send invitations in a URL or to the gateway. A stored link follows routine certificate renewals. If a remote route or its pin window is lost, ask for a new invitation. Offer `forget()` here and `4o2-drive rotate-token` for device-wide revocation.

For a manual V2 code, use `drive(code)` from https://4o2.org/drive.mjs for this session. A second attempt in the shared pool requires the user’s permission for that text turn and `hybrid(send, task, input, { allowCloud: true })`. Only a local pre-execution 429 can switch destinations. A timeout, drop, partial stream or permission failure ends the turn. Leave it off for confidential input. Never replay a binary action this way.

## Optional modules

Load only the module your tool needs. Ordinary calls work without these.

- https://4o2.org/zerosum.mjs gives guests a local byte classifier with `guest(prototypes)`. For prepaid swaps, use `match`, `book` and a single-use `bind` in a trusted host.
- https://4o2.org/prefix.mjs schedules stream acknowledgements with `compile`. Use `bind` with a fresh operation and both Ed25519 keys to verify 165-byte receipts.
- https://4o2.org/q1.mjs checks overlapping witness groups. Pin the operator policy with `pin`, reserve `initial` exposure and use signed stops with `residual`.

Keep paid state in one transactional store. Never copy a live balance, reuse an operation or treat a missing stop as permission to release funds. See https://4o2.org/docs#settlement.

Keep a local copy of the client or replace the call with your own function. The gateway stores accounting metadata. Providers apply their own retention rules. See https://4o2.org/privacy and https://4o2.org/docs. Contact contact@4o2.org.
