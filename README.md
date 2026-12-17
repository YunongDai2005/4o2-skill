# 4O2 Connect

Give a note a title, stream dialogue into a game or send a file to one service. Keep the instruction and the result in your own app.

```js
import { ask } from "./sdk/4o2.mjs"
const { outputText } = await ask("Write a short title.", "An owl landed on the pier.")
```

Exported a Google AI Studio app? [Replace the browser key and prepare a self-hosted exit](packages/4o2-cli/README.md#google-ai-studio).

Shared text needs no account or installation. The gateway uses healthy cyclic capacity from OpenCode Go, Groq and Google before any funded OpenAI fallback. A refusal can send the same text to another provider. When slots fill, public network groups served least recently go first. Several callers can share one group.

With a private grant, use `ask(task, input, { token })` from a trusted host. A priority call dispatches once at most. The text receipt shows retired slots in `retired`. A pre-dispatch 429 spends nothing and creates no receipt. A refused dispatch still retires one slot. Keep tokens out of shipped games and pages. Capacity is best effort, with no guaranteed throughput for resale.

| Try it | What to change |
| --- | --- |
| [Note tidier](examples/00-five-line-quickstart.html) | Edit the instruction or replace the model call with your own function. |
| [Midnight Ferry](examples/itchio-html5-npc-dialogue/index.html) · [ZIP](dist/midnight-ferry.zip) | Two fares and two endings. The game owns the outcome. |
| [Feedback desk](examples/github-pages-text-classifier/index.html) | Accept an exact tag or let the reader choose one. |
| [Field log](examples/local-first-delegation/index.html) | Check the signal locally. Share the approved text only. |
| [Tide and Origami](examples/openprocessing-tide-origami/) | Validate drawing parameters in p5.js. |
| [Game engines](examples/game-engines/) | Connect a browser export to a single line of dialogue. |

## Start from a terminal

```sh
node tools/setup.mjs init note.html
node tools/setup.mjs ask "Give me one verb." "A fox on the ice."
```

Use Node 22 or newer. The [editable starter](tools/starter.html) works without a package install. It opens offline. Its button requests a shared reply. Save the [CLI](packages/4o2-cli/README.md) for a terminal. Keep server tokens private. For files, import `invoke` from [bytes.mjs](sdk/bytes.mjs) and stream the response.

## Use your own computer

For a running engine, save [local.mjs](https://4o2.org/tools/local.mjs) beside [setup.mjs](https://4o2.org/tools/setup.mjs). Node 22+ calls Ollama, an OpenAI-compatible local server or a raw endpoint directly. Use `node setup.mjs --direct engine.json ask "Title" < note.txt`. The [CLI guide](packages/4o2-cli/README.md) includes the private config, binary pipe and optional in-process V2 gate. No Drive install is needed.

## Link a browser or another device

Use the optional Drive bridge on demand for a browser reaching a local engine or for unattended compute on another device. One click starts linking. Confirm the site and digits in the terminal once. The browser remembers the link without a camera. A macOS lab build used about 6.9 MiB of memory at idle.

Start the matching V2 `4o2-drive serve --confirm` with a trusted local engine. Use `node tools/setup.mjs --local ask "Title" < note.txt` from the same OS account. In [Field Log](examples/local-first-delegation/README.md), compare the site and six digits before pressing Return in the terminal. The optional [link module](sdk/link.mjs) remembers one scoped key and connection details per origin. A second device can accept a two-minute invitation with pinned WebTransport. [The skill](skills/4o2-connect/SKILL.md) covers attachment, renewal, storage and consent.

For advanced use, import [slot rotation](sdk/zerosum.mjs), [prefix receipts](sdk/prefix.mjs) or [Q1 exposure](sdk/q1.mjs) separately. The [guide](https://4o2.org/docs#settlement) includes a local example.

## Verify a release

Run `npm run build && npm test`. With matching repositories, run `node scripts/check-mirrors.mjs /path/to/4o2`. The tests use loopback fixtures and install the staged CLI archive into an empty offline project. A checkout of the release repository can stage that archive with `node scripts/pack-cli.mjs /existing/output/folder`. Packaging adds the exact checkout repository coordinate and CLI subdirectory to a temporary manifest for provenance. The test does no registry lookup. The ZIP digest is in [dist](dist/midnight-ferry.zip.sha256). [Guide](https://4o2.org/docs) · [Privacy](https://4o2.org/privacy) · contact@4o2.org
