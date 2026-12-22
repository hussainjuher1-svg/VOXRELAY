# VoxRelay Public Experience — Reverse-Engineered Design System & Specification (Deliverables 1–15)

> Scope: **Public pages only** (`/`, `/how-it-works`, `/interpreters`, `/organizations`, `/privacy`, `/faq`, `/status`, `/contact`, header, footer, floating assistant). Signed-in workspaces are strictly untouched.
> Source references inspected: **`mymind.com`**, **`heidihealth.com/en-us`**, **`craft.do`**, user-supplied **`VoxRelay opening` HTML prototype**, live **VoxRelay source & CSS** (`src/index.css`, `src/pages/Public.tsx`, `src/pages/landing-redesign-body.html`, `src/components/public-mymind.css`, `src/components/public-editorial.css`, `src/components/editorial-stories.css`, `src/components/PublicFooter.module.css`, `src/components/floating-assistant.css`), and 20+ reference captures in `/tmp/arena-coding-uploads/`.
> Note on `https://github.com/morluto/rea`: Confirmed via GitHub API metadata as an MIT-licensed TypeScript reverse-engineering toolkit (`rea-agents`, `rea.tools/get-started/`), not a visual reference site.

---

## 1. Complete Screenshot Library & Capture Limitations

| Source | Files Reviewed | Key Visual Evidence |
|---|---|---|
| **mymind** | `Screenshot 2026-12-22 022543.png`, `022557.png`, `022612.png`, `022619.png`, `022629.png`, `022644.png`, `022649.png` | Frosted glass pill navbar with 4 micro colored dots (`#ff5a26`, `#e8c530`, `#e28eb1`, `#4cb963`); blush-alabaster air gradient (`#fdeae7 → #fcf7f4`); floating thought-bubble testimonials with avatars; vermilion active-tab dot under plain text tabs; dark slate-navy showcase (`#1b222c`) |
| **Heidi Health** | `Screenshot 2026-12-22 022550.png`, `022807.png`, `022814.png`, `022831.png`, `022853.png`, `022858.png`, `022902.png` | Cream editorial canvas; high-contrast serif hero (*Relief* italic); plum + butter-yellow CTA pair; rounded `28px` sunlit bokeh photo stage holding crisp white interactive prompt pill + action pills + floating dark switcher; split cards (soft blush left + atmospheric blurred photo right with floating `Tasks` pill & pause button); dusk sky → misty ridge → golden rolling hills footer |
| **Craft** | `Screenshot 2026-12-22 022730.png`, `022745.png`, `022824.png` | Atmospheric sky hero framing pill navbar; beveled stationery cards (`inset 0 1px 0 rgba(255,255,255,.94)`); peach/cream cards wrapping crisp white docs; hairline iridescent border accent on `TLDR` summary box & hovered backlink pill (`modernism`); subtle bottom text fade |
| **VoxRelay Defects / Directives** | `image-6.png`, `image-7.png`, `image-13.png`, `image-14.png`, `image-15.png` | `image-13.png` rejected coarse `#showcase::before` noise; `image-14.png` established serene dusk hills panorama without `↓` button or `image-6.png` yellow fog; `image-15.png` caught `.paperx` overriding `footer.paperx` (resolved) |
| **VoxRelay Existing Assets** | `public/images/interpreter-notetaking-photo.png`, `public/images/editorial-pages/interpreter-desk.webp`, `public/images/horizon-hills.jpg`, `public/images/opening-prep-room.jpg` | `interpreter-notetaking-photo.png` is cohesive natural-light photography; `interpreter-desk.webp` shows garbled handwritten-style illustration text (avoid for hero photo slots); `horizon-hills.jpg` powers dusk panorama; `opening-prep-room.jpg` (newly generated 16:9 studio photo) powers the interactive opening stage |

**Environment limitation (honest disclosure):** This sandbox does **not** include Playwright/Chromium or PIL, so automated full-page reference capture and pixel-overlay diff PNG generation cannot be executed locally. Verification relies on static bundle inspection, DOM/unit tests (Vitest + jsdom), HTTP smoke checks, visual asset inspection, and live browser preview review by the user.

---

