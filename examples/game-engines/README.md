# One line of game dialogue

Call `ask()` when a player requests a hint. Keep the move, scene and written fallback in the game. Send only an approved public cue such as “The key is under the cat.” Multiple providers may retain it. Leave player names, chat and save data out.

## Web exports

Bind the action in your existing JavaScript entry point before starting the game. Keep [4o2.mjs](../../sdk/4o2.mjs), [4o2.d.mts](../../sdk/4o2.d.mts), the [license](../../sdk/LICENSE.txt) and [bridge.mjs](bridge.mjs) beside that module. Bundlers can import `ask` from `create-4o2/sdk`.

```js
import { ask } from "./4o2.mjs"
import { game } from "./bridge.mjs"

window.run4O2 = game(ask)
```

Standard (18+) is the default. The bridge passes only a deadline signal. For ages 13–17 with prior guardian consent or mixed-age games without an 18+ gate, bind `window.run4O2 = game(ask, { mode: "restricted" })` in every export. Check permission before each call. No shared calls under 13. Stay with the written hint if permission or gateway support is missing. [Terms](https://4o2.org/terms)

- **Godot 4** — Attach [the web adapter](godot4_web_4o2.gd) to a node, listen for `completed(result)` and call `ask(cue)`. The result is a dictionary.
- **Unity WebGL** — Put [the plug-in](unity_webgl_4o2.jslib) in `Assets/Plugins/WebGL`. Declare `[DllImport("__Internal")] static extern void O4O2_Run(string target, string cue);` and parse the JSON in `On4O2Result(string json)` on the named object.

Allow one request at a time. Use `line` as plain text only when `ok` is true and the same scene is active. The gatekeeper, eight-second deadline and 120-character limit belong to this example. Choose a task and checks that fit your game.

## Native builds

Use [`POST https://4o2.org/v2/invoke/text`](../../README.md#direct-http) with the engine’s streaming HTTP client. Omit the mode header for Standard (18+). For Restricted, send `X-4O2-Mode: restricted`. Apply the same checks to the completed line. The web adapters need a browser.
