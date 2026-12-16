---
name: 4o2-connect
description: Add a V2 text or binary action to a web page, tool, game or Node project. Use a shared text pool or a paired local 4o2-drive.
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

## Terminal

Use Node 22 or newer. From a new folder, create an editable example or run a single call.

```sh
npx create-4o2@2 init note.html
npx create-4o2@2 ask "Write a short title." "A boat at dusk."
```

A saved copy of https://4o2.org/tools/setup.mjs supports the same commands with `node setup.mjs`. Check the process exit status. Report what you actually ran and which destination responded.

## HTTP and raw files

`POST https://4o2.org/v2/invoke/text` accepts a UTF-8 JSON pair `[task,input]` with a 64 KiB maximum. Read SSE data, concatenate `choices[0].delta.content`, require `[DONE]`. To inspect an operation, copy `X-4O2-Operation` into the `Idempotency-Key` header of `GET /v2/receipt/text`.

A private capability has an operator-selected name and token. Keep the token in a server environment. Send a File, Uint8Array or stream with `invoke(name, body, { token, type, signal })` from https://4o2.org/bytes.mjs. Read the returned Response stream directly. The HTTP equivalent is `POST /v2/invoke/NAME` with `Authorization: Bearer TOKEN`. The body is the service input. Never put private credentials in browser builds, chat, ZIPs or URLs.

For a strict project limit, use `fund(name, credits, {token})` from the full module. Pass the returned `channel` with the same token on invokes. Use `balance(name, channel, {token})` to inspect it and `close(name, channel, {token})` after all calls settle. Keep unfinished files separate until EOF.

A 409 can mean an operation was already admitted. A 429 means capacity is unavailable. A transport error can follow a billable dispatch. Use an operation ID and check the receipt before considering a new call. Avoid automatic retries.

## Local choice

For a trusted device, use `4o2-drive pair` and keep the private code in memory. Import `drive` and `hybrid` from https://4o2.org/drive.mjs. Run `await hybrid(drive(code), task, input)`. The default uses loopback HTTP. Choose `drive(code, "wt")` for the paired WebTransport listener. A second attempt in the shared pool requires the user’s permission for that text turn and `{ allowCloud: true }`. Leave it off for confidential input. Never replay a binary action this way.

## Optional modules

Load only the module your tool needs. Ordinary calls work without these.

- https://4o2.org/zerosum.mjs gives guests a local byte classifier with `guest(prototypes)`. For prepaid swaps, use `match`, `book` and a single-use `bind` in a trusted host.
- https://4o2.org/prefix.mjs schedules stream acknowledgements with `compile`. Use `bind` with a fresh operation and both Ed25519 keys to verify 165-byte receipts.
- https://4o2.org/q1.mjs checks overlapping witness groups. Pin the operator policy with `pin`, reserve `initial` exposure and use signed stops with `residual`.

Keep paid state in one transactional store. Never copy a live balance, reuse an operation or treat a missing stop as permission to release funds. See https://4o2.org/docs#settlement.

Keep a local copy of the client or replace the call with your own function. The gateway stores accounting metadata. Providers apply their own retention rules. See https://4o2.org/privacy and https://4o2.org/docs. Contact contact@4o2.org.
