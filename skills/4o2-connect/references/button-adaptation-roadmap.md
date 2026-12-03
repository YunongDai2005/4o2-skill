# Sign in with 4O2 Button Standard

The live **Sign in with 4O2** specification at [`https://4o2.org/docs/connect.md`](https://4o2.org/docs/connect.md) defines four implementation tiers paired with [`https://4o2.org/4o2-button.css`](https://4o2.org/4o2-button.css), the official `≤` emblem [`https://4o2.org/4o2-mark.svg`](https://4o2.org/4o2-mark.svg), and `O4O2.renderButton()` in [`4o2.js`](https://4o2.org/4o2.js) / [`4o2.mjs`](https://4o2.org/4o2.mjs). Interactive preview and snippet generator: [`https://4o2.yulid.org/#configurator`](https://4o2.yulid.org/#configurator).

## Four implementation tiers

1. **Tier 1 (Recommended) — Browser SDK (`O4O2.renderButton`)**: Renders a standard or icon-only `<button type="button" class="o4o2-btn ...">` containing `.o4o2-btn__state`, `.o4o2-btn__mark`, and `.o4o2-btn__label`, and links `/4o2-button.css` once unless `injectStylesheet: false` is passed.
2. **Tier 2 — HTML button + official stylesheet**: Link `https://4o2.org/4o2-button.css` directly and render `.o4o2-btn` markup.
3. **Tier 3 — Self-hosted standard CSS**: Copy the exact Light / Dark / Neutral / Auto design tokens and interaction layers for `style-src 'self'` apps.
4. **Tier 4 — Custom / Host-adaptive entry**: Match host typography, surfaces, and corner radius for editorial or bespoke interfaces while obeying all text, mark-integrity, accessibility, equal-prominence, and anti-phishing rules.

## Visual tokens, interaction layers, and official mark

- **Pure neutral monochrome themes (`"4O2"` uses the same color & weight `500` as the label)**:
  - `light`: `#FFFFFF` fill, `#747775` border, `#1F1F1F` text & state overlay, `#0B0B0B` `≤` mark.
  - `dark`: `#131314` fill, `#8E918F` border, `#E3E3E3` text & `≤` mark, `#FFFFFF` state overlay.
  - `neutral`: `#F2F2F2` fill, transparent border, `#1F1F1F` text & state overlay, `#0B0B0B` `≤` mark.
  - `auto`: Light default + Dark under `@media (prefers-color-scheme: dark)`.
- **Dimensions, shapes, alignment, and modes**:
  - Types: `standard` (mark + label) or `icon` (`40×40px` `large`, `36×36px` `medium`, `32×32px` `small`, with `aria-label`).
  - Shapes: `rectangular` (`4px`) or `pill` (`20px`).
  - Fixed heights: `large` (`40px`, `0 12px` padding), `medium` (`36px`, `0 12px`), `small` (`32px`, `0 10px`).
  - Width & alignment: `auto` (`min-content`–`400px`) or `full` (`100%`); `align: "center"` (default) or `"left"` (`.o4o2-btn--left`, spreading mark left and centering label).
- **Hover, focus & disabled states**:
  - Hover neutral shadow `0 1px 2px 0 rgba(0, 0, 0, 0.20), 0 1px 3px 1px rgba(0, 0, 0, 0.12)` + `.o4o2-btn__state` `opacity: 0.08`; active/focus overlay `0.12` + `:focus-visible` outline `2px solid currentColor`.
  - Disabled `.o4o2-btn__content` opacity `0.38`.
- **Official brand mark (`https://4o2.org/4o2-mark.svg`)**:
  - Rounded-monolith `≤` emblem (`viewBox="0 0 128 128"`, `fill-rule="evenodd"`), sized `18×18px` visually inside the `20×20px` `.o4o2-btn__mark` box (`1px` inset, `12px` gap).
  - Preserve `1:1` aspect ratio and monochrome fill (`#0B0B0B` / `#E3E3E3`) on Light/Dark/Neutral surfaces — do not stretch, recolor, place on arbitrary colored backgrounds, or substitute unofficial marks.

## Do / Don't & anti-phishing rules

- **Action phrase + `"4O2"` required**: Use `Continue with 4O2`, `Sign in with 4O2`, `Sign up with 4O2`, `Connect 4O2`, or localized equivalents (`使用 4O2 继续`, `使用 4O2 登录`, etc.). Never display bare `"4O2"` without an action verb.
- **Equal prominence & incremental authorization**: Match the visual weight of other third-party sign-in options. Request `scope: "openid"` for sign-in alone and `scope: "openid invoke"` only when hosted AI inference is needed.
- **Anti-phishing**: Only initiate a top-level navigation or user-gesture popup to `https://4o2.org/auth` with PKCE `S256`, `state`, and optional `dpop_jkt`. Never run WebAuthn Passkey ceremonies inside an iframe or ask users for emails, passwords, or API keys.
