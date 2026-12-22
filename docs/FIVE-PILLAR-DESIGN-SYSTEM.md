# VoxRelay Five-Pillar Design System

**Research Synthesis:** `mymind` · `Heidi` · `Craft` · `Claude` · `Dia`  
**Brand Grounding:** Alpine Spruce (`#0f4c45`), Museum Ivory (`#faf9f5`), Obsidian Charcoal (`#141413`), Burnished Brass (`#b8892a`), Champagne Gold (`#ecd089`), Glacial Fjord (`#2b698c` / `#050b13`).

## Pillar Contributions

| Pillar | Adopted Principles (Not Cloned Styles) | Implemented In |
| --- | --- | --- |
| **mymind** | Calm whitespace, sweeping razor-thin horizon arch, high-contrast signature statement slab (`#0f4c45` Alpine Spruce), interactive quote cards, 4-tab hairline progress showcase, perforated receipt checklist, dot-matrix optic scan, borderless atmosphere pledge theater. | `DeskShowcaseTabs.tsx`, `GlossaryCaptureStage.tsx`, `PromisePledgeStage.tsx` |
| **Heidi** | High-trust clinical workspace hierarchy, velvet dark rolling serif capability drum, monumental horizon wordmark anchored over blurred misty hills in the footer. | `HeidiCapabilityDrum.tsx`, `Public.tsx` footer, `public-mymind.css`, `PublicFooter.module.css` |
| **Craft** | Genuine laid cotton-rag paper materiality (`/images/paper-texture.png`), warm oat/celadon/fjord folio chapters, compact native-script tiles (`Ñ/ES`, `অ/BN`, `ع/AR`, `अ/HI`, `É/FR`, `字/ZH`, `א/HE`, `Я/RU`), overlapping macOS document frames, hand-inked monoline icons. | `CraftFolioChapters.tsx`, `craft-folio.css` |
| **Claude / Anthropic** | Literary serif (`Newsreader` 400) + humanist sans (`Instrument Sans`) restraint, quiet parchment surfaces, hand-inked editorial spot diagrams, alternating `16:10` gallery shelf with focus-halo hover, bidirectional inline term links. | `EditorialStoriesShelf.tsx`, `DeskShowcaseTabs.tsx`, `floating-assistant.css` |
| **Dia** | Rounded browser-native floating surfaces, liquid frosted glass pill navigation (`backdrop-filter: blur(24px) saturate(190%)` with crisp specular top edge), contextual rounded `⌘K` search pill, instant interactive filter pills and calm focus-mode dimming. | `public-mymind.css` (`.pill`), `DeskShowcaseTabs.tsx` (`.di-search`), `CommandPalette` |

## Page Rhythm on `/`

1. Hero (`#top`) — daylight Museum Ivory + compass rings + preview window
2. `CraftFolioChapters` — 5 hand-inked icons + Oat Linen, Mineral Celadon, and Glacial Fjord cotton-paper folios
3. `#purpose` + Workflow (`01–04`) + Session Prep + `02 / For organizations`
4. `#showcase` (`03 / Inside the workspace`)
5. `HeidiCapabilityDrum` (`#capabilities`) — velvet dark rolling serif drum
6. `DeskShowcaseTabs` (`#desk-index`) — Alpine Spruce personal desk index + live search + 4-tab progress showcase
7. `GlossaryCaptureStage` (`#capture`) — `mymind` curved arch + sculpted white reading sheet + traveling gold bead + odometer counter
8. `#clear` (`04 / Boundaries`) — do/never cards + hairline accent
9. `PromisePledgeStage` (`#promise`) — borderless `NO` vows over midnight Fjord sky + centered mood switcher
10. `EditorialStoriesShelf` (`#field-notes`) — 6 art-directed `16:10` field notes with focus-halo hover
11. `#faq` (`05 / FAQ`) → `.final` seamless dusk horizon → Monumental `VoxRelay` misty-hills footer

## Non-Negotiable Constraints

- Zero changes to `src/pages/landing-redesign-body.html` (locked by `tests/landing-showcase-texture.test.ts`).
- Zero external CDN fonts/images (strict CSP-safe local assets and inline SVGs).
- Every animation is GPU-composited (`transform`, `opacity`, `filter`) and honors `prefers-reduced-motion: reduce`.
- No copied orange/purple/burgundy brand themes — every borrowed pattern is re-grounded in VoxRelay's palette and interpreting domain.