## 2. Font & Typography Specification

| Role | Target Family | Availability & CSP Status | Fallback Stack | Size / Weight / Line-Height / Tracking |
|---|---|---|---|---|
| **Display Serif** | `Instrument Serif` (regular & italic) | **Self-hosted** via `@fontsource/instrument-serif` (`src/index.css`) + `public/fonts/organization-workspace/serif-*.woff2` | `'Amiri', Georgia, serif` | Hero H1: `clamp(44px, 8vw, 88px)` / `400` / `0.98–1.02` / `-0.025em`; Section H2: `clamp(34px, 5.2vw, 60px)` / `400` / `1.04` / `-0.02em`; Opening Stage H2: `clamp(36px, 5.4vw, 68px)` / `400` / `1.0` / `-0.025em` |
| **Secondary Serif** | `Newsreader` / `Fraunces` | **Self-hosted** (`@fontsource/newsreader`, `@fontsource-variable/fraunces`) | `Georgia, serif` | Optional editorial subpages |
| **UI / Body Sans** | `Instrument Sans` (400, 500, 600, 700) | **Self-hosted** via `@fontsource/instrument-sans` (note: prototype used `Plus Jakarta Sans` via Google Fonts, blocked by CSP `style-src 'self'`) | `'Inter Tight', 'IBM Plex Sans Arabic', system-ui, sans-serif` | Body: `16px–19px` / `400` / `1.55–1.62`; Nav: `14–15px` / `500`; Buttons: `14–16px` / `500–600`; Card titles: `15–16px` / `600` |
| **Mono / Eyebrow** | `IBM Plex Mono` / `DM Mono` | **Self-hosted** (`@fontsource/ibm-plex-mono`, `@fontsource/dm-mono`) | `ui-monospace, monospace` | `11–13px` / `400–500` / `1.2` / `0.06–0.12em` uppercase; `font-variant-numeric: tabular-nums` for timers (`5:00`) |
| **Bengali Script** | `Noto Serif Bengali` (requested in prototype) | **NOT installed** in `package.json` or `public/fonts/`; Google Fonts CDN blocked by CSP (`style-src 'self'`) | `'Noto Serif Bengali', 'Kohinoor Bangla', 'Nirmala UI', 'Vrinda', Georgia, serif` | Used on Bengali floating term cards (`অবহিত সম্মতি`, `রক্তচাপ`); add `@fontsource/noto-serif-bengali` in a follow-up PR for guaranteed cross-OS glyph rendering |
| **RTL / Multilingual** | `Amiri`, `IBM Plex Sans Arabic`, `Noto Sans Hebrew`, `Noto Sans Devanagari` | **Self-hosted** (`src/index.css`) | System script fallback | RTL line-height `1.72`, `letter-spacing: 0` |

*Constraint:* Never inject `<link href="https://fonts.googleapis.com/...">` — CSP enforces `style-src 'self'`.

---

## 3. Color Palette

### Core Unified Public Palette (`src/components/public-mymind.css` + `src/components/voxrelay-opening.css`)

| Token | Hex / Value | Role | Source Inspiration |
|---|---|---|---|
| `--mm-canvas` | `#fcf7f4` | Primary blush-alabaster page ground | mymind |
| `--mm-blush` | `#f7ece6` | Secondary section wash & inner route bands | mymind / Craft |
| `--mm-mist` | `#eaf1f6` | Soft periwinkle-mist atmospheric containers | Heidi / mymind |
| `--mm-mist-deep` | `#dde7f0` | Recessed slate-mist chrome | Heidi |
| `--mm-white` | `#ffffff` | Crisp stationery cards & floating UI sheets | Craft / Heidi |
| `--mm-ink` | `#16191c` | Primary obsidian ink | mymind |
| `--mm-ink-2` | `#484f57` | Body prose & secondary labels | mymind / Craft |
| `--mm-muted` | `#6c727a` | Eyebrows, captions, meta text | mymind |
| `--mm-navy` | `#1a222c` | Dark showcase surface (`#showcase`) | mymind |
| `--mm-navy-deep` | `#151b23` | Marquee `.strip` backdrop framing `#showcase` | mymind |
| `--mm-navy-card` | `#222c38` | Elevated dark tile inside `#showcase` | mymind |
| `--mm-dot` | `#e0522b` | Vermilion indicator dots & primary CTA accent | mymind / VoxRelay |
| `--mm-dot-hover` | `#c6411d` | Hover vermilion | mymind |
| `--mm-green-dot` | `#3fae66` | Live / calm / Sign-in indicator dot | mymind |
| `--mm-butter` | `#fff29a` | Canary highlighter swipe & dark-footer link hover (`--red: var(--mm-butter)`) | Heidi / mymind |
| `--mm-butter-soft` | `#fdf4bf` | Soft highlight wash | Heidi |
| `--mm-sage` | `#2d6d50` | Calm confirmation accents | VoxRelay |

