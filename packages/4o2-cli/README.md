# 4O2 v2.0.5 · SDK and terminal

Add one bounded text call inside your existing app, framework, game, extension or agent workflow. Use the SDK subpath below, a local [4o2.mjs](https://4o2.org/4o2.mjs) with [4o2.d.mts](https://4o2.org/4o2.d.mts) and its [license](https://4o2.org/LICENSE.txt), or [POST https://4o2.org/v2/invoke/text](https://4o2.org/docs#http) directly. No account, key or page generator is needed.

```js
import { ask } from "create-4o2/sdk"

export function run(task, input) {
  return ask(task, input)
}
```

Use only approved public, non-personal text. Multiple providers may receive it. Standard (18+) is the default. It omits the mode header and keeps all four providers eligible. For ages 13–17 with prior guardian consent or mixed-age apps without an 18+ gate, use `ask(task, input, { mode: "restricted" })` or send `X-4O2-Mode: restricted`. Keep Restricted on every shared call, retry and export. No shared calls under 13. In Restricted mode, only OpenCode Go and eligible OpenAI can answer. A Groq or Gemini selection stops with 429. Never downgrade or retry automatically. See [Terms](https://4o2.org/terms) and [Privacy](https://4o2.org/privacy).

## Use the installed commands

Both `4o2` and `create-4o2` run the same CLI with Node 22+. Supply input as an argument or via stdin.

```sh
4o2 ask "Summarize" "The last train now leaves at nine."
4o2 ask "Summarize" < input.txt
```

Set `FOURO2_MODE=restricted` for every restricted shared `ask`, `invoke text`, live `verify`, `init` and `studio`. Verify that the destination enforces it. Local engines, Drive and eject are separate destinations and cannot use that setting. Stop if a required sender or restriction is unavailable.

The whole text request including JSON must fit in 65,536 UTF-8 bytes. Anonymous output defaults to 2,048 tokens. SSE is capped at 2 MiB. Pass a tier only for anonymous shared text. Priority, private text and local engines require a pair. The SDK returns `outputText` and a possibly null `op`. Validate the completed text before use.

The CLI streams previews to stdout and can fail after writing partial text. Wait for exit code zero before using it. Keep text out of CI logs. The shared CLI deadline is 120 seconds. The SDK leaves timeouts to the caller. Use `FOURO2_TRACE=1` for operation IDs on stderr. A 429 may follow dispatch. Check `4o2 receipt text OPERATION` with the original origin and grant. A receipt describes transfer only.

Use `FOURO2_BASE` for a canonical origin and `FOURO2_TOKEN` for a trusted server grant. The `ask` command reads environment settings, not flags for base or tier. A priority dispatch spends a slot even on refusal. Never ship grants to a browser.

Alternatively, check the [release hashes](https://4o2.org/tools/release.json) and use [setup.mjs](https://4o2.org/tools/setup.mjs) as `node setup.mjs ask "Summarize" < input.txt`. Local adapters also need [local.mjs](https://4o2.org/tools/local.mjs) beside it.

## Optional CI check

`4o2 verify FILE` replays synthetic success, refusal, missing end and truncation offline. For the unchanged [example vector](https://4o2.org/tools/title.task.json), you can pin the reviewed bytes.

```sh
4o2 verify title.task.json --sha256 32d1aace6b56764bdea1914ab41f1b471d02d6e8d9212b6e195891d0674672eb
```

The pin checks the vector only. Verify the CLI separately. With permission, append `--base ORIGIN` after a trusted pin for one anonymous live check. This ignores environment destinations and tokens. Check response quality and your own fallback separately.

## Optional examples

`4o2 init note.html` writes a Field notes demo. `4o2 studio` writes a standalone title example with `title(input, { signal, onText })`. They use the shared origin regardless of `FOURO2_BASE`, lock Restricted when set at generation and refuse to overwrite files. Neither migrates a project. Keep the existing action, remove unused key injection, revoke exposed keys and inspect rebuilt code and source maps.

## Self-host text

`4o2 eject` writes one dependency-free `worker.mjs` for a personal or team gateway. Use your own provider account and budget. This service is for adult or organization account holders. It rejects `restricted`, `online`, `hold` and unknown modes before admission. Standard style hints leave provider settings unchanged. Never remove a required restriction to retry.

### On this computer

Use Node 22+ with built-in SQLite (22.13+ without flags). Replace the model and full HTTPS chat completions URL. The provider must support streaming, `max_completion_tokens` and `store: false`. Review its retention policy separately.

```sh
4o2 eject
export MODEL=your-model
export UPSTREAM=https://provider.example/chat/completions
export APP_ORIGIN=http://localhost:5173
node worker.mjs
```

Enter the provider key at the hidden terminal prompt. The gateway keeps it in process memory. For unattended use, supply `API_KEY` as a server secret. Never pass keys as arguments. The listener defaults to `HOST=127.0.0.1` and `PORT=8787`. Use the exact address printed at startup. Set `APP_ORIGIN` to the browser app’s origin, without a path or trailing slash. Omit it for server-only use. Requests carrying an Origin then fail.

```js
const base = "http://127.0.0.1:8787"
const reply = await ask(task, input, { base })
```

Use your existing SDK. No pairing or extra client files. For a trusted team server, set a long random `ACCESS_TOKEN` on the gateway and use `ask(task, input, { base, token })` with that separate secret. Keep it out of browser bundles. The CLI equivalents are `FOURO2_BASE` and `FOURO2_TOKEN`. For a new approved public call to `https://4o2.org`, omit both options or unset both variables. Never retry on a different destination automatically.

### LAN, Docker or Cloudflare

- For native HTTPS set `TLS_CERT` and `TLS_KEY` to PEM file paths and choose `HOST` and `PORT`. Clients must trust the certificate. Set `PUBLIC_ORIGIN` to the exact external HTTPS origin if the name or port differs. This is required for wildcard listeners. The gateway checks the Host header.
- For Docker, run `node worker.mjs` in a Node image. Mount the file and certificates read-only, set `HOST=0.0.0.0`, supply `PUBLIC_ORIGIN` and publish only the intended TLS port. Use server secrets and a private volume for `DB_FILE`.
- For a trusted TLS proxy on the same machine, set `TRUST_PROXY=1` and `PUBLIC_ORIGIN`. Keep the listener on loopback. Only loopback peers are accepted in this mode. Preserve the external Host header. Forwarding headers do not set the expected host.
- On Cloudflare Workers deploy the same file as a module. Bind a dedicated D1 database as `DB`, set `MODEL`, `UPSTREAM` and any browser `APP_ORIGIN`, and store `API_KEY` and optional `ACCESS_TOKEN` as secrets. No Node compatibility flag is needed.

Control access and set an independent provider spending limit. Origin checks cannot authenticate callers. Without a token, anyone who can reach the host outside a browser can spend its budget.

### Limits and retries

`DAILY_CALLS` defaults to 100 per UTC day across one ledger. Set 0 to pause. Node uses in-memory SQLite unless you set `DB_FILE` to a dedicated persistent path. Restarting an in-memory server resets both the counter and duplicate protection. D1 and SQLite initialize their own tables. Keep one ledger for callers sharing a ceiling.

The gateway accepts the same text pair and optional tiers. Allow 15 seconds for 64 KiB of JSON and 120 seconds for 2 MiB of SSE. The SDK supplies an operation ID within 60 seconds of the server clock. The ledger retains today’s and yesterday’s IDs and UTC days. A failed dispatch counts. A duplicate or exhausted budget returns 429. A fresh ID can spend again. This endpoint has no shared grants or receipts.

## Direct execution on this computer

For a trusted engine you already run, create `engine.json` in a private directory. Replace the model with an installed ID.

```json
{"kind":"ollama","url":"http://127.0.0.1:11434","model":"qwen2.5:7b","trusted":true,"owner":true}
```

```sh
chmod 600 engine.json
4o2 --direct engine.json ask "Title" < note.txt
```

Always pass `--direct` explicitly. Older tools can ignore an environment-only choice. The CLI requires a regular owner-only file on a POSIX system. Use literal HTTP loopback. For a local OpenAI-compatible server, use `"kind":"openai-compat"` and its base URL. The adapter checks the advertised model before sending text. Ollama models marked remote are refused. Review your engine’s network and logging settings separately. For a protected endpoint replace `owner` with a private `token` of 32–128 base64url characters.

For a binary service use `{"kind":"raw","url":"http://127.0.0.1:8090/convert","owner":true,"trusted":true}` in a private raw.json. Run `4o2 --direct raw.json invoke bytes < input.bin > output.part`. Keep the output only on exit code zero. Both directions are capped at 512 MiB. Direct text accepts a 64 KiB pair and up to 1 MiB of response. Each sender defaults to two active calls and a 120-second timeout. Direct mode never retries in the shared pool.

## Node and host programs

```js
import { readPrivate, nodeLocal, askLocal } from "create-4o2/local"
const send = nodeLocal(await readPrivate("engine.json"))
const { outputText } = await askLocal(send, "Write a title.", "A fox on the ice.")
```

From the package, import from `create-4o2/local`. Reuse the sender. For binary Node streams call `await pipeLocal(config)(source, sink, { signal })`. For an existing server, `mountV2` returns a request handler. Supply a random 32-byte base64url grant from private storage. Bind its device and policy with `readGrant` if using a file. Only mount the selected paths. Use trusted TLS outside loopback.

```js
import { engineGate, mountV2, readGrant } from "create-4o2/local"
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

Use the optional Drive bridge on demand for a browser reaching a local engine or for unattended compute on another device. One click starts linking. Confirm the site and digits in the terminal once. The browser remembers the link without a camera.

If you already run the matching V2 `4o2-drive serve`, put its executable on PATH. With the same OS user, choose a command for your engine.

```sh
4o2 --local ask "Write a title." < note.txt
4o2 --local invoke bytes < in.wav > out.wav
```

The CLI asks Drive for one call permit through a local pipe. Set `FOURO2_DRIVE_BIN` or `FOURO2_STATE_DIR` for a different executable or private state directory. The manual alternative is `FOURO2_DRIVE` pointing to a private `4o2-drive pair --json` file. Keep it out of source control. Choose one destination per call.

If `restore()` fails or returns `undefined`, stop and reconnect. Never pass a missing sender into `ask` or omit it to retry in the cloud.

[Browser and HTTP guide](https://4o2.org/docs) · contact@4o2.org
