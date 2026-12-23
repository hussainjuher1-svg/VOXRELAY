# VoxRelay Public Pages — `mymind.com` × REA Evidence-Based Adaptation Specification

> **Status:** Specification ONLY — **no application code modified in this step.**
> **Scope:** **Public pages only** (`/`, `/how-it-works`, `/interpreters`, `/organizations`, `/privacy`, `/faq`, `/status`, `/contact`, header, footer, floating assistant). Signed-in workspaces remain strictly out of scope.
> **Core Rule:** *Observe → Understand → Deconstruct → Evaluate → Adapt → Redesign → Implement → Validate.* Never clone `mymind` pixel-for-pixel; extract the principles that make it calm, trustworthy, and unmistakably human, then rebuild them around **VoxRelay's real purpose** (human-led session preparation for remote interpreters).

---

## 0. REA Methodology & Honest Evidence Scope

Inspected repository metadata and README from **`https://github.com/morluto/rea`** via `api.github.com` in this session:
- **What `REA` actually is:** An open-source MIT-licensed reverse-engineering toolkit (`rea-agents` npm package, `rea.tools/get-started/`) invoked via MCP or CLI (`npx rea-agents setup`, `analyze-javascript-application`, etc.). It inspects **local built artifacts, recordings, binaries, JS/Electron apps, or network/runtime traces** and requires coding agents to **cite exact observations and explicitly call out what remains unknown**.
- **Applying `REA` discipline in this sandbox:** Because this sandbox has restricted outbound network access (`github.com`, `codeload.github.com`, `api.github.com`, `registry.npmjs.org`, `pypi.org`, `files.pythonhosted.org` only) and no Playwright/Chromium binary, **`rea-agents` cannot crawl or record live `https://mymind.com/` directly**. Every claim below strictly separates:
  - **`OBSERVED`** — directly visible in uploaded screenshots (`Screenshot 2026-12-22 020123.png` through `022644.png`, `021256.png`) or live VoxRelay repo files (`src/...`).
  - **`UNKNOWN / INVESTIGATE`** — not observable from static marketing captures (signed-in `mymind` app internals, live JS/CSS timings, easing curves, mobile gestures, video playback, real network calls, or accessibility tree).

### Attached Evidence Inventory

| Group | Files | Observed Content |
|---|---|---|
| **`mymind` public site (19 screenshots)** | `020123`, `022334`, `022354`, `022403`, `022412`, `022420`, `022428`, `022507`, `022515`, `022524`, `022532`, `022543`, `022550`, `022557`, `022612`, `022619`, `022629`, `022644` (plus `020133` black/blur transition frame) | Full vertical scroll of `mymind.com` public marketing experience |
| **VoxRelay split-hero concept (1 screenshot)** | `Screenshot 2026-12-22 021256.png` | Split hero with warm golden botanical backdrop + interactive multilingual window (`Asylum Credible Fear Hearing`, `EN↔UR / EN↔ES / EN↔AR / EN↔FR`, `Human coordinator Nadia K.`, 3 colored bordered term cards with `Pin` toggles). Note: browser extension `"Ask Gemini"` badge at bottom-right is user browser chrome, not part of VoxRelay |
| **VoxRelay live codebase** | `src/pages/Public.tsx`, `src/pages/landing-redesign-body.html`, `src/components/public-mymind.css`, `src/components/VoxRelayOpening.tsx`, `src/components/voxrelay-opening.css`, `docs/DESIGN-SYSTEM-REVERSE-ENGINEERED.md` | Current PR #14 implementation (`bcf060e`) |

---

## 1. Reference Application Research Report (`mymind.com` — public site)