### Opening Stage Atmospheric Tokens (`VoxRelayOpening` prototype blend)

| Token | Hex | Role |
|---|---|---|
| `--vro-paper` | `#f4f1e9` | Warm tactile paper surround |
| `--vro-forest` | `#13261f` | Pre-session tense forest veil (`--p: 0`) |
| `--vro-vermilion` | `#9b2d24` | Alert / pre-session dot & status accent |
| `--vro-ochre` | `#f2d27a` | Subtle sunlit warm glow highlight |
| `--vro-blush` | `#f3ddd6` | Card tint 1 |
| `--vro-mist` | `#d3e2e8` | Card tint 2 |
| `--vro-card` | `#fffdfb` | Pure warm white floating bilingual cards |
| `--vro-footer-navy` | `#203144` | Twilight base color beneath `/images/horizon-hills.jpg` |

---

## 4. Spacing & Sizing System

- **Base grid:** `4px` micro / `8px` layout rhythm.
- **Content max widths:**
  - Floating glass navbar pill: `1040px`
  - Primary landing editorial container (`.in`): `1120px` (`24px` inline padding)
  - Opening interactive stage: `1120px`, `min-height: clamp(460px, 60vw, 600px)`, `border-radius: 28px`
  - FAQ column: `920px`; prose measure: `44ch–68ch`
  - Inner public container (`.pub-container`): `min(1220px, calc(100% - 48px))`
- **Vertical section rhythm:** Hero `140–150px top / 64–90px bottom`; Opening stage band `24px top / 56px bottom`; Standard paper sections `72–96px`; Dark showcase `96–110px`; Closing twilight `.final` `120px top / 40px bottom`.
- **Border radii:** Micro tags `6–10px`; Buttons `14px` or `999px` pill; Inner cards `18–24px`; Outer atmospheric frames & stage `28–32px`; Floating pills `999px`.
- **Elevation & bevels:**
  - Bevel top edge: `inset 0 1px 0 rgba(255, 255, 255, 0.94)`
  - Card shadow (`--mm-shadow`): `0 1px 2px rgba(22,25,28,.035), 0 18px 42px -24px rgba(22,25,28,.14)`
  - Floating window (`--mm-shadow-lg`): `0 2px 6px rgba(22,25,28,.04), 0 28px 68px -28px rgba(22,25,28,.22)`
  - Hairline rules: `1px solid rgba(22, 25, 28, 0.085)` (`--mm-line`)

---

## 5. Layout Specification

