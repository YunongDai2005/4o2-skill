# One line in a web export

Load the SDK and this function in your export shell before the game starts. The game handles the move, state and written line. Ask for a live line when the player opts in.

```html
<script src="https://4o2.org/4o2.js"></script>
<script>
async function run4O2(cue, complete) {
  let result = {ok: false};
  try {
    const {outputText} = await O4O2.ask("One line as the gatekeeper.", cue,
      {signal: AbortSignal.timeout(8000)});
    const line = outputText.trim();
    if (line && line.length <= 120 && !/[\r\n<>{}]/.test(line)) result = {ok: true, line};
  } catch {}
  complete(JSON.stringify(result));
}
</script>
```

With Godot 4, attach the GDScript to a node, listen for `completed`, then call `ask(cue)`. With Unity WebGL, include the jslib under Assets/Plugins/WebGL. Declare `[DllImport("__Internal")] static extern void O4O2_Run(string target, string cue);` and handle `On4O2Result(string json)` on the named target. Godot emits a dictionary. Parse the JSON string in Unity. Use your written line whenever `ok` is false.
