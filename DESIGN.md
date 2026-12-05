# Design System: D’Quest

**Repository:** `Dcode9/d-quest`
**Live URL:** `https://d-quest.vercel.app`
**Part of:** D’Verse Ecosystem
**Redesign Branch:** `redesign/anti-slop-skills`

## 1. Visual Theme & Atmosphere

D’Quest is a tactile, energetic, zero-slop interactive quiz and live multiplayer platform. Its visual atmosphere blends warm editorial paper craft with physical arcade keycaps: crisp off-black ink rules, sunlit alabaster paper grounds, high-contrast citrus-lime primary energy, and cobalt-slate secondary accents.

The interface avoids every generic AI-generated template cliché: no purple-to-blue gradients, no violet or lavender tints, no neon outer glows, no pure `#000000` or `#FFFFFF`, no `Inter` font defaults, no emoji UI icons, and no invented statistics. Every screen has one clear focal job, generous breathing room on a strict 4px spacing grid, and physical press-and-release feedback driven exclusively by hardware-accelerated `transform` and `opacity` transitions.

- **Density:** Daily App Balanced (5/10) — spacious library browsing, focused single-column solo and live player stages, and projector-scale host screens.
- **Variance:** Tactile Asymmetric (6/10) — clean left-aligned content hierarchy with high-impact hero search and distinct surface elevation.
- **Motion:** Purposeful Tactile CSS (5/10) — brief keycap press feedback, crisp entrance transitions, and full `prefers-reduced-motion: reduce` support.

## 2. Color Palette & Roles

Every color lives in `:root` inside `css/tokens.css`. Components reference semantic tokens only; no raw hex or `rgba()` literals appear past the token block.

### Neutrals & Surfaces
- **Warm Alabaster Paper (`#F6F3EC`)** — `--paper`: Primary page canvas across home, solo player, and live room.
- **Sunlit Parchment (`#EDE8DC`)** — `--paper-2`: Secondary recessed surfaces, hover fills, skeleton tracks, and option badges.
- **Cream Card Surface (`#FCFBF7`)** — `--surface`: Elevated card, modal, search bar, and interactive control fill (warm-tinted, never sterile `#FFFFFF`).
- **Deep Forest Charcoal (`#1D221C`)** — `--ink`: Primary display/body text, structural 2px borders, and solid keycap drop shadows (never pure `#000000`).
- **Slate Olive Ink (`#363D34`)** — `--ink-soft`: Secondary body copy, sublabels, and active chip ink.
- **Muted Moss (`#596154`)** — `--muted`: Metadata, placeholders, and helper copy (verified ≥ 4.5:1 AA contrast on `#F6F3EC` and `#FCFBF7`).
- **Warm Stone Rule (`#DDD7C8`)** — `--line`: Hairline dividers and sticky header borders.
- **Strong Ink Hairline (`rgba(29, 34, 28, 0.24)`)** — `--line-strong`: Dashed empty states, secondary borders, and chip outlines.
- **Ink Scrim (`rgba(29, 34, 28, 0.48)`)** — `--scrim`: Modal and live confirmation dialog backdrop.

### Brand & Semantic Accents
- **Signal Citrus (`#B8EC57`)** — `--accent`: Primary CTA fill, active filter state, host room PIN, and progress fill.
- **Signal Citrus Hover (`#A6DF3E`)** — `--accent-hover`: Pointer hover state for primary buttons (gated behind `@media (hover: hover)`).
- **Deep Leaf Ink (`#285912`)** — `--accent-ink`: High-contrast success text, rank-rise indicators, and verified icons on light surfaces.
- **Citrus Mist (`rgba(184, 236, 87, 0.30)`)** — `--accent-soft`: Subtle tinted highlights, current-player leaderboard row, and focus halo.
- **Cobalt Slate (`#2557A7`)** — `--secondary`: Focus rings (`:focus-visible`), live-session markers, and AI helper accents (replaces all purple/violet).
- **Cobalt Paper (`#DCE8FA`)** — `--secondary-soft`: Soft cobalt fill for secondary interactive buttons, live host badges, and AI helper panel.
- **Cobalt Paper Hover (`#C9DDF8`)** — `--secondary-hover`: Pointer hover fill for cobalt secondary controls.
- **Tactile Vermilion (`#9B2617`)** — `--danger`: Error messages, wrong-answer ink, and low-timer alert accent.
- **Vermilion Wash (`#F9D5CE`)** — `--danger-soft`: Wrong-answer option fill, low-timer badge fill, and destructive button fill.
- **Vermilion Wash Hover (`#F4BFB5`)** — `--danger-hover`: Pointer hover fill for destructive buttons.
- **Marigold Amber (`#F7D469`)** — `--warn`: Locked/selected answer fill, timer background, and local-device quiz badge.
- **Marigold Wash (`#FDF1C8`)** — `--warn-soft`: Medium-difficulty chip tint and subtle warm highlights.
- **Disabled Paper (`#E6E1D5`)** — `--disabled-bg` & **Disabled Moss (`#565C51`)** — `--disabled-ink`: Three-channel disabled control treatment (fill, ink, cursor).