1. **Global Sticky Navbar (`.pill`)**: Centered floating frosted glass pill (`top: 14px`, `max-width: 1040px`) with brand mark (`“ VoxRelay`), 3 expandable mega-menus (`How it works`, `For interpreters`, `For organizations`), `Sign in`, and primary pill CTA.
2. **Hero (`#top`)**: Centered high-contrast display serif headline (`<h1>`) with rotating language word (`#w`), canary swipe on *humans*, dual CTAs, micro metadata line, and 3D-framed app preview window (`.stage > .win`) with 4 interactive cards linking into `#showcase`.
3. **Interactive Opening Stage (`<VoxRelayOpening />`, NEW — portaled right after `#top`)**: Mirrors Heidi's rounded sunlit bokeh stage (`022814.png`) combined with the user's attached `VoxRelay opening` HTML prototype. Full-bleed rounded photo stage (`28px`) where drag slider / auto-loop smoothly dissolves tense forest `#13261f` chaos into crisp morning daylight (`public/images/opening-prep-room.jpg`).
4. **Purpose & Workflow (`#purpose`)**: Asymmetric editorial header + interactive 4-step radio workflow (`01 Prepare` → `04 Debrief`) paired with animated SVG artwork synced to hover, pointer, scroll reading line, or keyboard arrow keys.
5. **Session Preparation Showcase (`#interpreters`)**: Soft periwinkle-mist rounded container holding stacked desktop windows (`.prep-win--back` checklist + front live briefing card).
6. **Language Marquee (`.strip`)**: Deep slate `#151b23` full-bleed ribbon scrolling multilingual labels in serif (`38s linear infinite`).
7. **Dark Interactive Showcase (`#showcase`)**: `#1a222c` surface with centered pill switcher (`#tabs2`: Terminology, Device check, Assignments, Availability) controlling radio-driven live workspace mockups.
8. **Clarity / Boundaries (`#clear`)**: Soft mist rounded card presenting human-led guardrails.
9. **FAQ (`#faq`)**: `920px` single-column ruled accordion (`01–04`).
10. **Closing Panorama (`.final`) & Dark Footer (`footer.paperx`)**: Seamless twilight blue sky → misty ridges → golden rolling hills (`/images/horizon-hills.jpg`, `center 16%` on `.final`, `center 78%` on `footer.paperx`, `#203144` base, `--red: var(--mm-butter)` hover contrast).

---

## 6. Component Inventory

| Component | Path | Responsibility |
|---|---|---|
| `LandingRedesign` | `src/pages/Public.tsx` | Mounts raw `landing-redesign-body.html` verbatim, runs nav hover/dismiss, rotating `#w`, workflow hover/scroll sync, FAQ accordion, reveal observer, and portals `<VoxRelayOpening />` immediately after `header#top` |
| `VoxRelayOpening` | `src/components/VoxRelayOpening.tsx` | Interactive `5:00 → You’re on.` preparation settling stage: rAF smoothstep loop (10s cycle, 4s pause on user scrub), range slider `#r`, Play/Pause toggle, `#mo` reduced-motion toggle, 4 floating bilingual cards, word-rise headline crossfade, audio equalizer bars |
| `PublicHeader` / `PublicFooter` | `src/components/PublicShell.tsx`, `src/components/PublicFooter.module.css` | Shared inner-route glass pill navbar & twilight hills panorama footer |
| `EditorialHero` / `EditorialChapter` | `src/components/EditorialDesk.*` | Inner page mastheads & alternating editorial chapters |
| `EditorialMotionArtwork` | `src/components/EditorialMotion.*` | Motion artwork wrappers for inner pages |
| `ContactRoleSelect` | `src/components/ContactRoleSelect.tsx` | Accessible Radix non-modal role selector on `/contact` |
| `FloatingAssistant` | `src/components/floating-assistant.*` | Floating assistant trigger (`52×66px`) & drawer |
| `useEditorialReveals` | `src/components/useEditorialReveals.ts` | Progressive offscreen reveal observer respecting `prefers-reduced-motion` |

---

## 7. Interaction-State Documentation

| Element | Default | Hover / Focus | Active / Pressed / Selected | Disabled / Reduced Motion |
|---|---|---|---|---|
| Navbar `.l` links | `--mm-ink-2` | `--mm-ink` + `rgba(22,25,28,.05)` pill | `[aria-expanded="true"]` opens `.mega` (220ms leave delay, Esc closes & restores focus) | Native `<details>` tap fallback on touch |
| Opening Stage `#r` slider | Auto-oscillating `p` `0 → 1` | Subtle thumb scale `1.12` + halo ring | Pauses rAF auto-cycle for `4000ms` after manual drag; live readout interpolates `5:00 → 0:00 → You’re on.` | Auto-loop disabled; defaults cleanly to serene settled `p = 1` |
| Opening `#mo` toggle | `"Motion on"` | Crisp border darken | `"Motion paused"` — adds `.vro-still`, halts `bob`, `eq`, and rAF loop | Syncs with OS `prefers-reduced-motion: reduce` |
| Hero cards (`.k1–.k4`) | Gentle staggered float | Lift `-4px`, shadow bloom, border tint | Navigates smoothly to `#showcase` & checks matching radio input | Static resting transform |
| Workflow steps (`01–04`) | Quiet list row | Pointer selects preview artwork | Scroll reading line tracks active row; keyboard locks against scroll hijack | No transition flicker |
| Showcase tabs (`#tabs2`) | Neutral dark pill | Light ink shift | Active white/accent indicator pill switches CSS `:checked` panel | Instant swap |
| FAQ rows (`.q button`) | Closed `+` | Subtle text darkening | `.open` rotates icon, expands panel, updates `aria-expanded` | Instant open/close |

