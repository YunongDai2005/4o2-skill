# Sign in with 4O2 Button Standard

The live **Sign in with 4O2** specification at [`https://4o2.org/docs/connect.md`](https://4o2.org/docs/connect.md) pairs shared cross-platform guardrails with host-UI alignment controls via [`https://4o2.org/4o2-button.css`](https://4o2.org/4o2-button.css), the official `≤` emblem [`https://4o2.org/4o2-mark.svg`](https://4o2.org/4o2-mark.svg), and `O4O2.renderButton()` in [`4o2.js`](https://4o2.org/4o2.js) / [`4o2.mjs`](https://4o2.org/4o2.mjs). Use these button rules for a dedicated sign-in control. For a hosted task, bind the existing action button to the managed SDK flow described in [the skill](../SKILL.md). Its optional passive attribution mark has no click handler.

## Fixed requirements (do not change)

- **Official `≤` mark (`4o2-mark.svg`)**: Always render inside a button container (`1:1` ratio, `17×17px` visual mark inside `20×20px` slot with `1.5px` padding), colored `#0B0B0B` on Light/Neutral or `#E3E3E3` on Dark.
- **Action-phrase titles**: Use `Continue with 4O2`, `Sign in with 4O2`, `Sign up with 4O2`, `Connect 4O2`, or localized equivalents (`使用 4O2 继续`, `使用 4O2 登录`, etc.). Never show bare `"4O2"`.
- **Neutral monochrome surfaces**: Light (`#FFFFFF` / `#747775`), Dark (`#131314` / `#8E918F`), Neutral (`#F2F2F2`), or Auto; uniform `500` label text (`#1F1F1F` / `#E3E3E3`, contrast ≥ 4.5:1) with no colored `"4O2"` wordmark.
- **Equal prominence & above-the-fold placement**: Display at least as large and prominent as sibling sign-in buttons without requiring scroll.
- **Minimum size & margin**: `min-height: 30px` (`40px`–`44px` recommended), `min-width: 140px` for standard buttons, outer margin ≥ `1/10` of button height (`≥ 4px` at `40px`), single-line ellipsis truncation.
- **Privacy & incremental auth**: Delay sign-in until value is clear; request `scope: "openid"` first and upgrade to `"openid invoke"` on demand; never ask for emails, passwords, or API keys; prefer the centered first-party popup at `https://4o2.org/auth` so returning passkeys are recognized across sites without creating duplicate accounts (`mode: "direct"` automatically opens the popup on first visits and Safari/iOS).

## Allowed host customizations

- **Typography**: Default `font-family: inherit` adapts directly to host UI fonts; tune `--o4o2-font-size` (`40%`–`43%` of button height, e.g., `14px`–`15px` at `40px`) and `--o4o2-font-weight`.
- **Corner radius**: Built-in `rectangular` (`4px`), `rounded` (`8px`), `pill` (`9999px`), or any host radius via `--o4o2-radius` (such as `0px` square or `10px` card radius).
- **Height, alignment, & icon-text gap**: Match sibling heights via `--o4o2-height`, choose `center` or `left` alignment, and tune `--o4o2-gap` (default `8px`).
- **Surface finish**: Set `--o4o2-shadow-hover: none` for flat UIs or subtle neutral borders/overlays (`8%` hover, `12%` active/focus, `38%` disabled).
- **Modes**: `standard` (mark + label) or `icon` (`1:1` square/circle icon-only with `aria-label`).
