# Suggest an edit to a field log

Keep signal checks and tagging in your app. Call `ask()` once when someone requests a suggestion for a note the local rules cannot resolve. Use [the typed SDK or direct HTTP](../../README.md) and check the completed suggestion against the current log before showing it.

Open [Field log](index.html). Try “Use take 2 picture and take 1 audio.” This example checks both take numbers and their usable signals. Choose a destination, review **Text to send**, then choose **Suggest edit**. Normalized text trims the edges, lowercases the note and drops a final period. Exact text keeps the original. The suggestion leaves your tags intact. Export the log before leaving.

Only share approved public, non-personal text. Multiple providers may keep it. Standard is for adults. Ages 13–17 need prior guardian consent and `mode: "restricted"`. No shared calls under 13. Lock mixed-age shared calls to Restricted in your app. Stop if permission or gateway support is missing. [Terms](https://4o2.org/terms)

## Optional Drive connection

Serve this folder with `python3 -m http.server 8000 --bind 127.0.0.1`. Open http://127.0.0.1:8000/ and choose **Link this computer**. Match the origin and digits before pressing Return in Drive.

Pass the connected sender as `{ send, signal }`. If restore fails or returns `undefined`, stop and reconnect. Omitting `send` would send the note to the shared pool. **Forget Drive** removes this browser’s link. [Drive guide](https://4o2.org/docs#drive)