### Non-Color Meaning Rule (WCAG 1.4.1)
Color is never the sole carrier of meaning:
- **Answer states** pair color fills with explicit inline badges and Lucide icons: `Locked` (lock icon), `Correct` (check icon), and `Wrong` (x icon).
- **Timer urgency** pairs vermilion color with an alert icon and explicit `"Hurry"` / low-time indicator.
- **Difficulty tags** pair subtle tints with explicit text (`Easy`, `Medium`, `Hard`) and signal-level icons.
- **Leaderboard states** pair highlight rows with explicit `#rank` badges, a `You` tag for the current player, and upward arrows + delta numbers for rank rises.

## 3. Typography Rules

Loaded via Google Fonts with zero `Inter`, `Arial`, or generic system defaults:
- **Display & Headings:** `Bricolage Grotesque` (weights 700, 800) — tight tracking (`-0.025em` to `-0.03em`), `text-wrap: balance`, `overflow-wrap: break-word`, `min-width: 0`.
- **Body & UI Controls:** `Plus Jakarta Sans` (weights 500, 600, 700, 800) — base `16px` (`1rem`), unitless `1.5` line-height, `text-wrap: pretty`, sentence-case untracked labels (no uppercase tracked eyebrows).
- **Numeric & Technical Figures:** `IBM Plex Mono` (weights 600, 700) — reserved strictly for 6-digit live PINs, countdown timers, question counters (`Q1`), and scores, always paired with `font-variant-numeric: tabular-nums` so ticking numbers never jitter.
- **Mobile Input Floor:** All `<input>`, `<select>`, and `<textarea>` controls stay at `≥ 16px` (`1rem`) on mobile viewports to prevent iOS Safari auto-zoom.

## 4. Component Stylings

- **Tactile Keycap Buttons (`.btn`):** Solid `2px solid var(--ink)` border, hard offset drop shadow (`0 4px 0 var(--ink)`), `min-height: 44px` touch target, `12px` radius. Exactly one filled primary action (`btn-lime`) per view; secondary actions use clean outlined cream surfaces (`--surface`) or soft cobalt (`btn-secondary`). Pressing translates down (`translateY(3px)`) with a flattened shadow. Disabled controls change fill, ink, and cursor (`not-allowed`).
- **Quiz Cards (`.quiz-card`):** Cream card surface (`--surface`), `2px solid var(--ink)` border, `16px` radius, `16px` internal padding, crisp Lucide topic icon tile (never emoji), two-line title clamp, difficulty/question-count chips, and a 44px-tall action bar (`Play`, `Host live`, `Preview`, `AI edit`).
- **Search Console (`.search`):** High-contrast pill-rounded bar (`20px` radius) with `2px solid var(--ink)` border, `0 6px 0 var(--ink)` base lift, `48px` input height, and single primary `Go` submit button.
- **Inputs & Forms (`.input`, `.select`):** Visible sentence-case labels above every field, `44px` minimum height, `2px solid var(--ink)` border, and instant `:focus-visible` ring.
- **Modals & Overlays (`.modal-panel`, `.lv`):** `overscroll-behavior: contain` on scrollable bodies, Escape-key and backdrop dismissal, and sticky bottom action bars in live rooms.
- **AI Generation State (`.quiz-build`):** Dotted architectural blueprint outline that traces around a skeletal card preview with real status updates — no fake percentage bars.

## 5. Layout Principles

- **Container Cap:** Centered `.page` container capped at `1120px`; at `1920px` outer gutters expand while content measure and card grids stay disciplined.
- **Overflow Safety:** `overflow-x: clip` on both `html` and `body` (never `overflow-x: hidden` or `100vw`).
- **Grid Resilience:** Every responsive grid uses `minmax(0, 1fr)` (or `minmax(min(100%, 300px), 1fr)`) so long titles or URLs never blow out tracks from `320px` to `1920px`.
- **4px Spacing Scale:** All margins, paddings, and gaps adhere strictly to multiples of `4px` (`4`, `8`, `12`, `16`, `20`, `24`, `28`, `32`, `40`, `48`).
- **Sticky Header Clearance:** Single sticky header per page (`topbar` on home, `hud` on player) with `scroll-padding-block-start: 76px` so focused or anchored elements are never obscured.
- **Safe Areas:** `viewport-fit=cover` with `env(safe-area-inset-*)` tokens for notched phones and landscape viewports.

## 6. Motion & Interaction

- **Hardware-Accelerated Only:** Only `transform` and `opacity` animate (plus fast `background-color` / `border-color` state shifts). Progress bars (`.hud-fill`) and live countdown bars (`.lv-timer-fill`) animate via `transform: scaleX(...)` with `transform-origin: left center` — never `width` or `height`. Never `transition: all`.
- **Hover Gating:** All `:hover` shifts live inside `@media (hover: hover)` so touch screens never exhibit sticky hover states.
- **Reduced Motion:** `@media (prefers-reduced-motion: reduce)` disables keyframe motion, pulses, and movement transitions across the entire app while keeping every state legible and visible.

## 7. Anti-Patterns (Banned)

- No `Inter`, `Roboto`, `Arial`, or generic serif fonts.
- No purple, violet, lavender, or purple-to-blue gradients.
- No pure `#000000` or pure `#FFFFFF` outside token-calibrated warm neutrals.
- No neon outer glows or blurred rainbow drop shadows.
- No emojis as UI icons (all UI icons use Lucide SVGs with `currentColor` and `aria-hidden="true"`).
- No `transition: all` and no animating `width`, `height`, `top`, or `left`.
- No `overflow-x: hidden` or `100vw`.
- No uppercase tracked mono eyebrows or middle-dot-joined metadata strings.
- No invented metrics, fake user counts, or placeholder testimonials.
