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

## Overview

**Creative North Star: "The Application Desk"**

The Application Desk is a calm, crisp, flat-bordered workspace built for daily job-search scanning on desktop and mobile. In daylight (07:00–18:59 local time) it sits on warm Sage Paper (`#f4f5f1`) with crisp white surfaces (`#ffffff`) and hairline borders (`#dce2db`). After dusk (19:00–06:59 local time) it flips automatically to True OLED Black (`#000000`) with near-black panels (`#0a0a0a`) and subtle `#1f1f1f` dividers, paired with a persistent `Auto | Light | Dark` toggle (`jat-theme-mode`) and zero OS `prefers-color-scheme` override.

Visual restraint lets status signals, follow-up urgency, and tailored CV availability carry the screen without clutter. Every interactive element stays flat, predictable, and generously tappable, avoiding decorative shadows, gradients, or motion choreography.

**Key Characteristics:**
- Dual calibrated palettes: Sage Paper light and True OLED Black (`#000000`) dark, auto-switched by browser local time with manual override.
- Single sans family (`Avenir Next` system stack) with tight negative display tracking and tabular numerals (`tabular-nums`) for scores, salaries, and counts.
- Flat tonal layering and crisp `1px` hairline borders; card shadows are omitted entirely, with elevation reserved for the detail `<dialog>` in light mode only.
- Dense desktop tables seamlessly transform into scannable stacked cards at `<=960px` and single-column layouts on phones (`<=760px`), preserving `>=44px` touch targets on key controls.
- Zero-FOUC theme bootstrap via synchronous classic script (`site/theme-init.js`) respecting strict CSP without `script-src 'unsafe-inline'`.

## Colors

Restrained botanical neutrals anchored by one emerald accent and semantic status hues in `site/assets/styles.css` (`:root` light and `:root[data-theme="dark"]` OLED dark), keeping >=4.5:1 text and >=3:1 UI contrast.

### Primary
- **Forest Emerald** (`#086a54` light / `#52c4a0` dark): Primary actions, active underline, progress/fit bars, live dot, solid `2px` `:focus-visible` ring.
- **Forest Emerald Deep** (`#055240` light / `#6cd4b3` dark): Primary hover.
- **Forest Emerald Soft** (`#e2f0e9` light / `#0f2920` dark): `Interview`/`Offer`/`Accepted` pills, active nav counters, selection, live-dot halo.
- **OLED Mint Deep** (`#031912` dark): Primary button text on `#52c4a0`.

### Secondary
- **Amber Signal** (`#7c5106` on `#f7edcf` light / `#f0be67` on `#2b210c` dark): `Shortlisted` pill, `Due today` heading.
- **Crimson Signal** (`#a03e3e` on `#f7e5e2` light / `#f59292` on `#2d1515` dark): `Rejected` pill, `OVERDUE` tags, errors.
- **Harbor Info** (`#345e84` on `#e4edf4` light / `#8ec1f0` on `#132333` dark): `Applied` pill.

### Neutral
- **Sage Canvas** (`#f4f5f1` light / `#000000` OLED Black dark): Page background and `<meta name="theme-color">`.
- **Paper Surface** (`#ffffff` light / `#0a0a0a` dark): Cards, panels, stats strip, table frame, dialog, default buttons.
- **Sage Subtle** (`#eef1eb` light / `#141414` dark): Hover fill, tracks, muted pills, quick-action form.
- **Sage Filter** (`#e9ede7` light / `#0a0a0a` dark): Filter bar container.
- **Sage Border** (`#dce2db` light / `#1f1f1f` dark): Hairline card and row dividers.
- **Sage Border Strong** (`#c8d0c8` light / `#2f2f2f` dark): Controls, toggle frame, table header divider.
- **Pine Ink** (`#17221e` light / `#f2f2f0` dark): Primary text, brand mark, signed-out intro (`#17221e` / `#050505`).
- **Slate Sage Muted** (`#57625c` light / `#a1aba5` dark): Secondary labels, headers, placeholders, metadata.