- **Target audience:** Creative professionals, designers, writers, marketers, researchers, developers — anyone drowning in browser tabs, bookmarks, and noisy productivity apps.
- **Core problem solved:** Capture and later *rediscover* thoughts, quotes, links, and images privately without manual folder organization or social pressure.
- **Information architecture (top-to-bottom scroll observed):**
  1. **Hero (`020123`, `022334`):** Luminous peach-coral radial arch framing crisp white negative space, huge display serif promise (*"Remember everything. Organize nothing."*), inline pastel category chips inside a single sentence, and the live app search window rising upward into the arch.
  2. **AI Automation Statement (`022428`):** Quiet centered serif claim with an inline vermilion rounded outline badge (`AI`) inside the headline itself.
  3. **Contextual Capture (`022507`, `022612`):** Isolated artifacts floating in generous white space with a single floating pill (`+ Save to mymind`) and a focused yellow-highlighted book quote with faded surrounding text + realistic context menu.
  4. **Full-Bleed Rhythm Break (`022515`):** Bold full-bleed vermilion-orange band (*"Folders are dead."*) paired with black serif display + white prose + minimal video button.
  5. **Feature Proof Grid (`022532`, `022543`, `022550`, `022557`):** Cream perforated checklist card (`Frictionless notetaking`), hand-held phone photograph (`Synced across devices`), blush/cream bento cards with photo + iridescent `TLDR` summary + inline backlink pills, and blurred-field `Serendipity` / `Top of Mind` previews.
  6. **Manifesto & Negations (`022403`, `022412`, `022420`):** Spacious editorial essay (*"In a time..."*), crisp `NO` left-anchor list communicating explicit product refusals, and a warm peach atmospheric closing CTA.
  7. **Social Proof (`022619`):** Rose-blush air gradient holding three floating white thought bubbles tied to real portrait avatars.
  8. **Use Cases & Dark Hub (`022629`, `022644`):** Plain-text audience tabs (`Designers / Writers / Marketers / Researchers / Developers / Everyone`) with one active vermilion dot above a velvety slate-navy showcase window.
- **Navigation (`OBSERVED`):** Persistent sticky frosted pill bar (`logo` · `• What` · `• Why` · `• How` · `• Log in` · `Sign up` vermilion pill). Crucially, as the user scrolls over colorful sections (`022507`, `022515`, `022543`, `022557`, `022354`), **the real underlying hue bleeds smoothly through the translucent frosted glass (`backdrop-filter`)**.
- **What makes it feel distinctive:** Restraint, optical depth (selective blur on inactive layers), editorial typography treated as the primary hero visual, tactile paper/stationery metaphors, and bold rhythm shifts between calm white space, soft pastel cards, one sudden vermilion band, and deep slate-navy.
- **Explicit unknowns (`INVESTIGATE`):**
  - Signed-in `mymind` vault UI, empty states, loading skeletons, error recovery, billing/onboarding, keyboard shortcuts, and mobile app touch physics were **not** observed.
  - Exact live CSS font family license, scroll-linked animation curves, and video frame sequences are **not** accessible in this sandbox.

---

## 2. Design Language Analysis (`Observation → Underlying Principle`)

