# 4O2 in a terminal

Save [setup.mjs](https://4o2.org/tools/setup.mjs) in an empty folder and use Node 22 or newer. The [standalone page](https://4o2.org/tools/starter.html) is the same editable document produced by `init`. It opens offline and sends a note only when you press its button.

```sh
node setup.mjs ask "Write a four-word title." "The river froze before sunrise."
node setup.mjs init note.html
```

Shared text needs no account or installation. The gateway uses healthy cyclic capacity from OpenCode Go, Groq and Google before any funded OpenAI fallback. A refusal can send the same text to another provider. When slots fill, public network groups served least recently go first. Several callers can share one group.

With a private grant, use `ask(task, input, { token })` from a trusted host. A priority call dispatches once at most. The text receipt shows retired slots in `retired`. A pre-dispatch 429 spends nothing and creates no receipt. A refused dispatch still retires one slot. Keep tokens out of shipped games and pages. Capacity is best effort, with no guaranteed throughput for resale.

Use `FOURO2_TOKEN` for private CLI calls. The public text limit is 65,536 UTF-8 bytes including the JSON pair. Public output defaults to 2,048 tokens with a 2 MiB SSE cap. Keep the original input if a request fails.

## Google AI Studio

For a text-only Vite or HTML export, save [setup.mjs](https://4o2.org/tools/setup.mjs) and run `node setup.mjs studio` (installed CLI `create-4o2 studio`). This writes a self-contained `service.mjs`. Existing files stay untouched. Use `title(note, { signal, onText })` for cancellation and previews.

1. Remove the old Google client and key literals. Delete the `GEMINI_API_KEY` injection from Vite’s `define`, any client env aliases and unused `loadEnv` code. Run `npm uninstall @google/genai` if unused. Revoke exposed keys and remove old public builds.
2. Copy the original text instruction into `task` in service.mjs. Import the action from your Vite service or a browser module. Keep the input editable and tell users that multiple providers may receive shared requests.

```js
import { title } from "./service.mjs"
const { outputText } = await title(note)
```

3. Rebuild and inspect the emitted JS and source maps for key values. Test with a sample note. Move files, tools and structured-output validation separately.

## Self-host text

Run `node setup.mjs eject` (installed CLI `create-4o2 eject`). Host the generated `worker.mjs` on your own Worker. Set the server secret `API_KEY`, a model ID in `MODEL`, a full HTTPS OpenAI-compatible chat completions URL in `UPSTREAM`, and the exact browser origin in `APP_ORIGIN`. The upstream must support streaming and `max_completion_tokens`. Add access controls and spending limits before opening traffic. Origin checks alone cannot authenticate callers.

Use exact origins for `base` and `APP_ORIGIN` (no path or trailing slash). Change one line in service.mjs and rebuild.

```js
const base = "https://api.example"
```

For an existing SDK call use `ask(task, input, { base })`. The handler serves anonymous V2 text SSE. It has no shared-pool grants, deduplication or receipts. Keep tokens off this route.

## Direct execution on this computer

Save [local.mjs](https://4o2.org/tools/local.mjs) next to setup.mjs. The npm package includes both. For a trusted engine you already run, create `engine.json` in a private directory. Replace the model with an installed ID.

```json
{"kind":"ollama","url":"http://127.0.0.1:11434","model":"qwen2.5:7b","trusted":true,"owner":true}
```

```sh
chmod 600 engine.json
node setup.mjs --direct engine.json ask "Title" < note.txt
```

Always pass `--direct` explicitly. Older tools can ignore an environment-only choice. The CLI requires a regular owner-only file on a POSIX system. Use literal HTTP loopback. For a local OpenAI-compatible server, use `"kind":"openai-compat"` and its base URL. The adapter checks the advertised model before sending text. Ollama models marked remote are refused. Review your engine’s network and logging settings separately. For a protected endpoint replace `owner` with a private `token` of 32–128 base64url characters.

For a binary service use `{"kind":"raw","url":"http://127.0.0.1:8090/convert","owner":true,"trusted":true}` in a private raw.json. Run `node setup.mjs --direct raw.json invoke bytes < input.bin > output.part`. Keep the output only on exit code zero. Both directions are capped at 512 MiB. Direct text accepts a 64 KiB pair and up to 1 MiB of response. Each sender defaults to two active calls and a 120-second timeout. Direct mode never retries in the shared pool.

## Node and host programs

```js
import { readPrivate, nodeLocal, askLocal } from "./local.mjs"
const send = nodeLocal(await readPrivate("engine.json"))
const { outputText } = await askLocal(send, "Write a title.", "A fox on the ice.")
```

From the package, import from `create-4o2/local`. Reuse the sender. For binary Node streams call `await pipeLocal(config)(source, sink, { signal })`. For an existing server, `mountV2` returns a request handler. Supply a random 32-byte base64url grant from private storage. Bind its device and policy with `readGrant` if using a file. Only mount the selected paths. Use trusted TLS outside loopback.

```js
import { engineGate, mountV2, readGrant } from "./local.mjs"
const gate = engineGate({
  origins: ["https://tool.example"],
  grant: () => readGrant("grant.json", "studio", "text-only")
})
const handler = mountV2(gate, {
  text: async ([task, input], signal) => ({
    type: "text/event-stream",
    body: streamLocalChat(task, input, signal)
  })
})
```

Implement `streamLocalChat` with a checked local model and an iterable of SSE byte chunks ending with a [DONE] event. A raw handler receives a byte iterable and abort signal. Consume the whole input and honor cancellation. The gate opens no listener and maintains no account ledger. Its replies carry `op: null`.

## Optional browser and cross-device bridge

Use the optional Drive bridge on demand for a browser reaching a local engine or for unattended compute on another device. One click starts linking. Confirm the site and digits in the terminal once. The browser remembers the link without a camera. A macOS lab build used about 6.9 MiB of memory at idle.

If you already run the matching V2 `4o2-drive serve`, put its executable on PATH. With the same OS user, choose a command for your engine.

```sh
node setup.mjs --local ask "Write a title." < note.txt
node setup.mjs --local invoke bytes < in.wav > out.wav
```

The CLI asks Drive for one call permit through a local pipe. Set `FOURO2_DRIVE_BIN` or `FOURO2_STATE_DIR` for a different executable or private state directory. The manual alternative is `FOURO2_DRIVE` pointing to a private `4o2-drive pair --json` file. Keep it out of source control. Choose one destination per call.

For a private capability, provide `FOURO2_TOKEN` through the environment. Choose your gateway with `FOURO2_BASE`. Pipe binary data with `node setup.mjs invoke bytes < in.wav > out.wav`. The operator defines the capability name and accepted format.

Set `FOURO2_TRACE=1` to log an operation ID to stderr. A local ID can precede admission. A shared 429 may follow dispatch. Use `node setup.mjs receipt text OPERATION` to inspect the debit. A failed stream can leave partial output. Write to a temporary file and check the exit code before replacing a destination.

[Browser and HTTP guide](https://4o2.org/docs) · contact@4o2.org
