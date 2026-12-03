# Sign in with 4O2 Button Standard

The live **Sign in with 4O2** specification at [`https://4o2.org/docs/connect.md`](https://4o2.org/docs/connect.md) defines four implementation tiers paired with [`https://4o2.org/4o2-button.css`](https://4o2.org/4o2-button.css) and `O4O2.renderButton()` in [`4o2.js`](https://4o2.org/4o2.js) / [`4o2.mjs`](https://4o2.org/4o2.mjs). Interactive preview and snippet generator: [`https://4o2.yulid.org/#configurator`](https://4o2.yulid.org/#configurator).

## Four implementation tiers

1. **Tier 1 (Recommended) — Browser SDK (`O4O2.renderButton`)**: Renders a standard `<button type="button" class="o4o2-btn ...">` containing `.o4o2-btn__state` and `.o4o2-btn__content > .o4o2-btn__label`, and links `/4o2-button.css` once unless `injectStylesheet: false` is passed.
2. **Tier 2 — HTML button + official stylesheet**: Link `https://4o2.org/4o2-button.css` directly and render `.o4o2-btn` markup.
3. **Tier 3 — Self-hosted standard CSS**: Copy the exact Light / Dark / Neutral / Auto design tokens and interaction layers for `style-src 'self'` apps.
4. **Tier 4 — Custom / Host-adaptive entry**: Match host typography, surfaces, and corner radius for editorial or bespoke interfaces while obeying all text, accessibility, equal-prominence, and anti-phishing rules.

## Visual tokens, interaction layers, and mark reservation

- **Neutral container themes + 4O2 ink-green accents**:
  - `light`: `#FFFFFF` fill, `#747775` border (`#225D49` hover), `#1F1F1F` text, `#225D49` `4O2` accent, `#24342E` state overlay.
  - `dark`: `#131314` fill, `#8E918F` border (`#66B89A` hover), `#E3E3E3` text, `#66B89A` accent, `#FFFFFF` state overlay.
  - `neutral`: `#F2F2F2` fill, transparent border (`#225D49` hover), `#1F1F1F` text, `#225D49` `4O2` accent, `#24342E` state overlay.
  - `auto`: Light default + Dark under `@media (prefers-color-scheme: dark)`.
- **Dimensions, shapes, and alignment**:
  - Shapes: `rectangular` (`4px`) or `pill` (`20px`).
  - Fixed heights: `large` (`40px`, `0 12px` padding), `medium` (`36px`, `0 12px`), `small` (`32px`, `0 10px`).
  - Width & alignment: `auto` (`min-content`–`400px`) or `full` (`100%`); `align: "center"` (default) or `"left"` (`.o4o2-btn--left`).
- **Hover, focus & disabled states**:
  - Hover elevation shadow `0 1px 2px 0 rgba(36, 52, 46, 0.24), 0 1px 3px 1px rgba(36, 52, 46, 0.12)` + `.o4o2-btn__state` `opacity: 0.08`; active/focus overlay `0.12` + `:focus-visible` outline.
  - Disabled `.o4o2-btn__content` opacity `0.38`.
- **Empty reserved brand mark (v1 text-only)**:
  - Future official marks occupy a **`20×20px`** `.o4o2-btn__mark` box (`18×18px` visual mark, `12px` gap), alongside future `40×40px` icon-only presets (`.o4o2-btn--icon`).
  - v1 standard buttons leave the mark slot **empty** — **do not draw placeholder boxes, invent unofficial 4O2 icons, or borrow third-party logos or color schemes**.

## Do / Don't & anti-phishing rules

- **Action phrase + `"4O2"` required**: Use `Continue with 4O2`, `Sign in with 4O2`, `Sign up with 4O2`, `Connect 4O2`, or localized equivalents (`使用 4O2 继续`, `使用 4O2 登录`, etc.). Never display bare `"4O2"` without an action verb.
- **Equal prominence & incremental authorization**: Match the visual weight of other third-party sign-in options. Request `scope: "openid"` for sign-in alone and `scope: "openid invoke"` only when hosted AI inference is needed.
- **Anti-phishing**: Only initiate a top-level navigation or user-gesture popup to `https://4o2.org/auth` with PKCE `S256`, `state`, and optional `dpop_jkt`. Never run WebAuthn Passkey ceremonies inside an iframe or ask users for emails, passwords, or API keys.