---

## 8. Animation Specification

| Motion | Curve / Timing | Layer / Property | Purpose |
|---|---|---|---|
| **Opening photo veil (`--p` 0→1)** | 10s smoothstep cycle (`4s` settle, `3.5s` hold, `1.5s` unwind, `1s` rest) | `opacity: p`, `filter: blur((1-p)*24px)`, `transform: scale(1.06 - 0.06*p)` | Tactile shift from pre-session noise to serene clarity |
| **Opening bilingual cards** | Driven by `--p` + `5s ease-in-out infinite alternate` `bob` | `transform: translate3d(x*(1-p), y*(1-p), 0) rotate(r*(1-p))`, `filter: blur(2.2*(1-p)px)` | Scattered vocabulary glides cleanly into an aligned dock |
| **Word-rise blurred reveal** | `0.85s–1s cubic-bezier(0.2, 0.8, 0.1, 1)`, `75–90ms` stagger | `opacity`, `translateY(0.45em → 0)`, `filter: blur(10px → 0)` | Signature mymind/Heidi soft optical arrival |
| **Hero card ambient float** | `5.5s–7.2s ease-in-out infinite` (staggered delays) | `transform: translateY(-4px)` | Subtle living depth without distraction |
| **Hero `#w` word rotation** | `2600ms` dwell, `380ms` blur-crossfade | `opacity`, `translateY(6px)`, `filter: blur(5px)` | Graceful multilingual cycling |
| **Scroll reveal (`.rv`)** | `0.78s cubic-bezier(0.22, 1, 0.36, 1)` | `opacity`, `translateY(20px → 0)`, `filter: blur(6px → 0)` | Smooth section cadence (fallback `visible` without JS/IO) |
| **Micro equalizer (`.vro-eq`)** | `1.1s–1.45s ease-in-out infinite alternate` | `transform: scaleY(0.28 → 1)` | Signals live audio readiness inside opening calm dock |
| **Marquee (`.tr`)** | `38s linear infinite` | `translateX(-50%)` | Continuous calm multilingual ribbon |
| **Fine photographic grain** | Static SVG `feTurbulence` `baseFrequency=".85"`, `opacity: 0.06`, `mix-blend-mode: multiply` | Scoped strictly to `.vro-stage::after` | Tactile paper/film warmth **without** ugly carpet static |

---

## 9. Responsive Behavior Documentation

| Breakpoint | Key Adaptations |
|---|---|
| `> 1040px` (Desktop) | Centered floating glass pill navbar; full `1120px` opening stage with 4 corner-scattered drifting cards converging to a 4-column bottom dock; 2-column `.prep-grid`, `.feat`, `.two` |
| `721px – 1040px` (Tablet) | Navbar scales cleanly with `padding: 0 16px`; opening stage tightens card offsets (`clamp`) to avoid horizontal clipping |
| `<= 720px` (Mobile) | `#tabs2` wraps into rounded multi-row pill group; opening stage uses 2×2 card grid in calm dock and shorter `min-height: 520px`; `.nav-mobile` replaces desktop mega-menus; `/privacy .essay-toc` becomes static above article body |
| `<= 640px` | Inner containers tighten to `calc(100% - 32px)`; hero & FAQ collapse single-column; range scrubber and `#mo` toggle stack cleanly |

---

## 10. Asset & Icon Inventory

