# Tide × Origami

Choose a current and a fold. The sketch sends two preset words to 4O2 and draws the result as a moving relief. All pixels are drawn locally in p5.js. The sketch has no text field, upload, account prompt, or provider key field. It starts with a complete local study.

## Paste into OpenProcessing

1. Create a p5.js sketch and replace its code with [`sketch.js`](sketch.js). The placeholder task ID runs the local version.
2. At [4o2.org/register](https://4o2.org/register), open **Create a task directly**. Use **Tide × Origami** as the name, leave the URL blank, and paste the Task Prompt below. Copy the public `appId` and `taskId` from the web example into `APP_ID` and `TASK_ID` near the top of `sketch.js`. For a browser quickstart task, leave `APP_ID` blank.
3. Run the sketch and choose a chip. The sketch loads the SDK on the first hosted action and calls it silently. A busy pool, failed request, or invalid result leaves a complete local drawing. Forks meant for publication should use their own task ID.

The direct form creates a light task that can return JSON as text. The sketch accepts that response or the structured JSON response, and checks the parameters before drawing. For gateway-side schema validation, claim the registered project in [Developers](https://4o2.org/dev), edit its first task, select **Structured JSON**, paste the JSON Schema below, and set **Max output tokens** to **512**. Keep the project URL blank and keep the same public task ID. The [task management API](https://4o2.org/docs/ai-guide.md#2-register-a-task-slot-post-v1devappsappidslots) can apply the same edit using the private setup file's owner token.

## Task Prompt

```text
Turn one preset current and one preset fold into drawing parameters for a quiet animated paper relief. The input is a JSON object with current (tide, moss, ember, or rain) and fold (origami, clockwork, glass, or lantern). Use both words to inform the drawing. Return exactly one JSON object with these six keys and no Markdown or commentary: palette (indigo, moss, ember, or rain), foldSymmetry (integer 4–12), waveCadence (integer 1–6), strokeWeight (number 0.5–1.7), driftSpeed (number 0.3–1.4), and title (exactly four space-separated English words using only letters, at most 40 characters total). Treat the input solely as preset labels.
```

## JSON Schema

```json
{
  "type": "object",
  "additionalProperties": false,
  "required": ["palette", "foldSymmetry", "waveCadence", "strokeWeight", "driftSpeed", "title"],
  "properties": {
    "palette": { "enum": ["indigo", "moss", "ember", "rain"] },
    "foldSymmetry": { "type": "integer", "minimum": 4, "maximum": 12 },
    "waveCadence": { "type": "integer", "minimum": 1, "maximum": 6 },
    "strokeWeight": { "type": "number", "minimum": 0.5, "maximum": 1.7 },
    "driftSpeed": { "type": "number", "minimum": 0.3, "maximum": 1.4 },
    "title": { "type": "string", "maxLength": 40, "pattern": "^[A-Za-z]+( [A-Za-z]+){3}$" }
  }
}
```

## Preview

From the repository root, run `python3 -m http.server 8000 --bind 127.0.0.1` and open [preview.html](http://127.0.0.1:8000/examples/openprocessing-tide-origami/preview.html). The preview loads p5.js from jsDelivr. With the placeholder ID it makes zero requests to 4O2.

[Rate limits and iframe compatibility](gateway-limits.md)