| # | Observation (`mymind` screenshots) | Evidence | Underlying Principle |
|---|---|---|---|
| 1 | Sticky frosted pill navbar refracts real section colors underneath (`022507`, `022515`, `022557`) | `OBSERVED` | Connects persistent chrome physically to the content plane without heavy shadows or opaque bars |
| 2 | Four tiny colored dots replace chunky badges on nav links (`• What • Why • How • Log in`) | `OBSERVED` | Signals section taxonomy and warmth with minimal visual weight |
| 3 | Luminous peach-coral radial arch frames stark white hero center (`020123`, `022334`) | `OBSERVED` | Focuses the eye cleanly on the headline while creating emotional warmth without busy imagery |
| 4 | App preview window overlaps upward directly into the hero (`020123`, `022334`) | `OBSERVED` | Proves product reality above the fold before asking the visitor to read paragraphs |
| 5 | Inline pastel outlined chips (`notes`, `bookmarks`, `inspiration`, `articles`, `images`) inside subtitle prose | `OBSERVED` | Turns a flat feature list into effortless scannable visual rhythm |
| 6 | Selective blur wall behind one crisp focal card (`Serendipity`, `022354`, `022557`) | `OBSERVED` | Simulates human attention/depth-of-field — reduces anxiety by muting everything except the task at hand |
| 7 | Surrounding book text fades to light gray while active highlighted sentence pops black inside canary `#fff29a` (`022612`) | `OBSERVED` | Spotlight contrast teaches the value of focus instantly, zero extra explanation needed |
| 8 | Left-aligned bold vermilion `NO` column stacked over quiet serif nouns (`022412`) | `OBSERVED` | States ethical boundaries with quiet conviction rather than defensive legal cards or warning icons |
| 9 | Full-bleed vermilion band (`022515`) punctuating light editorial bands | `OBSERVED` | Prevents scroll fatigue ("monotone cream page") by resetting emotional energy mid-page |
| 10 | Perforated/torn bottom edge on checklist card + faded struck-through completed rows (`022532`) | `OBSERVED` | Grounded stationery tactility makes digital tools feel calm, physical, and finished |
| 11 | Iridescent 1px hairline border around `TLDR` / hovered backlink pill (`022550`) | `OBSERVED` | Signals subtle intelligence/interactivity delicately instead of loud neon glows or giant "AI" banners |
| 12 | Inline outline pill `(AI)` inside headline (`022428`) | `OBSERVED` | Anchors a product attribute typographically instead of adding another pill/badge row |
| 13 | Plain-text role tabs with a single dot beneath active label (`022629`, `022644`) | `OBSERVED` | Keeps multi-audience switching ultra-calm while clearly indicating state |
| 14 | White thought-bubble testimonials tied with micro dots to avatars (`022619`) | `OBSERVED` | Humanizes trust using conversational scale rather than corporate quote grids |
| 15 | High-contrast serif + generous whitespace + restrained UI sans (`022403`) | `OBSERVED` | Slows reading speed on values/manifesto copy and speeds scanning inside UI mockups |
| 16 | Bottom fade-out on long document preview (`022550`) | `OBSERVED` | Signals depth ("there is more inside") without ugly truncated ellipses or scrollbars |

---

## 3. User Flow & Interaction Maps (Public Pages)

### Flow A — First-Time Interpreter Discovery (`/`)
1. **Start:** Arrives stressed/skeptical — *"Another AI app trying to replace interpreters or record confidential calls?"*
2. **Intention:** Verify in `< 10s` that VoxRelay is human-led, private, and actually useful *before* a live session.
3. **Interactions:** Reads hero headline + interactive language-pair card (`021256.png` concept or current hero `.stage`) → scrubs/watches `VoxRelayOpening` (`5:00 → You're on.`) → switches role/workflow tabs (`01–04`, `#showcase`) → reads `NO` boundaries & FAQ → clicks `Create workspace`.
4. **Decisions:** Solo interpreter (self-serve free signup) vs. language team / clinic (reviewed access request).
5. **Post-action:** Routes cleanly to `/login?mode=signup&returnTo=/app` or `/contact?audience=organization`.
6. **Failure / recovery states to guarantee:** Reduced-motion preference (`prefers-reduced-motion: reduce` / `#mo` toggle), non-JS/slow-font fallback (Bengali/Urdu/Arabic script fallback), narrow/split browser viewport (`768px–1024px`) without floating widget collisions (`floating-assistant-trigger` vs. `Live` scrubber label).

### Flow B — Organization / Compliance Evaluator (`/ → /organizations → /privacy → /contact`)
1. **Start:** Coordinator or clinic lead checking HIPAA / recording / AI rules before requesting access.
2. **Intention:** Confirm *"No audio recorded, AI optional, rules visible to the team."*
3. **Interactions:** Clicks `For organizations` in frosted pill nav → scans guardrails & manifesto `NO` list → jumps to `/privacy` TOC (must stay static & non-overlapping `<= 900px`) → checks `/status` → submits `/contact?audience=organization`.
4. **Recovery:** Inline validation and clear honest error feedback if API fails (`ContactPage` stays untouched except visual harmonization).

---