- **New atmospheric hero photo:** `public/images/opening-prep-room.jpg` — wide 16:9 sunlit oak interpreter desk, closed linen notebook, brass pen, matte beige headphones, stoneware teacup, olive leaf shadows on `#e9e4d8` plaster wall, zero text/UI/watermarks.
- **Footer / closing panorama:** `public/images/horizon-hills.jpg` (`104 KB`, `image/jpeg`) — twilight blue sky → misty ridges → sunlit golden rolling hills.
- **Existing photography / art:** `public/images/interpreter-notetaking-photo.png`, `public/images/editorial-hero/*.webp` (3), `public/images/editorial-pages/*.webp` (6), `public/images/session-preparation/*.{webp,svg}` (11). Note: `interpreter-desk.webp` contains garbled illustrated text and should be replaced or kept off hero spotlights.
- **Fonts:** `179` self-hosted `.woff*` files bundled into `dist/assets/` + `public/fonts/{interpreter-workspace,sign-in,organization-workspace}/`.
- **Icons:** Inline crisp geometric SVGs (`1.9–2.4px` stroke) + `lucide-react` on React routes + zero external icon CDNs.

---

## 11. Design Tokens

Defined canonically across:
- `src/components/public-mymind.css` (`--mm-canvas`, `--mm-blush`, `--mm-mist`, `--mm-white`, `--mm-ink`, `--mm-ink-2`, `--mm-muted`, `--mm-navy`, `--mm-navy-deep`, `--mm-navy-card`, `--mm-dot`, `--mm-butter`, `--mm-sage`, `--mm-bevel`, `--mm-shadow`, `--mm-shadow-lg`, `--mm-ease`, `--mm-spring`)
- `src/components/voxrelay-opening.css` (`--vro-paper`, `--vro-forest`, `--vro-vermilion`, `--vro-ochre`, `--vro-blush`, `--vro-mist`, `--vro-card`, `--vro-ease`, `--p` continuous progress `0..1`)

---

## 12. Component Relationship Map

```text
AppRoutes
 ├── "/" → HomePage → LandingRedesign (src/pages/Public.tsx)
 │     ├── raw HTML shell: landing-redesign-body.html (untouched verbatim)
 │     │     ├── <nav> floating glass pill + mega menus
 │     │     ├── <header id="top"> hero + rotating #w + .stage app window
 │     │     ├── [PORTAL SLOT] ──▶ VoxRelayOpening (React)
 │     │     │                       ├── /images/opening-prep-room.jpg (blur→clear)
 │     │     │                       ├── Word-rise dual headline
 │     │     │                       ├── 4 floating bilingual term cards
 │     │     │                       ├── Interactive #r slider + rAF smoothstep loop
 │     │     │                       └── Play/Pause + Equalizer + #mo motion toggle
 │     │     ├── #purpose (interactive 01–04 workflow + SVG art)
 │     │     ├── #interpreters (.prep-panel stacked windows)
 │     │     ├── .strip (language marquee on #151b23)
 │     │     ├── #showcase (#1a222c + #tabs2 + radio panels)
 │     │     ├── #clear (.bounds guardrails)
 │     │     ├── #faq (accordion)
 │     │     ├── .final (/images/horizon-hills.jpg center 16%)
 │     │     └── footer.paperx (/images/horizon-hills.jpg center 78%, --red: var(--mm-butter))
 │     └── FloatingAssistant (trigger + drawer)
 └── Inner routes (/how-it-works, /interpreters, /organizations, /privacy, /faq, /status, /contact)
       └── PublicShell (PublicHeader + main + .editorial-footer twilight panorama)
```

---

## 13. Page-by-Page Implementation Specification

- **`/` (Landing):** Preserves all tested headings/links (`landing-a11y.test.tsx`, `landing-hero.test.tsx`, `landing-showcase-texture.test.ts`). Adds `<VoxRelayOpening />` portal right beneath `#top`, blurred word-rise reveals, gentle ambient hero card float, tactile film grain strictly inside the opening frame, iridescent whisper-edge highlights, and smooth `#w` blur-crossfade.
- **`/how-it-works`, `/interpreters`, `/organizations`:** Inherit `--mm-canvas` / `--mm-blush`, tactile white bevel cards, canary highlight `<em>`, twilight `.editorial-footer`.
- **`/privacy`:** Sticky `.essay-toc` card on desktop, collapses cleanly static `<= 900px` without overlapping text.
- **`/faq`:** Sticky left intro + elevated white accordion card with vermilion indices.
- **`/status`:** Blush masthead + crisp elevated snapshot & results cards + generous bottom padding above twilight footer.
- **`/contact`:** Accessible Radix `ContactRoleSelect` + warm canvas inputs on crisp white elevated card.

