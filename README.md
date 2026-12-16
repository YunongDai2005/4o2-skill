# 4O2 Connect

Give a note a title, stream dialogue into a game or send a file to one service. Keep the instruction and the result in your own app.

```js
import { ask } from "./sdk/4o2.mjs"
const { outputText } = await ask("Write a short title.", "An owl landed on the pier.")
```

The shared text pool works when capacity is available. The gateway keeps accounting metadata. The model provider sees the text. Use a trusted local engine for private notes.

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

Use Node 22 or newer. Save the [CLI](packages/4o2-cli/README.md) or install `create-4o2@2` after publication. Keep server tokens private. For files, import `invoke` from [bytes.mjs](sdk/bytes.mjs) and stream the response. For local use, import `drive` and `hybrid` from [drive.mjs](sdk/drive.mjs). [The skill](skills/4o2-connect/SKILL.md) covers pairing and fallback consent.

For advanced use, import [slot rotation](sdk/zerosum.mjs), [prefix receipts](sdk/prefix.mjs) or [Q1 exposure](sdk/q1.mjs) separately. The [guide](https://4o2.org/docs#settlement) includes a local example.

## Verify a release

Run `npm run build && npm test`. With matching repositories, run `node scripts/check-mirrors.mjs /path/to/4o2`. The tests use loopback fixtures. [Guide](https://4o2.org/docs) · [Privacy](https://4o2.org/privacy) · contact@4o2.org
