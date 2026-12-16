# 4O2 CLI

```sh
npx --yes create-4o2@latest --task "Return one English sentiment label."
```

Run this in your project with Node.js 20 or later. The CLI sets up one task and prints a call you can paste into your program. To answer the questions in a terminal, run `npx --yes create-4o2@latest` without flags.

1. **What task should AI perform?** Give `--task` one instruction. Describe what to do with future input. Leave private examples out of the instruction.
2. **Where does your program run?** Choose `--where server`, `browser` or `public-http`. **Anyone with the task ID can call a public HTTP task.** The CLI never picks this option automatically.
3. **How will you call it?** Choose `--call node`, `openai`, `python`, `roblox`, `curl` or `http` on a server. Webpages get a two-line `browser` example automatically.

Will you hand this build to players? Never ship a Run Key. Godot and Unity projects default to `--where browser` for Web exports. For native games, choose `--where public-http` explicitly if anyone may spend the task's quota. Download a prefilled client at [Register](https://4o2.org/register?platform=public-http). Keep private tasks behind your own backend.

The CLI checks top-level filenames and `package.json` locally. HTML, extension manifests and `index.html` in www, public, dist or src take precedence over Python helpers. It recognizes Roblox, Python, Go, Rust, Node, frontend frameworks and HTML pages. It uploads no project files. In an unknown directory, `--json` or a non-interactive shell defaults to a server with Node fetch. Pass `--where` and `--call` to override detection.

## Examples

```sh
npx --yes create-4o2@latest --task "Summarize one note." --where server --call python
npx --yes create-4o2@latest --task "Suggest one shopkeeper greeting." --where server --call roblox
npx --yes create-4o2@latest --task "Give one hint for this puzzle." --where browser
npx --yes create-4o2@latest --task "Label one sensor reading." --where public-http --call curl
npx --yes create-4o2@latest doctor --json
```

For server calls, run the printed command to load `RUN_KEY` in the shell that starts your program. For Roblox **server** setup, enable HTTP and import the saved file as a server secret named `FOUR_O_TWO_RUN` restricted to `4o2.org`. Public HTTP calls need no secret, including on Roblox. For a webpage, load `https://4o2.org/v1/4o2.js` before the snippet and test in the browser. Ship only the task ID.

The CLI keeps the management credential and server secret in separate private files under `${XDG_CONFIG_HOME:-~/.config}/4o2/` by default (`0600` on POSIX). Keep these files out of source control, logs, prompts and client builds. Repeating the command in the same project reuses the saved key. Use `--name` for a separate project.

If a named quickstart conflicts after editing the task or labels, use a fresh `--name` and omit `--state` for a separate task. For damaged state, restore the original private management backup and use `--state "/private/path/project.json"`. A public task ID does not grant management access.

`4o2 doctor --json` checks the local project without issuing keys or running inference. For a missing secret, restore the exact file named in `actions` with mode `0600` and run `recheckCommand`. For a revoked key, run the returned `fixCommand` once on the server. Load the replacement before restarting the server.

For a bound website, try `4o2 doctor --runtime-origin https://user.github.io/repo/ --assurance device --json`. Paths on the same Pages host share an origin. For itch.io register the full creator/game URL and check the game frame’s actual `location.origin`. For a Chrome extension use its `chrome-extension://` panel URL. For a double-clicked HTML file use `--runtime-origin null`. A diagnostic never changes the registered origin.

Server and public HTTP setup send one sample call with “Meeting at eight.” and show timing when available. Use `--no-smoke` to skip it. For agents, `--json` suppresses prompts and returns IDs, file references, the snippet and the sample result without printing secrets. `quickstart --service`, `quickstart --web`, `quickstart --public-keyless`, `init --service` and `--target-runtime` still work.

## Standalone games and workload connectors

New tasks accept code, shaders, audio envelopes and multi-turn messages without extra flags. Setup and sync preserve each existing task’s published settings. For a standalone game, ship the public task ID and SDK. The player's runtime needs WebCrypto and fetch. No browser or developer server is required.

