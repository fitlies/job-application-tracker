---
name: Job Application Tracker
description: Calm, high-contrast private dashboard for tracking Google Sheets job applications, Follow-up Radar, and Scout openings across Sage Paper light and True OLED Black dark themes.
colors:
  forest-emerald: "#086a54"
  forest-emerald-deep: "#055240"
  forest-emerald-soft: "#e2f0e9"
  oled-mint: "#52c4a0"
  oled-mint-bright: "#6cd4b3"
  oled-mint-deep: "#031912"
  oled-mint-wash: "#0f2920"
  sage-canvas: "#f4f5f1"
  paper-surface: "#ffffff"
  sage-subtle: "#eef1eb"
  sage-filter: "#e9ede7"
  sage-border: "#dce2db"
  sage-border-strong: "#c8d0c8"
  pine-ink: "#17221e"
  slate-sage-muted: "#57625c"
  oled-black: "#000000"
  oled-surface: "#0a0a0a"
  oled-subtle: "#141414"
  oled-border: "#1f1f1f"
  oled-border-strong: "#2f2f2f"
  oled-ink: "#f2f2f0"
  oled-muted: "#a1aba5"
  amber-signal: "#7c5106"
  amber-soft: "#f7edcf"
  amber-dark: "#f0be67"
  crimson-signal: "#a03e3e"
  crimson-soft: "#f7e5e2"
  crimson-dark: "#f59292"
  harbor-info: "#345e84"
  harbor-soft: "#e4edf4"
  harbor-dark: "#8ec1f0"
typography:
  display:
    fontFamily: '"Avenir Next", Avenir, "Segoe UI", Helvetica, Arial, sans-serif'
    fontSize: "44px"
    fontWeight: 720
    lineHeight: 1.08
    letterSpacing: "-0.045em"
  connect-display:
    fontFamily: '"Avenir Next", Avenir, "Segoe UI", Helvetica, Arial, sans-serif'
    fontSize: "70px"
    fontWeight: 700
    lineHeight: 1.02
    letterSpacing: "-0.055em"
  headline:
    fontFamily: '"Avenir Next", Avenir, "Segoe UI", Helvetica, Arial, sans-serif'
    fontSize: "26px"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.025em"
  title:
    fontFamily: '"Avenir Next", Avenir, "Segoe UI", Helvetica, Arial, sans-serif'
    fontSize: "20px"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.025em"
  stat:
    fontFamily: '"Avenir Next", Avenir, "Segoe UI", Helvetica, Arial, sans-serif'
    fontSize: "30px"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.04em"
    fontFeature: '"tnum"'
  body:
    fontFamily: '"Avenir Next", Avenir, "Segoe UI", Helvetica, Arial, sans-serif'
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.5
  table-cell:
    fontFamily: '"Avenir Next", Avenir, "Segoe UI", Helvetica, Arial, sans-serif'
    fontSize: "12px"
    fontWeight: 400
    lineHeight: 1.4
  label:
    fontFamily: '"Avenir Next", Avenir, "Segoe UI", Helvetica, Arial, sans-serif'
    fontSize: "11px"
    fontWeight: 750
    lineHeight: 1.2
    letterSpacing: "0.06em"
rounded:
  track: "4px"
  chip: "6px"
  control: "7px"
  button: "8px"
  mark: "9px"
  bar: "10px"
  card: "12px"
  dialog: "15px"
  pill: "999px"
spacing:
  xs: "6px"
  sm: "12px"
  md: "16px"
  lg: "20px"
  xl: "24px"
  section: "28px"
  gutter-desktop: "34px"
  gutter-mobile: "16px"
