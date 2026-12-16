# 4O2 in a terminal

Use Node 22 or newer. Run one text instruction or make an editable HTML file.

```sh
npx create-4o2@2 ask "Write a four-word title." "The river froze before sunrise."
npx create-4o2@2 init note.html
```

The public text pool accepts a pair of strings when capacity is available. The task lives in your code. A provider sees the input. The gateway keeps only accounting metadata. Save personal notes locally and send text with the author’s consent.

For a local engine, save the output of `4o2-drive pair --json` in a private file and set `FOURO2_DRIVE` to its path. Calls then go to the paired loopback listener. Unset it to use the shared pool.

For a private capability, provide `FOURO2_TOKEN` through the environment. Choose your gateway with `FOURO2_BASE`. Pipe binary data with `4o2 invoke bytes < in.wav > out.wav`. The operator defines the capability name and accepted format.

Set `FOURO2_TRACE=1` to write a cloud operation ID to stderr. Use `4o2 receipt text OPERATION` to inspect the debit. A failed stream can leave partial output. Write to a temporary file and check the exit code before replacing a destination.

[Browser and HTTP guide](https://4o2.org/docs) · contact@4o2.org