```js
const ai = O4O2.connect(taskId, { keyStore: { get: k => vault.get(k), set: (k, v) => vault.set(k, v) } });
for await (const text of ai.stream("Give me a hint")) show(text);
```

Use a private per-player vault that stores JSON objects. Node can instead pass `{ keyFile: "/private/player/4o2.json" }` (alias `storagePath`, POSIX mode `0600`). The file contains the private stamp and cached grants. Without storage the standalone stamp lives in memory. Pass an optional host-issued `seatTicket` at connect time or per call. Keep workload connector credentials and developer keys on the trusted host, outside the game. Breaking the loop cancels generation. For raw SSE use `await ai.stream(input)` and consume the returned Response.

## Windows PowerShell

```powershell
npx.cmd --yes create-4o2@latest --where server --task "Summarize one note." --shell powershell
```

Paste the printed `$env:RUN_KEY = (Get-Content -LiteralPath '…' -Raw).Trim()` line in the same window, then start your program. Windows defaults to PowerShell. Use `--shell cmd` in Command Prompt and `--shell posix` (or `sh`) in a POSIX shell. Server JSON includes the selected `exportCommand` and all three alternatives under `shellCommands`. Use `--version` or `-v` to check the CLI version.

## Require one label

```sh
npx --yes create-4o2@latest --where server --task "Classify one issue." --labels bug,feature,question
```

Give `--labels` 1–32 unique, nonempty labels separated by commas. Use a single line per label and up to 64 UTF-8 bytes per label, 1024 bytes total. The CLI trims each label, sends the list to quickstart and includes a label check in the example. Rerunning with the same named task or `--state` verifies the labels. It stops if they differ or the server cannot confirm them. Edit the task separately to change the list. If an older server explicitly rejects the field during creation, the CLI warns that only the snippet and smoke test check replies locally.

The smoke test accepts a single label with surrounding whitespace, outer quotes, a single final period or an unambiguous case difference. Extra prose fails with exit code 1 and `smoke.reason` set to `label_mismatch`. The CLI keeps the saved key for a retry.