## 4. Principle Classification (`ADOPT` / `ADAPT` / `REJECT` / `INVESTIGATE`)

| Reference Pattern (`mymind`) | Decision | VoxRelay Public Page Translation |
|---|---|---|
| Translucent frosted pill bar refracting live section hues (`backdrop-filter`) | **ADOPT** | Tune navbar background opacity slightly lower (`0.78–0.84` vs current `0.92`) so section color shifts softly glow through the glass pill |
| Single horizontal row of micro colored dots on nav items | **ADOPT** | Already implemented on `/` and inner header |
| Hero atmospheric glow framing clean white/alabaster center + overlapping live app card | **ADAPT** | Adopt the split composition principle from `021256.png` **or** keep centered hero + luminous warm halo arch around VoxRelay's *own* multilingual prep card (never `mymind`'s pink/orange copycat ring!) |
| Inline category chips inside hero subtitle prose | **ADAPT** | Subtle outlined pills for `terminology`, `briefings`, `device check`, `availability` inside a concise calm line — strictly VoxRelay concepts |
| Selective blur-depth focus (`Serendipity` / `Highlights`) | **ADAPT** | Already proven in `VoxRelayOpening` (`blur → crisp`)! Extend subtle dimmed-to-focused reading contrast to **one** privacy/preparation statement (e.g., muted surrounding text highlighting *"Nothing is recorded. Judgment stays human."*) |
| Bold left-aligned `NO` negation column (`022412`) | **ADAPT** | Perfect match for VoxRelay's **platform boundaries** inside `#clear`: bold vermilion **`NO`** + serif nouns (`recordings`, `call hosting`, `AI replacing judgment`, `hidden data sharing`, `mandatory notes`) — far stronger and calmer than heavy bordered boxes! |
| Full-bleed high-contrast rhythm break band (`022515`) | **ADAPT** | One rich **deep forest `#13261f` or restrained terracotta `#b8472a`** statement band breaking up cream pages (VoxRelay's editorial heritage, NOT `mymind`'s neon `#ff5a26` orange!) |
| Perforated paper checklist card + dimmed checked items (`022532`) | **ADAPT** | Elevates the `.prep-win--back` Pre-Session Checklist inside `#interpreters` — checked items softly dim/strike while active item stays crisp |
| Iridescent hairline border on `TLDR` / backlink pill (`022550`) | **ADAPT** | Use whisper-subtle hairline edge *only* on optional AI note-taker preview pill (visually distinguishing optional AI from human work) |
| Plain-text tab switcher with single dot indicator (`022629`) | **ADAPT** | Clean alternative for workflow/context tabs alongside `#tabs2` |
| Freeform visual moodboard / masonry vault / bookmarking | **REJECT** | Contradicts VoxRelay's identity as a **structured, pre-call preparation workspace** |
| `"AI takes care of the rest"` framing (`022428`) | **REJECT** | **Opposite** of VoxRelay's core ethics (*"Human-led, never AI-replaced"*) |
| Browser extension `"Save to mymind"` / `Forget/Keep` swipe mechanics | **REJECT** | Irrelevant to scheduled interpreting assignments |
| `"Ask Gemini"` / floating mascot colliding with UI controls | **REJECT** | Keep floating assistant discreet (tucked cleanly out of text collision zones on desktop/tablet/mobile) |
| Exact `mymind` peach/coral copycat branding & `"No collaboration"` claim | **REJECT** | VoxRelay **explicitly supports organization team coordination** and has its own warm paper + forest + twilight horizon identity |
| Live video/scroll choreography & signed-in `mymind` editor UX | **INVESTIGATE** | Cannot be inspected without recorded clips or screenshots |

---

## 5. Product Adaptation Specification (VoxRelay Public Pages ONLY)

