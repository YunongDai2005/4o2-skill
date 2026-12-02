# Continue with 4O2 button roadmap

The planned **Continue with 4O2** horizontal bar gives users a familiar Passkey sign-in entry point alongside controls such as **Continue with Google** or **Sign in with GitHub**.

## Path A · Host already has OAuth buttons

Place the bar alongside the host's Google, GitHub, or Microsoft buttons. Match their height, corner radius, border weight, font family, and spacing, including padding and the gap between buttons. Reuse the host's hover and visible keyboard focus treatments.

## Path B · Host has no login system

Place a lightweight trigger beside the first action that needs hosted inference. Match the app's CSS palette, radius, and typography. Explain the benefit before asking the user to authorize. For example, “Generate a short title for this note. Continue with a Passkey. No email, password, or API key needed.”

## Anti-phishing requirement

The host button only initiates a top-level navigation or opens a popup to `https://4o2.org/auth` with a PKCE `S256` challenge, `dpop_jkt`, and a fresh `state`. WebAuthn Passkey verification must take place on the real `https://4o2.org` origin. Never perform the Passkey ceremony in an embedded third-party iframe or in the host's script.
