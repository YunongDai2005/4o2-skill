# 4O2 in a terminal

Save [setup.mjs](https://4o2.org/tools/setup.mjs) in an empty folder and use Node 22 or newer. The [standalone page](https://4o2.org/tools/starter.html) is the same editable document produced by `init`. It opens offline and sends a note only when you press its button.

```sh
node setup.mjs ask "Write a four-word title." "The river froze before sunrise."
node setup.mjs init note.html
```

The public text pool accepts a pair of strings when capacity is available. The task lives in your code. A provider sees the input. The gateway keeps only accounting metadata. Save personal notes locally and send text with the author’s consent.

For a trusted local engine, start the matching V2 `4o2-drive serve` and put its executable on PATH. With the same OS user, run one of these commands according to the selected engine.

```sh
node setup.mjs --local ask "Write a title." < note.txt
node setup.mjs --local invoke bytes < in.wav > out.wav
```

The CLI asks Drive for one call permit through a local pipe. Set `FOURO2_DRIVE_BIN` or `FOURO2_STATE_DIR` for a different executable or private state directory. The manual alternative is `FOURO2_DRIVE` pointing to a private `4o2-drive pair --json` file. Keep it out of source control. Choose one destination per call.

For a private capability, provide `FOURO2_TOKEN` through the environment. Choose your gateway with `FOURO2_BASE`. Pipe binary data with `node setup.mjs invoke bytes < in.wav > out.wav`. The operator defines the capability name and accepted format.

Set `FOURO2_TRACE=1` to write a cloud operation ID to stderr. Use `node setup.mjs receipt text OPERATION` to inspect the debit. A failed stream can leave partial output. Write to a temporary file and check the exit code before replacing a destination.

[Browser and HTTP guide](https://4o2.org/docs) · contact@4o2.org