components:
  button-primary:
    backgroundColor: "{colors.forest-emerald}"
    textColor: "{colors.paper-surface}"
    typography: "{typography.body}"
    rounded: "{rounded.button}"
    padding: "0 17px"
    height: "44px"
  button-primary-hover:
    backgroundColor: "{colors.forest-emerald-deep}"
  button-primary-dark:
    backgroundColor: "{colors.oled-mint}"
    textColor: "{colors.oled-mint-deep}"
    typography: "{typography.body}"
    rounded: "{rounded.button}"
    padding: "0 17px"
    height: "44px"
  button-secondary:
    backgroundColor: "{colors.paper-surface}"
    textColor: "{colors.pine-ink}"
    typography: "{typography.body}"
    rounded: "{rounded.button}"
    padding: "0 17px"
    height: "44px"
  theme-toggle-pill:
    backgroundColor: "{colors.paper-surface}"
    textColor: "{colors.slate-sage-muted}"
    typography: "{typography.table-cell}"
    rounded: "{rounded.pill}"
    padding: "2px"
    height: "36px"
  status-pill:
    backgroundColor: "{colors.sage-subtle}"
    textColor: "{colors.slate-sage-muted}"
    typography: "{typography.label}"
    rounded: "{rounded.chip}"
    padding: "3px 9px"
    height: "26px"
  panel-card:
    backgroundColor: "{colors.paper-surface}"
    textColor: "{colors.pine-ink}"
    rounded: "{rounded.card}"
    padding: "24px"
  panel-card-dark:
    backgroundColor: "{colors.oled-surface}"
    textColor: "{colors.oled-ink}"
    rounded: "{rounded.card}"
    padding: "24px"
---

# Design System: Job Application Tracker

<!-- impeccable:design-map -->
Name: Job Application Tracker
Colors: forest-emerald #086a54, forest-emerald-deep #055240, forest-emerald-soft #e2f0e9, oled-mint #52c4a0, oled-mint-bright #6cd4b3, oled-mint-deep #031912, oled-mint-wash #0f2920, sage-canvas #f4f5f1, paper-surface #ffffff (+22 more in the frontmatter)
Fonts: Avenir Next (display, connect-display, headline, title, stat, body, table-cell, label)
Type sizes: display 44px, connect-display 70px, headline 26px, title 20px, stat 30px, body 13px, table-cell 12px, label 11px
Spacing: xs 6px, sm 12px, md 16px, lg 20px, xl 24px, section 28px, gutter-desktop 34px, gutter-mobile 16px
Radius: track 4px, chip 6px, control 7px, button 8px, mark 9px, bar 10px, card 12px, dialog 15px, pill 999px
North Star: "The Application Desk"
Rules:
- The True OLED Rule. Dark mode must use pure `#000000` for `--canvas`, `#0a0a0a` for `--surface`, and `#1f1f1f` hairlines with zero card drop shadows; never soften the canvas to mid-slate or gray.
- The Single-Accent Rule. Forest Emerald (`#086a54` / `#52c4a0`) is reserved strictly for primary actions, active selections, focus rings, and positive status—never decorative backgrounds.
- The Paired-Theme Rule. Every new surface or semantic color must be declared as a CSS custom property in both `:root` and `:root[data-theme="dark"]` with >=4.5:1 text contrast and >=3:1 focus-ring contrast.
- The Flat-Desk Rule. Cards, stats strips, panels, tables, and filter bars must declare separation once with a `1px` border—never add box-shadows to inline surfaces.
Elevation:
- Dialog Lift (Light only): 0 16px 45px rgba(23, 34, 30, .12)
- Live-Dot Halo: 0 0 0 4px var(--accent-soft)
Don't:
- Don't add card drop shadows or light-only hardcoded hex colors.
- Don't override the timezone/toggle theme with OS `prefers-color-scheme`.
- Don't use `transition: all`; honor `prefers-reduced-motion: reduce`.
- Don't widen CSP or store Google OAuth tokens in `localStorage` or service-worker caches.
- Don't drop mobile card layouts below `960px` or shrink interactive tap targets.
Do:
- Do declare every color, border, hover, and backdrop in both `:root` and `:root[data-theme="dark"]`.
- Do keep `theme-init.js` as a synchronous external classic script so CSP stays free of `script-src 'unsafe-inline'`.
- Do use solid `2px solid var(--focus-ring)` on `:focus-visible` and `tabular-nums` on counts, salaries, and fit scores.
- Do preserve `>=44px` mobile hit targets and `env(safe-area-inset-*)` spacing.
- Do sync `<meta name="theme-color">` with `--canvas` (`#f4f5f1` light / `#000000` dark).
Components (5): Buttons (`.button`), Theme Toggle (`.theme-toggle`), Status Pills (`.status-pill`), View Nav (`.view-nav`), Dialog (`.record-dialog`)
Full: .impeccable/design-full.md (read a section when you need its detail)