### Target Visual Identity — *Not a `mymind` Clone*
VoxRelay owns a distinct identity anchored in **warm tactile stationery + multilingual typography + quiet forest/twilight atmosphere**:
- **Surfaces:** Warm alabaster paper (`#fcf7f4`), soft blush/linen (`#f6f0ea`), cool morning mist (`#eaf1f6`), deep calm forest (`#13261f`), silky slate-navy showcase (`#1a222c`), twilight horizon fade (`#141b24`).
- **Accents:** Editorial vermilion (`#b84326` / `#e0522b` micro dots), soft canary highlighter (`#fff29a` — used sparingly on *humans* / focused phrase), serene sage (`#2d6d50`), muted twilight gold (`#f3e3a3`).
- **Multilingual soul:** `Instrument Serif` paired cleanly with self-hosted `Amiri` (Arabic), `IBM Plex Sans Arabic`, `Noto Sans Hebrew`, `Noto Sans Devanagari`, **plus P1 addition `@fontsource/noto-serif-bengali`** (for crisp `অবহিত সম্মতি` / `রক্তচাপ` rendering across all OSes).

### Concrete Page-by-Page Adaptation Plan

| Route | Key Adaptation (Principle-Driven) | Preserved Test / Contract |
|---|---|---|
| **`/` — Hero (`#top`)** | Decide between **(A)** evolving into the `021256.png` 2-column split hero (vermilion dot eyebrow + `Infrastructure for the humans between زبانوں.` + interactive multilingual `Asylum Credible Fear Hearing` / `EN↔UR / EN↔ES / EN↔AR / EN↔FR` pinning card framed in warm botanical blur) **OR (B)** keeping centered hero + softer color-bleeding frosted glass bar + inline pastel chips (`terminology`, `briefings`, `device check`, `availability`). *(Decision required before coding!)* | `landing-a11y.test.tsx` (`h1` exact text, single `<nav>`, `langues` rotation contract) |
| **`/` — Opening (`VoxRelayOpening`)** | Keep compact 1-row 4-card sunlit desk stage (`image-20.png`) + ensure zero overlap with `.floating-assistant-trigger` + install self-hosted `@fontsource/noto-serif-bengali`. | `prefers-reduced-motion` & `#mo` pause |
| **`/` — Purpose & Prep (`#purpose`, `#interpreters`)** | Tactile checklist cues from `022532` (completed rows dim & strike smoothly) + spotlight canary highlight passage showing *"Nothing is recorded. Judgment stays human."* | `landing-workflow.test.tsx`, `landing-session-preparation.test.tsx` |
| **`/` — Rhythm Break (`.strip` → `#showcase`)** | Keep silky `#1a222c` dark showcase (`image-19.png` already verified clean!) and verify all 4 tabs (`Terminology`, `Device check`, `Assignments`, `Availability`). | `landing-showcase.test.tsx`, `landing-showcase-texture.test.ts` |
| **`/` — Boundaries (`#clear`)** | Apply the **left-aligned `NO` typography list** principle (`NO recordings · NO call hosting · NO AI judgment · NO hidden sharing`) inside the calm sky-mist container — instant scannability without boxy clutter. | Preserves links & contrast |
| **`/` — Closing (`.final` → `footer.paperx`)** | Seamless twilight hill feather into `#141b24 → #10161e` (already pushed in `bcf060e`; confirm on refresh). | `public-editorial-pages.test.tsx` |
| **Inner Public Routes** | Keep shared frosted pill header (`backdrop-filter` bleed-through tuned to `0.78–0.84`), clean card elevations, static `/privacy` TOC `<= 900px`, replace garbled `interpreter-desk.webp` illustration with cohesive photography. | All 59 Vitest files |
| **Floating Assistant Trigger** | Ensure discreet corner clearance so the mascot never brushes `Live` (`image-20.png`) or footer text (`image-16.png`) at split-screen widths. | `floating-assistant.test.tsx` |

---

## 6. Design System Token Plan (Single Source of Truth)

