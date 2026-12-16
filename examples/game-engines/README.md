# NPC dialogue for Godot 4 Web and Unity WebGL

Start with [The last ferry](../itchio-html5-npc-dialogue/) to see both fares work offline. In an engine, write a fallback line for every choice and update the game state before requesting dialogue. Send only what the character can observe. The engine decides inventory, clues and endings.

For optional live lines, run this once in your project directory. Change the instruction to fit your character.

```sh
npx --yes create-4o2@latest --where browser --name npc-dialogue --task "Reply as the ferry keeper in one short line. Respect the stated outcome." --json
```

Set **one public `taskId`** in the HTML shell below. Each published remix needs its own task. Never share private management credentials, owner tokens, Run Keys or setup files in scripts, builds, Git or prompts.

## HTML shell for Godot and Unity

In Godot 4, paste this into the Web export preset’s **Head Include**. In Unity, place it in the Web template’s `index.html` before the loader. Leave `taskId` empty to exercise the fallback without loading the SDK. With an ID, the SDK loads asynchronously. Early turns can use the written lines while it loads.

```html
<script>
  (() => {
    const taskId = "";
    if (taskId) {
      const sdk = document.createElement("script");
      sdk.src = "https://4o2.org/v1/4o2.js";
      document.head.append(sdk);
    }
    let ai;
    function client() {
      if (!taskId || !window.O4O2) throw { code: "dialogue_unavailable" };
      return ai ??= window.O4O2.connect(taskId);
    }
    window.session4O2 = async done => {
      let connected = false;
      try { connected = Boolean(await client().getSession()); } catch {}
      done(JSON.stringify({ connected }));
    };
    window.connect4O2 = async done => {
      try { await client().ensureAuthorized(); }
      catch (error) { return done(JSON.stringify({ ok: false, code: error?.code ?? "request_failed" })); }
      done(JSON.stringify({ ok: true }));
    };
    window.run4O2 = async (input, done, autoAuthorize = false) => {
      let result;
      try {
        const reply = await client().run(input, { autoAuthorize, signal: AbortSignal.timeout(8000) });
        const line = typeof reply.outputText === "string" ? reply.outputText.trim() : "";
        result = !reply.neutralFallback && reply.source !== "fallback" && line && line.length <= 240 && !/[\r\n<>{}]/.test(line)
          ? { ok: true, output: line, source: reply.source ?? "shared-pool" }
          : { ok: false, code: "invalid_dialogue", source: "fallback" };
      } catch (error) {
        result = { ok: false, code: error?.code ?? "request_failed", source: "fallback", status: error?.status,
          retryAfterSeconds: error?.retryAfterSeconds ?? 0 };
      }
      done(JSON.stringify(result));
    };
  })();
</script>
```

Call once per player action. Use the written line on **any** failed result and advance the turn once. Show `source` beside the line. A `413` means the cue was too large. On `429`, respect `retryAfterSeconds` before offering a retry. Preserve player input on cancellation. For optional title-screen sign-in, check `window.session4O2` and call `window.connect4O2` only from an explicit menu action. Keep automatic authorization off during play.

## Godot 4 Web

Attach [the wrapper](godot4_web_4o2.gd) to a node named `Dialogue`. Keep it alive while waiting. A scene with a `Line` label can handle one action like this.

```gdscript
func on_fare_paid() -> void:
    $Dialogue.completed.connect(on_fare_reply, CONNECT_ONE_SHOT)
    $Dialogue.ask("The passenger paid one coin.", false)

func on_fare_reply(result: Dictionary) -> void:
    $Line.text = result.output if result.ok else "Still warm from your hand."
```

Keep other actions disabled until completion. An optional menu call to `connect_4o2()` uses the same signal, so handle it separately.

## Unity WebGL

Copy [the plug-in](unity_webgl_4o2.jslib) to `Assets/Plugins/WebGL/`. Save this as `O4O2Dialogue.cs` and attach it to an active GameObject with a unique name. Call `Ask(question)` from your game's action button and subscribe to `Completed` to read the JSON result. Keep the GameObject active and its name stable until the response returns.

For dialogue, parse the result with `JsonUtility.FromJson<Reply>(json)` using `[Serializable] public class Reply { public bool ok; public string output; }`. Show `reply.output` only when `reply.ok` is true and the line is present. Otherwise show that choice’s written fallback. For optional sign-in bind a separate menu button to `Connect4O2()`. Its result also arrives via `Completed`.

```csharp
using System;
using System.Runtime.InteropServices;
using UnityEngine;

public class O4O2Dialogue : MonoBehaviour
{
    public event Action<string> Completed;
    [SerializeField] private bool autoAuthorize = false;
    private bool pending;

    #if UNITY_WEBGL && !UNITY_EDITOR
    [DllImport("__Internal")]
    private static extern void O4O2_RunWithOptions(string target, string question, int autoAuthorize);
    [DllImport("__Internal")]
    private static extern void O4O2_Connect(string target);
    #endif

    public void Ask(string question)
    {
        if (pending || string.IsNullOrWhiteSpace(question)) return;
        #if UNITY_WEBGL && !UNITY_EDITOR
        pending = true;
        O4O2_RunWithOptions(gameObject.name, question, autoAuthorize ? 1 : 0);
        #else
        On4O2Result("{\"ok\":false,\"code\":\"web_only\"}");
        #endif
    }

    public void Connect4O2()
    {
        if (pending) return;
        #if UNITY_WEBGL && !UNITY_EDITOR
        pending = true;
        O4O2_Connect(gameObject.name);
        #else
        On4O2Result("{\"ok\":false,\"code\":\"web_only\"}");
        #endif
    }

    [UnityEngine.Scripting.Preserve]
    public void On4O2Result(string json)
    {
        pending = false;
        Completed?.Invoke(json);
    }
}
```

## Verify the offline fallback and publish on itch.io

1. Serve the exported files locally with a blank `taskId`. Complete two different choices. Check that each shows its own authored line and advances exactly once without a request to 4O2.
2. Set your public ID and try a live turn. Block the SDK and inference requests, reload the local build and replay both choices. The same outcomes should hold. Bundle all engine assets for fully offline play.
3. Upload a ZIP containing `index.html` at the root with the engine’s export files. Check one turn in the [itch.io embed](https://itch.io/docs/creators/html5). For a URL-bound project, verify the actual iframe origin is allowed. If sign-in is offered, cancel it and confirm play continues.

## Interrogation task

The separate [interrogation game](../05-web-game-interrogation.html) reads structured replies directly. For that example, register a `strict_json` slot with these instructions and set `output_schema_json` to the schema below. The localhost starter slot can return plain text, which the game shows without unlocking a clue.

> Play Mira, the station's night guard. Answer the player's question in one sentence. The missing key is in the bottom drawer of your desk. Reveal the drawer only when asked about the key or your desk. Set `clue_unlocked` to true when you reveal the drawer.

```json
{
  "type": "object",
  "properties": {
    "reply": { "type": "string" },
    "clue_unlocked": { "type": "boolean" }
  },
  "required": ["reply", "clue_unlocked"],
  "additionalProperties": false
}
```