---

## 14. Visual Comparison Report (Matrix vs. References)

| Dimension | Reference Target (`mymind` + `Heidi` + `Craft` + Opening Prototype) | Previous State | Post-Integration State |
|---|---|---|---|
| **Living atmospheric stage** | Heidi sunlit bokeh stage + user's `5:00 → You’re on.` photo-veil unblur | Absent — static flat cards only | **Matched**: `<VoxRelayOpening />` with real 16:9 photo, smoothstep rAF, drag scrub, Play/Pause, `#mo` toggle |
| **Animation richness** | Soft optical blur-rise, bobbing cards, equalizer, crossfades | Minimal fade (`opacity` only); user felt "no animation is working" | **Upgraded**: blur-rise `.rv`, hero card float, `#w` blur crossfade, spring hover lift, equalizer bars, fine optical grain inside frame |
| **Noise / texture discipline** | Fine tactile film/paper feel in photo frames only | Previously coarse carpet (`image-13.png`) then completely stripped | **Balanced**: zero coarse carpets anywhere; subtle `opacity:.06` `baseFrequency='.85'` film grain scoped solely to `.vro-stage::after` |
| **Navbar & cards** | Glass pill w/ micro dots + beveled white stationery cards | Implemented in `public-mymind.css` | Preserved + subtle Craft whisper-edge sheen on active controls |
| **Footer & horizon panorama** | Dusk blue sky → misty ridges → sunlit golden hills (`image-14.png`) | Fixed for `image-15.png` (`--red: var(--mm-butter)`) | **Preserved verbatim** |
| **Automated pixel overlay diff** | Playwright reference-vs-build overlay | Not available in sandbox | Not available in sandbox (honest limitation; manual preview review required) |

---

## 15. Prioritized Implementation Tasks

### P0 — Implemented in this turn
1. Generate clean 16:9 studio photograph `public/images/opening-prep-room.jpg` matching the `VoxRelay opening` mood (zero text/UI/logos).
2. Build `src/components/VoxRelayOpening.tsx` & `src/components/voxrelay-opening.css` (CSP-safe, accessible, smoothstep rAF + slider scrub + Play/Pause + `#mo` motion toggle + 4 floating bilingual cards + micro equalizer + film grain inside frame).
3. Upgrade landing motion choreography (`voxrelay-opening.css`): blur-rise `.rv`, hero card float, `#w` blur crossfade, hover lift springs, whisper hairline sheen on active pills/buttons.
4. Mount `<VoxRelayOpening />` cleanly via `createPortal` right after `<header id="top">` inside `src/pages/Public.tsx` (zero edits to `landing-redesign-body.html`).
5. Verify `lint`, `tsc -b --noEmit`, `build`, full Vitest suite (`59/59` files), and HTTP smoke checks.

### P1 — Recommended follow-ups
1. Self-host `@fontsource/noto-serif-bengali` so Bengali card glyphs (`অবহিত সম্মতি`, `রক্তচাপ`) render identically on Linux/macOS/Windows without relying on OS fallback fonts.
2. Replace `public/images/editorial-pages/interpreter-desk.webp` (garbled illustrated text) with clean editorial photography (`opening-prep-room.jpg` aesthetic).
3. Add inner-page scroll-linked parallax/motion polish inside `EditorialDesk` & `EditorialMotion`.

### P2 — Optional polish
1. Add optional automated Playwright visual regression workflow in CI (outside this sandbox) capturing `1440px`, `1024px`, `768px`, and `390px` viewports.
2. Fine-tune Spanish/Bengali/Arabic bilingual term sets on `<VoxRelayOpening />` from locale context.
