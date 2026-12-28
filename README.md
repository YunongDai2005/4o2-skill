# 4O2 Connect

Add one short reply to an action your project already has. Call `ask()` in your app, game, extension or agent tool, or use [`POST https://4o2.org/v2/invoke/text`](#direct-http). Shared text needs no account or API key.

Keep [4o2.mjs](sdk/4o2.mjs), its TypeScript declarations [4o2.d.mts](sdk/4o2.d.mts) and [license](sdk/LICENSE.txt) beside your module. If you use npm, install `create-4o2@2.0.4` and import `ask` from `"create-4o2/sdk"` instead.

```js
import { ask } from "./4o2.mjs"

export async function hint(cue, signal) {
  const { outputText } = await ask("Give the player one subtle hint.", cue, {
    mode: "restricted",
    signal: AbortSignal.any([signal, AbortSignal.timeout(8000)])
  })
  const line = outputText.trim()
  return line.length <= 120 && !/[\r\n]/.test(line) ? line : null
}
```

Call `hint("The key is under the cat.", controller.signal)` when the player asks. Use a fresh `AbortController` and cancel on a scene change. Show the finished line as plain text. If the call fails, returns `null` or arrives too late, keep the written hint.

## What leaves the app

Send only approved, public, non-personal text. Several providers may receive and retain both the task and input. Keep drafts out of logs and credentials on the server. [Privacy](https://4o2.org/privacy)

Standard is for adults (18+). Ages 13–17 need prior guardian consent and `mode: "restricted"`. No shared calls under 13. In mixed-age apps, lock every shared call, retry and export to Restricted. Stop if permission is missing or withdrawn, or the gateway cannot enforce the mode. A 429 can follow dispatch. Never retry automatically or switch to Standard. [Terms](https://4o2.org/terms)

## Fit the call to your project

- In a framework, call from the existing event handler. Cancel on edit or unmount. Bundle the SDK locally in [extensions](https://4o2.org/docs#extensions).
- For a [coding agent](skills/4o2-connect/SKILL.md), adapt the authorized tool function. Keep history, permissions and next steps in the host. Test with synthetic input. Ask before sending drafts or running a live check.
- Treat `onText` as a preview. Validate the final `outputText` against your own rules before changing state. The operation ID `op` can be null.

The v2.0.4 reference values are `ask.defaults = { tier: 2048, mode: "", style: "", cache: false }`. Pass only the options you need. Spreading the defaults adds a third item to the request. Only anonymous shared text accepts an explicit tier. The default budget of 2,048 output tokens includes reasoning.

## Direct HTTP

Use the same action from a native game or any client that can read an event stream.

```http
POST https://4o2.org/v2/invoke/text
Content-Type: application/json
X-4O2-Mode: restricted

["Give the player one subtle hint.","The key is under the cat."]
```

Send two nonblank strings in `[task, input]`. Keep the entire JSON body within 65,536 UTF-8 bytes. Adults using Standard can omit the mode header.

Require HTTP success and `text/event-stream`. Decode UTF-8 incrementally, join each event’s data lines and collect `choices[0].delta.content`. Accept nonblank text only after `[DONE]` and clean EOF. Reject errors, malformed events, `finish_reason: "length"` and streams over 2 MiB including framing. [HTTP and receipts](https://4o2.org/docs#http)

## Examples and optional tools

- [Game dialogue](examples/game-engines/) and [p5.js](examples/openprocessing-tide-origami/) keep the game and drawing local.
- [Feedback tags](examples/github-pages-text-classifier/), [field log](examples/local-first-delegation/) and [checklist](examples/00-five-line-quickstart.html) show how to keep manual edits.
- [CLI guide](packages/4o2-cli/README.md) · [setup.mjs](tools/setup.mjs) · [starter.html](tools/starter.html) · [4O2 Take](https://parts.4o2.org/v2/)

## Verify the release

Run `npm run build && npm test` with Node 22+. Compare the [release files](tools/release.json) with `node scripts/check-mirrors.mjs /path/to/4o2`. In the release checkout, use `node scripts/pack-cli.mjs /existing/output/folder` to prepare the npm archive.

[Guide](https://4o2.org/docs) · [Local engines](https://4o2.org/docs#local) · contact@4o2.org
