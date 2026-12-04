# 4O2 in browser games

## HTML shell for Godot and Unity

Add this to your Web export's HTML shell. In Godot 4, paste it into the Web export preset's **Head Include** field. In Unity, add it to the Web template's `index.html` before the loader. Set both public IDs for a published game or leave both `undefined` for a localhost sandbox.

```html
<script src="https://4o2.org/4o2.js"></script>
<script>
  (() => {
    const appId = undefined, slotId = undefined;
    let ai;
    const client = () => (ai ??= O4O2.connect({ appId, slotId }));
    // Optional: check or complete sign-in on the title screen before fullscreen gameplay.
    window.session4O2 = async (done) => done(JSON.stringify({ connected: Boolean(await client().getSession()) }));
    window.connect4O2 = async (done) => {
      try { await client().ensureAuthorized(); done(JSON.stringify({ ok: true })); }
      catch (error) { done(JSON.stringify({ ok: false, code: error?.code ?? "request_failed" })); }
    };
    window.run4O2 = async (input, done, autoAuthorize = true) => {
      let result;
      try {
        const { outputJson, outputText } = await client().run(input, { autoAuthorize });
        result = { ok: true, output: outputJson ?? outputText };
      } catch (error) {
        result = { ok: false, code: error?.code ?? "request_failed",
          retryAfterSeconds: error?.retryAfterSeconds ?? 0 };
      }
      done(JSON.stringify(result));
    };
  })();
</script>
```

You decide when sign-in appears: for fullscreen or story-heavy games, check `window.session4O2` on launch and call `window.connect4O2` from a title-screen or main-menu button (then pass `autoAuthorize = false` during gameplay so scenes are never interrupted); or call `window.run4O2` directly from an in-game player action. Keep the question and game state in the engine. On `access_denied`, leave the draft in place. If `retryAfterSeconds` is positive, wait that long before offering a retry.

## Godot 4 Web

Attach [the GDScript wrapper](godot4_web_4o2.gd) to a node and call `ask(question)` from your game's action button. Connect the `completed` signal to read the result dictionary and advance the turn on success. Keep the node alive until the response returns.

For title-screen sign-in, call `connect_4o2()` from the menu button and read its result from `completed`. During gameplay, call `ask(question, false)` to keep any sign-in prompt in the menu.

## Unity WebGL

Copy [the plug-in](unity_webgl_4o2.jslib) to `Assets/Plugins/WebGL/`. Save this as `O4O2Dialogue.cs` and attach it to an active GameObject with a unique name. Call `Ask(question)` from your game's action button and subscribe to `Completed` to read the JSON result. Keep the GameObject active and its name stable until the response returns.

For title-screen sign-in, disable **Auto Authorize** in the Inspector and bind your menu button to `Connect4O2()`. Its result also arrives via `Completed`.

```csharp
using System;
using System.Runtime.InteropServices;
using UnityEngine;

public class O4O2Dialogue : MonoBehaviour
{
    public event Action<string> Completed;
    [SerializeField] private bool autoAuthorize = true;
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

## Publish on itch.io

1. Paste `https://<creator>.itch.io/<game>` into [4O2 Register](https://4o2.org/register) and review the inferred task.
2. Include `https://4o2.org/4o2.js` in the game's HTML shell and set the two public IDs.
3. Upload the [single HTML game](../05-web-game-interrogation.html) or a ZIP with `index.html` and the engine's export files. [itch.io upload guide](https://itch.io/docs/creators/html5)
4. In [Developers](https://4o2.org/dev), verify that the app allows the origin of the running game frame. If needed, register the build's origin separately.
5. Test one completed turn and one canceled sign-in from the published game page.

## Interrogation task

For the interrogation game, register a `strict_json` slot with these instructions and set `output_schema_json` to the schema below. The localhost starter slot can return plain text, which the game shows without unlocking a clue.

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
