# AI NPC dialogue in an itch.io HTML5 game without player API keys

In [The last ferry](index.html), Nell accepts a coin or a lullaby for the crossing. Ask her about the light or the bell as you land. Each choice has a written reply, so the story works even if the browser never loads the SDK.

## Play locally

Open `index.html` to play with the written lines. For a live turn, run this inside the starter folder and open [the local game](http://127.0.0.1:8000/).

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

The first choice on localhost lets the SDK set up a development task. Try both fares. Paying leaves you with zero coins. Singing lets you keep one. Nell can change her words, but the fare and destination come from JavaScript.

## Give your fork its own task

Run this once in the new project, or have your coding agent do it. Setup needs no 4O2 account.

```sh
npx --yes create-4o2@latest quickstart --web --name last-ferry --task "Speak as Nell, a night ferry keeper. React to the given scene in one line of up to 120 characters. Dialogue only. Respect the stated outcome." --json
```

Replace the empty string in `const TASK_ID = "";` with your public `taskId`. Keep owner credentials and private state files out of the game. If you forked a configured game, replace its ID so your players use your project's allocation.

With a blank ID the game uses written dialogue everywhere except HTTP(S) on `localhost`, `127.0.0.1` and `[::1]`. This includes the shared itch.io frame at `https://html-classic.itch.zone`. The frame's hostname alone cannot identify the creator.

## Upload to itch.io

1. From this folder, run `zip ../last-ferry.zip index.html`. The ZIP opens directly to `index.html`. All art, styles and game logic are in that file.
2. Choose **HTML Game** in the [itch.io upload settings](https://itch.io/docs/creators/html5). Upload the ZIP and enable browser play. Try a 660 × 540 embed or launch fullscreen.
3. In the embedded preview, play through both turns. Then block the SDK in your browser, reload and repeat. You should land with the same number of coins.

The game asks for one short line per choice. It sends only the current location and a written scene cue to [4O2](https://4o2.org/). Light tasks run without player keys or login popups. The gateway retains no prompts or replies. The model provider processes the cue under its own terms. [Privacy](https://4o2.org/privacy)

Light interactive calls run on 4O2's built-in shared tier. A timeout, a busy pool (`429` or `503`) or a malformed reply uses the line for that exact choice. The page ignores overlapping clicks and never calls the model from a timer or render loop. **Cross again** resets the game locally.

To write a new scene, edit the `turns` array. Keep the cost and other rules in the game, give Nell only what she can observe in `cue`, and write a `line` you would happily ship on its own.

[Agent skill](../../skills/4o2-connect/SKILL.md) · [Godot and Unity bridges](../game-engines/README.md) · [MIT license](../../LICENSE)