Without Node.js, send `{"task":"Return one English sentiment label."}` to `POST https://4o2.org/v1/dev/quickstart`. Save the response privately. It can contain **one-time secrets**. See the [public HTTP setup guide](https://4o2.org/docs/setup.md), [browser connection guide](https://4o2.org/docs/connect.md) and [HTTP reference](https://4o2.org/llms-full.txt).

## Leave anytime (`eject` & self-hosting)

```sh
npx --yes create-4o2@latest blackout-check
npx --yes create-4o2@latest eject
```

Run both in your project. Once installed, both commands work offline. `blackout-check [--dir .]` checks saved prompts, remote scripts and calls without nearby error handling. It recognizes `O4O2.ask()` and literal task IDs in JavaScript and Python OpenAI `model` arguments. Verify computed IDs yourself. Test with the hosted domain blocked. A static check cannot confirm that your fallback works.

`eject` reads `4o2.json` and public IDs or this project's private quickstart records. Since 0.2.3, quickstart saves the prompt and labels privately. For an older ID, supply `--task-id ID --task "Original instructions" --labels bug,feature,question` (omit labels for free text). Use an exact `--origin https://app.example` for a website or `--origin null` for opaque origins such as local files. Other sandboxed pages can also send `null`. An origin check alone cannot protect a provider budget. Leave server-only exports restricted to the server.

The five MIT-licensed files in `./4o2-escape-hatch` include the prompts and exclude hosted credentials. Protect that directory. Select `--provider groq` (default), `openai`, `openrouter` or `custom`. Use `--out DIR` for another location or `--force` to replace generated files. Both commands support `--json`.

Follow the generated README to set fresh keys and run `node server.mjs` or deploy a Worker. Keep your task IDs. Point the server SDK's `base_url` to the new host's `/v1`, or load its `/v1/4o2.js` and use `O4O2.connect({ taskId, baseUrl })`. A local copy of the full browser SDK uses `authOrigin: baseUrl`. The exported browser SDK supports only `connect` and `run` for buffered text, labels and basic JSON Schema tasks. For an app using `ask()`, export its instructions as a task and switch the call to `run()`. The generated server supports Run and Chat Completions. Responses and Instant are unavailable.

Both routes validate the complete reply. A single Markdown JSON fence is allowed. Extra prose and schema mismatches return `502 invalid_output`. The portable subset checks types, required and extra properties, nested objects and arrays, `items`, `enum`, `const`, Unicode string lengths and patterns, inclusive and exclusive numeric bounds, and array and object sizes. Unsupported rules such as `$ref` or `oneOf` stop the export, including in optional branches.

Set `maxInputBytes` (or `max_input_bytes`) on a task to limit the sum of UTF-8 message contents before the provider call. The default is 65,536 bytes. A hosted slot's `ext_json.max_input_bytes` maps to `maxMessageBytes` and counts the serialized messages array, including roles and escaping. Both limits apply if both are specified.

Check `requiresWiring` in `eject --json` for platform features you must provide separately, including streaming, `delegate()`, device pairing, passkeys and cloud saves. The `taskWiring` map and affected entries in `tasks.json` identify declared dependencies. Also review your application code, especially for older quickstart records that contain only the prompt and labels.

## Plan a local-first tool

```sh
npx --yes create-4o2@latest plan --need execute --has-local --outbound none --json
npx --yes create-4o2@latest plan --need execute --target file --outbound selected --json
```

`plan` works offline. The optional `--outbound none|selected|allow` adds `outboundPolicy` to its JSON. `none` implies `--local-only`. Neither `selected` nor `allow` grants `--allow-online` or changes the app. Implement that choice in the SDK.

Compute known rules and relative device baselines locally. If evidence is clipped or missing, request another capture. Both paths cost **0 calls**. Use `--save-only` if sync is all you need.

For a correction that needs interpretation, call `const flow = O4O2.delegate({ client: taskId, evaluate, outbound, verify })` once, then `await flow.step(observation)`. Return `resolved`, `insufficient` or `delegate` from `evaluate`. Set `outbound` to `"none"`, a function selecting approved evidence, or `"allow"` (default). Verify each proposal against local state and ignore `superseded` replies. [Replay the same, different and missing-evidence cases](https://4o2.org/docs/open-use.md#delegate-one-decision) before handoff.

## Project commands

On macOS or Linux, install the standalone `4o2` command from `4o2.org` with SHA-256 verification.

```sh
curl -fsSL https://4o2.org/install.sh | sh
4o2 --task "Summarize one note."
```

Other single-command modes still work: `4o2 plan --json` (offline pre-flight, [open-use guide](https://4o2.org/docs/open-use.md)), `4o2 preview --task "Summarize one note." --calls 10 --minutes 60` (private temporary trial), and `4o2 init -y --save-only --url https://reader.example` (zero-LLM portable saves).

To create a standalone HTML project with a saved manifest and structured output, run the following commands.

```sh
npx --yes create-4o2@latest init -y --json --target file --task "Group feedback by intent."
npx --yes create-4o2@latest sync --json
```

*(Once installed via `https://4o2.org/install` or `npm i -D create-4o2`, invoke `4o2` directly: `4o2 sync`, `4o2 test`, `4o2 ship`, `4o2 status`.)*

## Choose what people will open

- **Website or web game.** Use `4o2 init -y --url https://example.org` for a new site. For itch.io, supply the complete creator page URL, including the game slug. The CLI writes `4o2.public.json`.
- **Standalone HTML file.** Run `4o2 init -y --target file --task "Group feedback by intent."` in a new project. The CLI records `"target":"file"` in `4o2.json` and writes `4o2.file.public.json`. This online task accepts calls from any origin with limited capacity. Use `t1-lite` or `t2-core`. Passkey saves require a separate bound target.

For an existing website, `4o2 sync --target file` creates or updates a separate file build. For a file project, `4o2 sync --url https://example.org` does the same for the website. Repeat the override when syncing the second target. Each target has its own public IDs and private management file. `4o2 ship` refuses to bind a portable project because that would break distributed copies.

Embed the chosen public `slot_id` in the build as `O4O2.connect("YOUR_TASK_ID")`. The CLI writes configuration only. Open the final link or double-click the HTML in a fresh browser profile without the author's session. With permission, try a new, non-sensitive input and verify a real response. Check that disconnecting leaves the user's input intact.

## Declarative multi-task config (`4o2.json` → `4o2 sync`)

Define one or more named tasks (character dialogue, structured world/UI state updates, vision, or plain text) in `4o2.json`:

```json
{
  "name": "Starlight Tavern",
  "url": "https://tavern.example",
  "tasks": {
    "npc_talk": {
      "task": "Stay in character as the tavern keeper and reply in 1-3 vivid sentences.",
      "modality": "text",
      "max_output_tokens": 512
    },
    "world_state": {
      "task": "Return updated mood and unlocked event flags from the player's turn.",
      "modality": "strict_json",
      "max_output_tokens": 512,
      "schema": {
        "type": "object",
        "properties": {
          "mood": { "type": "string" },
          "unlocked_event": { "type": "string" }
        },
        "required": ["mood", "unlocked_event"],
        "additionalProperties": false
      }
    }
  }
}
```

Sync this website idempotently to 4O2 and write public IDs (`4o2.public.json`, safe to commit):

```sh
4o2 sync
# or use npx --yes create-4o2@latest sync
```

Your private project management credential stays outside the repo in `${XDG_CONFIG_HOME:-~/.config}/4o2/` (`0600` permissions).

## Check and update a release

Both `sync` and `status` return a `checks` object keyed by current task alias. The original `checkup` field contains the first result. Check each task's `ready` and `blockers` before publishing. A successful sync writes IDs and can still report blocked tasks. These checks evaluate routing without running a model.

```sh
4o2 status --runtime-origin https://html-classic.itch.zone --assurance device
4o2 sync --runtime-origin https://museum.example --assurance passkey
4o2 status --target file --runtime-origin null --assurance device
```

Use the origin where the code executes. For an embedded game, read `location.origin` inside its frame, and keep the full game page URL in the manifest. File builds automatically check the string `null` when no override is given. Use `device` for a visitor without sign-in and `passkey` for a signed-in user.

Changing the modality, JSON schema, tier or output token cap creates a separate task ID on sync. The old ID keeps its original settings for distributed copies. The `preserved` result lists each old ID and its replacement. Prompt-only edits update a task in place. Give a new interaction its own alias if existing copies need the old instructions.

To roll back, restore the earlier `4o2.json` and run `4o2 sync` for the same build target with the original private management file. The CLI reuses recorded IDs for matching versions. Keep the prior public ID file with every downloadable release.

Once older copies can safely stop working, use `4o2 status` to verify the old UUID and run `4o2 retire <old-slot-uuid>`. The CLI protects the current build's IDs. Retirement affects **every copy** using the retired ID. To reactivate it, run `4o2 restore <slot-uuid>` before rolling back. Repeat the original `--target`, `--url`, `--state` and `--out` options if used.

## Preview & calibrate in terminal (`4o2 test`)

Verify task output and `strict_json` schemas directly from the terminal before wiring frontend UI:

```sh
4o2 test npc_talk --input "Is the back room open tonight?"
4o2 test world_state --input "Player hands over the brass key." --json
```

Save a verified calibration sample so 4O2 continuously matches compatible models to your task:

```sh
4o2 test world_state --input "Player hands over the brass key." \
  --expected '{"mood":"trusting","unlocked_event":"cellar_door"}' --save
```

## Promote to production & inspect status

When moving from `localhost` to your public HTTPS origin (keeping `localhost` enabled for development unless `--disallow-localhost` is passed):

```sh
4o2 ship https://tavern.example
4o2 status
```

## Links

- Website & developer console: https://4o2.org · https://4o2.org/dev
- Concise AI index: https://4o2.org/llms.txt
- Complete reference & host recipes (Web, MV3, SwiftUI, Godot, Unity, itch.io, CLI): https://4o2.org/llms-full.txt
- Agent Skill (`4o2-connect`): https://github.com/YunongDai2005/4o2-skill
