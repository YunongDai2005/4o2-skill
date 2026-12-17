# Field log

Open index.html. Enter both takes in the form `Use take 2 picture and take 1 audio.` Check **Text to send**. Normalized text trims the edges, lowercases the note and drops a final period. Exact text keeps the original. Both require an explicit selection. **Suggest edit** checks the reply against your choices and usable takes. Export before leaving. Credentials stay out of the JSON.

For [Drive](https://4o2.org/docs#drive), serve this folder with `python3 -m http.server 8000 --bind 127.0.0.1`. Open http://127.0.0.1:8000/ and choose **Link this computer**. Match the origin and digits before pressing Return in Drive. Return on the same port to reuse the link.

**Forget Drive** removes this browser’s link. `4o2-drive rotate-token` revokes every link. [Other devices](../../SKILL.md#optional-drive)