### Named Rules
**The True OLED Rule.** Dark mode must use pure `#000000` for `--canvas`, `#0a0a0a` for `--surface`, and `#1f1f1f` hairlines with zero card drop shadows; never soften the canvas to mid-slate or gray.

**The Single-Accent Rule.** Forest Emerald (`#086a54` / `#52c4a0`) is reserved strictly for primary actions, active selections, focus rings, and positive status—never decorative backgrounds.

**The Paired-Theme Rule.** Every new surface or semantic color must be declared as a CSS custom property in both `:root` and `:root[data-theme="dark"]` with >=4.5:1 text contrast and >=3:1 focus-ring contrast.

## Typography

**Display / Body / Label Fonts:** `"Avenir Next", Avenir, "Segoe UI", Helvetica, Arial, sans-serif` with `font-synthesis: none`. One humanist geometric sans handles headings, labels, body copy, and dense tables for immediate product familiarity.

### Hierarchy
- **Connect Display** (`700`, `clamp(38px, 6vw, 70px)`, `1.02`, `-0.055em`): Signed-out hero heading only.
- **Display** (`720`, `clamp(30px, 4vw, 44px)`, `1.08`, `-0.045em`): Workspace desk heading (`Your application desk`).
- **Stat Numeral** (`700`, `30px` desktop / `26px` mobile, `-0.04em`, `tabular-nums`): Five-column stats strip counts.
- **Headline** (`700`, `26px` / `24px` mobile, `1.25`, `-0.025em`): View titles (`Applications`, `Follow-ups`, `Scout feed`).
- **Title** (`700`, `20px` / `18px` mobile, `1.25`, `-0.025em`): Panel section headings and modal dialog title (`24px`).
- **Body** (`400`–`700`, `13px`, `1.5`): Buttons, list items, role titles, and prose notes.
- **Table Cell** (`400`–`650`, `12px`, `1.4`): Dense application/scout rows, theme toggle labels, and feedback bars.
- **Label** (`750`, `11px`, `0.06em`–`0.14em` uppercase): Eyebrows, table column headers, status pills, filter labels, and card field labels.

## Layout

Centered container `width: min(1480px, 100%)` with safe-area-aware gutters (`34px` desktop, `24px` at `<=1050px`, `16px` at `<=760px`).

- **Topbar:** `min-height: 78px` (`68px` mobile) flex bar containing the `JT` lockup on the left and live dot, `Auto | Light | Dark` toggle, and action buttons on the right.
- **Stats Strip:** Equal 5-column grid on desktop collapsing to a 2-column grid (with the 5th tile spanning full width) at `<=760px`.
- **Overview Grid:** Asymmetric `1.05fr .95fr` split on desktop collapsing to 1 column at `<=1050px`.
- **Tables vs. Cards:** Full horizontal table (`min-width: 1140px`) above `960px`; stacked `.record-card` grid at `<=960px`.
- **Signed-out Split:** `minmax(0, 1.2fr) minmax(360px, .8fr)` grid collapsing vertically at `<=760px`.
- **Key Breakpoints:** `1050px` (tablet stack), `960px` (table-to-card switch), `760px` (phone layout), `520px` (quick-action single column), `420px` (sort field wrap), `390px` (compact nav/stats).
- **Overscroll:** `overscroll-behavior: none` applied to `html` inside `@media (pointer: fine)` only, keeping coarse-pointer pull-to-refresh intact.

## Elevation & Depth

Flat tonal layering with crisp `1px` hairline borders—no card drop shadows anywhere. Depth is communicated strictly by stepping from `--canvas` to `--surface` to `--surface-subtle` and separating boundaries with `--border` / `--border-strong`.

### Shadow Vocabulary
- **Dialog Lift (Light only):** `0 16px 45px rgba(23, 34, 30, .12)` on `.record-dialog` only; overridden to `none` in OLED dark mode, where `1px solid #1f1f1f` and the `rgba(0, 0, 0, .78)` backdrop carry separation.
- **Live-Dot Halo:** `0 0 0 4px var(--accent-soft)` around the `7px` status dot.

### Named Rules
**The Flat-Desk Rule.** Cards, stats strips, panels, tables, and filter bars must declare separation once with a `1px` border—never add box-shadows to inline surfaces.

