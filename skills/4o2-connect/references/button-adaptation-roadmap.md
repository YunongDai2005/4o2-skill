# Sign in with 4O2 Button Standard

The live **Sign in with 4O2** specification at [`https://4o2.org/docs/connect.md`](https://4o2.org/docs/connect.md) defines four implementation tiers modeled on standard OAuth sign-in guidelines, paired with [`https://4o2.org/4o2-button.css`](https://4o2.org/4o2-button.css) and `O4O2.renderButton()` in [`4o2.js`](https://4o2.org/4o2.js) / [`4o2.mjs`](https://4o2.org/4o2.mjs).

## Four implementation tiers

1. **Tier 1 (Recommended) — Browser SDK (`O4O2.renderButton`)**: Renders a standard `<button type="button" class="o4o2-btn ...">` and links `/4o2-button.css` once unless `injectStylesheet: false` is passed.
2. **Tier 2 — HTML button + official stylesheet**: Link `https://4o2.org/4o2-button.css` and render `.o4o2-btn` classes directly.
3. **Tier 3 — Self-hosted standard CSS**: Copy the exact Light / Dark / Neutral / Auto design tokens for `style-src 'self'` apps.
4. **Tier 4 — Custom / Host-adaptive entry**: Match host typography, surfaces, and corner radius for editorial or bespoke interfaces while obeying all text, accessibility, equal-prominence, and anti-phishing rules.

## Visual tokens and mark reservation

- **Themes**:
  - `light`: `#FFFFFF` fill, `#747775` border, `#1F1F1F` text, `#225D49` (`4O2` ink-green accent).
  - `dark`: `#131314` fill, `#8E918F` border, `#E3E3E3` text, `#66B89A` accent.
  - `neutral`: `#F2F2F2` fill, transparent border, `#1F1F1F` text, `#225D49` accent.
  - `auto`: Light default + Dark under `@media (prefers-color-scheme: dark)`.
- **Shapes & Sizes**: `rectangular` (`4px`) or `pill` (`9999px`); `large` (`40px`), `medium` (`36px`), `small` (`32px`); `auto` (`180px`–`400px`) or `full` (`100%`).
- **Reserved brand mark**: `18×18px` (`1:1`) leading slot (`.o4o2-btn__mark`, `12px` leading padding, `10px` gap). v1 standard buttons are text-only — **do not invent or inline an unofficial 4O2 icon**.

## Do / Don't & anti-phishing rules

- **Action phrase + `"4O2"` required**: Use `Continue with 4O2`, `Sign in with 4O2`, `Sign up with 4O2`, `Connect 4O2`, or localized equivalents (`使用 4O2 继续`, `使用 4O2 登录`, etc.). Never display bare `"4O2"` without an action verb.
- **Equal prominence & incremental authorization**: Match the visual weight of sibling OAuth buttons (Google, GitHub). Request `scope: "openid"` for sign-in alone and `scope: "openid invoke"` only when hosted AI inference is needed.
- **Anti-phishing**: Only initiate a top-level navigation or user-gesture popup to `https://4o2.org/auth` with PKCE `S256`, `state`, and optional `dpop_jkt`. Never run WebAuthn Passkey ceremonies inside an iframe or ask users for emails, passwords, or API keys.