| Category | Core Tokens |
|---|---|
| **Typography** | `--vr-font-serif` (`Instrument Serif`, `Amiri`, `Noto Serif Bengali`), `--vr-font-sans` (`Instrument Sans`, `IBM Plex Sans Arabic`, `Noto Sans Hebrew`, `Noto Sans Devanagari`), `--vr-font-mono` (`IBM Plex Mono`, tabular-nums) |
| **Palette** | `--mm-canvas` `#fcf7f4`, `--mm-blush` `#f7ece6`, `--mm-mist` `#eaf1f6`, `--mm-forest` `#13261f`, `--mm-navy` `#1a222c`, `--mm-twilight` `#141b24`, `--mm-ink` `#16191c`, `--mm-ink-2` `#484f57`, `--mm-dot` `#e0522b`, `--mm-butter` `#fff29a`, `--mm-gold-soft` `#f3e3a3`, `--mm-sage` `#2d6d50` |
| **Glass Bleed** | `background: linear-gradient(180deg, rgba(255,255,255,.84), rgba(249,248,246,.72)); backdrop-filter: blur(22px) saturate(165%);` |
| **Radii** | Pills `999px`; inner term/checklist cards `14–18px`; UI mockup cards `24px`; showcase / opening stage frames `28–32px` |
| **Motion** | Optical ease `cubic-bezier(0.2, 0.8, 0.1, 1)`; calm spring `cubic-bezier(0.34, 1.4, 0.64, 1)`; durations `200ms` hover / `380ms` tab crossfade / `780ms` blur-rise reveal / `10s` smoothstep opening cycle; all disabled under `prefers-reduced-motion: reduce` or `#mo` |
| **Breakpoints** | `> 1120px` desktop gutter, `821–1120px` compact desktop/split pane, `641–820px` tablet (4 compact opening cards stay 1 row), `<= 640px` mobile (2×2 dock, single-col forms, static `/privacy` TOC) |

---

## 7. Progressive Implementation Order (Awaiting Approval Before Editing Code)

1. **Shell & Glass Chrome:** Lower frosted pill navbar opacity slightly (`0.84 → 0.72`) so section hues genuinely refract underneath while maintaining WCAG contrast.
2. **Typography Completeness:** Install and import self-hosted `@fontsource/noto-serif-bengali` (`style-src 'self'` compliant).
3. **Hero Decision (`021256.png` vs. Centered Hero):** Wait for user choice before rebuilding hero markup/CSS.
4. **Checklist & Reading Spotlight:** Add dimmed/struck-through checked rows to `.prep-win--back` + one focused canary highlighter statement inside `#purpose` or `#clear`.
5. **Boundaries `NO` Typography Adaptation:** Refine `#clear` guardrails with the bold vermilion `NO` typographic anchor column.
6. **Mascot Clearance & Asset Hygiene:** Keep `.floating-assistant-trigger` clear of bottom-right labels across split-screen widths; replace `public/images/editorial-pages/interpreter-desk.webp` (garbled illustrated text) with clean studio photography.
7. **Micro-motion Polish:** Verify smooth 60fps hover, blur-rise reveal, and reduced-motion fallbacks across all 4 `#showcase` tabs.
8. **Responsive & Accessibility Pass:** Check `1440px`, `1024px`, `768px`, `390px` (code/DOM review + user browser preview checks).
9. **Verification:** Run `npm run lint`, `npx tsc -b --noEmit`, `npm run build`, and full `npm test` (`59/59` files) before committing to `arena/4d3b7a0d-voxrelay`.

---

## 8. Validation Checklist (Principle-Level, Not Pixel Cloning)

- [ ] Does every adapted pattern solve a real **VoxRelay interpreter/coordinator** problem rather than mimicking `mymind`?
- [ ] Does the page feel **calm, human-led, and trustworthy** without claiming AI replaces human judgment?
- [ ] Does frosted glass navigation show real scroll depth without sacrificing text legibility?
- [ ] Are **zero** signed-in workspace files modified?
- [ ] Are **all 59 Vitest files** green and is `src/pages/landing-redesign-body.html` preserved verbatim (or updated only if explicitly approved for `021256.png` hero)?
- [ ] Are all limitations (`no live video fetch`, `no automated Playwright overlays`, `signed-in mymind app unseen`) honestly disclosed?
