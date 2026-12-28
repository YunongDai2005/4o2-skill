# Tide × Origami

Use one `ask()` call to suggest a variation in an existing p5.js sketch. Draw each local choice immediately. In [preview.html](preview.html), click a current or fold, or use the arrow keys and Enter. Only **Ask for a variation** sends the two settings and a fixed instruction. Multiple providers may keep them.

The preview loads [4o2.js](../../sdk/4o2.js) locally and works offline. For a module, import `ask` from [4o2.mjs](../../sdk/4o2.mjs) with [4o2.d.mts](../../sdk/4o2.d.mts) and the [license](../../sdk/LICENSE.txt), or from `create-4o2/sdk`. In OpenProcessing, [sketch.js](sketch.js) works on its own. To enable shared variations, bind `requestVariation(ask)` to a separate button after checking permission.

Standard (18+) is the default. For ages 13–17 with prior guardian consent or mixed-age apps without an 18+ gate, set `SCOPE` to `Object.freeze({ mode: "restricted" })` in the sketch before distributing it. The preview label follows that setting. In your own handler, use `requestVariation(ask, { mode: "restricted" })` for every shared call. No shared calls under 13. Stay local if permission or support for Restricted is missing. [Terms](https://4o2.org/terms)

The palettes, fold limits and four-word titles are choices for this drawing. Validate the finished reply before applying it. A changed selection, timeout, refusal or invalid reply leaves the local study in place.
