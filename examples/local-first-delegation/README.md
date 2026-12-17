# Field log

Open index.html for local checks and the shared options. The selected take names a picture and an audio source. Confirm both explicitly. Negations or unclear directions stay here. Check the preview before **Suggest edit**. The app verifies take numbers and signal quality. You choose the final tag.

The browser bridge is optional. For terminal or Node use, [call the engine directly](../../packages/4o2-cli/README.md).

For Drive, serve this example from its own directory with `python3 -m http.server 8000 --bind 127.0.0.1` and open http://127.0.0.1:8000/. Use the same port when you return. Start the matching V2 `4o2-drive serve --confirm` with your local engine. Choose **Link this computer**. Check the exact site and number before pressing Return in Drive. Review the summary before sending. A reload restores the link without contacting the engine.

On a different device use a trusted HTTPS page, allow its exact origin in Drive and paste a private `4o2-drive invite --origin https://app.example` invitation within two minutes. Substitute the actual app origin. Browser permission and direct pinned WebTransport are required. A manual loopback pairing code lasts for the tab.

Export the session before closing. The export excludes credentials. **Forget Drive** removes this site’s saved link in your browser. `4o2-drive rotate-token` revokes all device links.
