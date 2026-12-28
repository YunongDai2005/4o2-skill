# Suggest a feedback tag

Add one `ask()` call to your existing **Suggest a tag** handler. Import it from [4o2.mjs](../../sdk/4o2.mjs) with [4o2.d.mts](../../sdk/4o2.d.mts) and the [license](../../sdk/LICENSE.txt), or from `create-4o2/sdk`. [SDK and HTTP examples](../../README.md)

In [this demo](index.html), the only tags are `bug`, `feature` and `question`. Change the prompt and allowed labels together. Trim and lowercase the completed reply, then check for an exact match. Editing the note or choosing a tag by hand cancels the suggestion. Manual tagging works offline.

Send only public, non-personal feedback you have permission to share. Multiple providers may keep it. The demo lets you select a mode. In a mixed-age app, lock shared calls to `mode: "restricted"`. Ages 13–17 need prior guardian consent. Standard is for adults. No shared calls under 13. Keep manual tagging available if permission or service is unavailable. [Terms](https://4o2.org/terms)