## Shapes

Controlled, slightly architectural corners paired with pill silhouettes reserved for small segmented toggles.
- `4px`: Progress and fit-score tracks.
- `6px`: Status pills and document link chips.
- `7px`: Form inputs and selects.
- `8px`: Buttons, skip link, and dialog close button.
- `9px`: `38×38px` `JT` brand mark.
- `10px`: Filter bar container.
- `12px`: Panels, stats strip, table frame, and record cards.
- `15px`: Record detail `<dialog>`.
- `999px`: `Auto | Light | Dark` segmented theme toggle pill and buttons inside it.

## Components

- **Buttons (`.button`):** `44px` min-height, `8px` radius, `0 17px` padding, `13px/700`. Variants: primary (`--accent`/`--accent-ink`), secondary (`--surface`/`--border-strong`), quiet (transparent → `--surface-subtle`). Solid `2px` `:focus-visible` ring; disabled `opacity: .6`.
- **Theme Toggle (`.theme-toggle`):** `Auto | Light | Dark` pill (`999px`, `2px` inset, `role="group"`, `aria-pressed`). Active uses `--toggle-active-bg`/`--toggle-active-ink`; `44px` height on `pointer: coarse` and `<=760px`.
- **Status Pills (`.status-pill`):** `6px` radius, `3px 9px` padding, `26px` min-height, `11px/750` (`applied`, `shortlisted`, `interview`/`offer`/`accepted`, `rejected`).
- **Panels & Stats Strip (`.panel`, `.stats-strip`):** Flat `--surface`, `1px solid var(--border)`, `12px` radius; stats cells are interactive `<button>` elements.
- **View Nav (`.view-nav`):** `48px` underline tabs with count chips (`--count-bg` → `--accent-soft`) and `2px` active `--accent` rule.
- **Table & Cards (`.data-table`, `.record-card`):** Sortable desktop table (`>=44px` headers, `aria-sort`) switching to stacked cards at `<=960px`.
- **Dialog (`.record-dialog`):** Native `<dialog>`, `15px` radius, `overscroll-behavior: contain`, `44×44px` close button.

## Do's and Don'ts

### Do:
- **Do** declare every color, border, hover, and backdrop in both `:root` and `:root[data-theme="dark"]`.
- **Do** keep `theme-init.js` as a synchronous external classic script so CSP stays free of `script-src 'unsafe-inline'`.
- **Do** use solid `2px solid var(--focus-ring)` on `:focus-visible` and `tabular-nums` on counts, salaries, and fit scores.
- **Do** preserve `>=44px` mobile hit targets and `env(safe-area-inset-*)` spacing.
- **Do** sync `<meta name="theme-color">` with `--canvas` (`#f4f5f1` light / `#000000` dark).

### Don't:
- **Don't** add card drop shadows or light-only hardcoded hex colors.
- **Don't** override the timezone/toggle theme with OS `prefers-color-scheme`.
- **Don't** use `transition: all`; honor `prefers-reduced-motion: reduce`.
- **Don't** widen CSP or store Google OAuth tokens in `localStorage` or service-worker caches.
- **Don't** drop mobile card layouts below `960px` or shrink interactive tap targets.

## Architecture & Verification

- Static HTML/CSS/JS, no framework: `site/assets/styles.css`, `site/src/*.mjs` (`data`, `auth`, `ui`, `main`, `pwa`, `actions`, `dates`, `theme`, `verification`), `site/theme-init.js`, and `site/sw.js`.
- Service worker caches the shell only (incl. `./theme-init.js` and `./src/theme.mjs`); sheet data, API responses, and tokens are never cached.
- Tests: `node --check` on every module, `site/theme-init.js`, and `site/sw.js`, `node --test tests/*.test.mjs` (~1 s), `node tests/browser-runner.mjs` (~10 s, needs Chrome).
- GitHub Actions `pages.yml` publishes only `site/` and gates on syntax, unit tests, and headless Chrome acceptance tests.
- New behaviour needs a test in `tests/` that fails without it.
