# One line in a web export

Load the SDK and this function in your export shell before the game starts. The game handles the choice, coins, location and written line. Ask for a live line when the player opts in.

```html
<script src="https://4o2.org/4o2.js"></script>
<script>
async function run4O2(cue, complete) {
  let result = {ok: false};
  try {
    const {outputText} = await O4O2.ask("Speak as a ferry keeper. Give one short line.", cue,
      {signal: AbortSignal.timeout(8000)});
    if (outputText.length <= 120) result = {ok: true, line: outputText};
  } catch {}
  complete(JSON.stringify(result));
}
</script>
```

With Godot 4, attach the GDScript to a node, listen for `completed`, then call `ask(cue)`. With Unity WebGL, include the jslib under Assets/Plugins/WebGL. Declare `[DllImport("__Internal")] static extern void O4O2_Run(string target, string cue);` and handle `On4O2Result(string json)` on the named target. Both bridges return a JSON object. Use your written line whenever `ok` is false.
