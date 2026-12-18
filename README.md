# 4O2 Connect

Get a text reply in a tool or game. Shared text needs no API key. Multiple providers may receive the same input.

```js
import { ask } from "./sdk/4o2.mjs"
const { outputText } = await ask("Write a title.", "An owl landed on the pier.")
console.log(outputText)
```

From a terminal with Node 22+ run `npx create-4o2@2.0.1 ask "Title" "A boat at dusk."` Or save [note.html](tools/starter.html). The file opens offline and requests a shared reply on click.

## Examples

- [Play the HTML game](https://play.4o2.org/#sky) · [Make a CSS palette](https://play.4o2.org/#theme) · [Try an issue form](https://play.4o2.org/#issue). Use public examples. The limited trial sends on click and can reach several providers.

- [Checklist](examples/00-five-line-quickstart.html) and [feedback tags](examples/github-pages-text-classifier/) keep the draft editable.
- [Field log](examples/local-first-delegation/) checks the signal locally. Review the text before sending.
- [p5.js](examples/openprocessing-tide-origami/) · [Godot and Unity](examples/game-engines/)

## Connections

- [4O2 Take](https://parts.4o2.org/v2/) builds a local action and lists its permissions.
- [Local engine](https://4o2.org/docs#local) with `--direct`. For a browser or another device use the optional [Drive bridge](https://4o2.org/docs#drive).
- [Google AI Studio](https://4o2.org/docs#studio) · [Self-host](https://4o2.org/docs#eject)
- Keep grants on a server. [Priority and receipts](https://4o2.org/docs#priority) · [Files](https://4o2.org/docs#files) · [Settlement](https://4o2.org/docs#settlement)

## Verify

Run `npm run build && npm test`. Compare release files with `node scripts/check-mirrors.mjs /path/to/4o2`. To stage the CLI archive, run `node scripts/pack-cli.mjs /existing/output/folder` in the release checkout.

[Guide](https://4o2.org/docs) · [Agent skill](skills/4o2-connect/SKILL.md) · [CLI guide](packages/4o2-cli/README.md) · [Privacy](https://4o2.org/privacy) · contact@4o2.org
