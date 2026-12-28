# VoxRelay — Complete Feature Guide

> Everything the platform does today, section by section. Live product:
> <https://voxrelay-ten.vercel.app>

## What VoxRelay is

VoxRelay is a workspace platform for remote **medical and community interpreting**.
Interpreters get a private preparation desk (sessions, glossary, device checks,
notes, settings). Organizations that book interpreters get a coordination desk
(assignments, briefings, rosters, availability, governance rules). The whole
product is built around one principle, stated on the product pages as the
**T3 Human-Only Policy**: AI may assist with preparation and records, but the
interpreted conversation itself stays human — and no patient or client
identifiers ever travel through briefings.

Two kinds of users, one app:

| Role | Enters at | Workspace |
| --- | --- | --- |
| Interpreter (solo practice) | `/app` | Interpreter workspace |
| Organization admin / scheduler / viewer | `/app` | Organization workspace |

Role routing is automatic from the signed-in account's membership — the same
URL lands each user in their own workspace.

---

## 1. Public website

A full editorial marketing site with a glass header, mega-menu navigation
(How it works / For interpreters / For organizations, each with a featured
panel), a command palette, and the **Ask Luma** floating assistant.

| Page | URL | Purpose |
| --- | --- | --- |
| Landing | `/` | Hero, live session-prep showcase, feature sections, footer |
| How it works | `/how-it-works` (alias `/about`) | Platform walkthrough |
| For interpreters | `/for-interpreters` (alias `/interpreters`) | Interpreter pitch, preparation desk |
| For organizations | `/for-organizations` (alias `/organizations`) | Coordinator pitch, governance |
| Privacy charter | `/privacy-charter` (alias `/privacy`) | The privacy commitments, in plain language |
| AI boundaries | `/ai-boundaries` | Exactly what AI may and may not do |
| Security | `/security` | Security model and compliance posture |
| Field notes | `/field-notes` (alias `/notes`) | Editorial stories from practice |
| FAQ | `/faq` | Questions, answered |
| Contact | `/contact` | Working contact form (see API below) |
| Status | `/status` | Live system status and known limitations |
| Design system | `/design` | Public design-system reference |
| Sign in / sign up | `/login` | Account access |
| Reset password | `/reset-password` | Forgotten-password flow |
| Not found | any other path | Branded 404 |

Header extras: language switcher (EN/AR), sign-in link, "Create workspace"
CTA, and a full mobile menu (all sections reachable on phones). The internal
`/character-lab` route is a design playground, not part of the product surface.

## 2. Accounts, roles and session security

- **Email + password accounts** powered by Supabase Auth, with a strong
  password policy (minimum length plus breached-password checks).
- **Role-based routing**: interpreter accounts open the interpreter desk;
  organization memberships (with roles such as admin/scheduler/viewer) open
  the organization desk. Role is resolved from the account's live membership
  record, never from the raw auth-provider role string.
- **Password reset** flow at `/reset-password`.
- **Sign out everywhere else** from Settings: revokes other sessions while
  keeping the current device signed in.
- **Change password** from within the workspace Settings, through a secure
  postMessage bridge to the host app.
- **Honest SSO**: enterprise SSO buttons explain that SSO is not yet enabled
  instead of simulating a flow that doesn't exist.
- Sessions are cookie-based with same-origin enforcement on every API call.

## 3. Interpreter workspace (`/app`)

The solo interpreter's desk. Seven sections, a command palette
(**Ctrl/Cmd+K**), a Privacy & help drawer, and a Light/Dark theme toggle.

### Overview
Today at a glance: greeting, upcoming session count, briefings to confirm,
and a device-check prompt when the room hasn't been verified yet.

### My sessions
- Real assignments loaded from the account (`GET /api/assignments`):
  reference, start time, language pair, duration, modality, status.
- Cards link into the session flow.

### Schedule & rates
Weekly schedule and rate tracking (marked in-app as example/preview data —
the honest label is shown in the UI).

### Terminology — your private glossary
- **103 languages** in a searchable, grouped language grid (Common / Rare /
  Extended), each with its native name.
- Add terms (English term + translation) per target language; search your
  saved terms; remove terms.
- **Saved to your account** via `/api/terms` (GET / POST / DELETE), so the
  glossary follows you across devices.
- Failure handling: if loading fails you get a clear error with a **Retry**
  button; a failed refresh after adding/removing never wipes terms already
  on screen.
- Built-in privacy prompt: don't enter sensitive information.

### Device check
Six-step readiness lab — **Microphone, Headphones, Camera, Connection,
Wi-Fi, Device** — with a live readiness summary ("Ready to join", "Needs
attention", or which checks remain). Results feed the pre-session checklist.

### Private notes
- Typed private notes linked to your practice (local-first scratchpad;
  nothing is retained server-side by default).
- **Zero-retention ephemeral audio coaching is on by default** in settings;
  audio is processed ephemerally and not stored.
- The optional AI note taker is governed by your organization's rules (see
  Organization → Rules) and off unless the organization allows it.

### Settings (solo only — no team/agency controls)
Five tabs: **Profile, Audio, Practice, Privacy, Ergonomics**. Profile name,
bio, native/active/passive languages and dialect, specialties and
certifications; microphone/camera/output choices; practice preferences
( buffers, cancellation policy, currency, invoicing, reminders); privacy
controls including **sign out everywhere else** and password change;
ergonomics (note-pad size and line height). Settings persist locally on the
device (`vx-settings`) and apply immediately — including to the notes pad.

### Cross-cutting
- **Command palette** (Ctrl/Cmd+K) jumps to any page or action.
- **Deep links**: `/app/terminology`, `/app/device-check`, `/app/notes`,
  `/app/settings` land directly on the section.
- **Shared theme**: the Light/Dark choice is stored once (`vx-theme`) and
  applies identically in both workspaces.

## 4. Organization workspace (`/app` for org accounts)

The coordinator's desk for clinics and community organizations. Seven
sections plus a briefing drawer and command palette.

| Section | What it does |
| --- | --- |
| **Overview** | Today: sessions needing briefings, language-coverage bars vs. demand, "needs attention" queue, rules in force. |
| **Assignments** | Filterable list (All / Needs briefing / Awaiting / Confirmed / Draft) of every booking with interpreter, language pair and briefing status. |
| **Interpreters** | Roster cards: language pairs, today's availability, verified-credential badges, one-click **Send briefing**. |
| **Availability** | Weekly grid per interpreter with booked windows; **gaps are flagged** in red so thin coverage (e.g. one Bengali interpreter on Friday) is visible before it becomes a problem. |
| **Rules** | Five governance switches — AI note taker, recording, briefing acknowledgement, identifier check, verified-only — with a **live preview** of exactly what interpreters will see before each session. |
| **Team** | Members with roles (Admin / Scheduler / Viewer) and a **confidentiality preview** pinned to the rules view. |
| **Activity** | Plain-language audit log of who changed what, for your own records. |

**Briefing drawer** (New assignment / Send briefing / invites):
- Structured form: language pair, interpreter, date/time, format, briefing text.
- **Identifier checker**: typing something that looks like a name, date of
  birth, ID number or email instantly flags the briefing — *"This looks like
  it may contain an identifier"* — before it can be sent.
- Invite flows for interpreters and team members with role selection.

*Honesty note:* the organization desk currently runs on a built-in preview
data set in the frontend; interpreter terminology and sessions are the
account-backed surfaces. The UI says so where it matters.

## 5. Signed-in React app pages

Beyond the two embedded workspaces, `/app` includes full React pages:

| Page | URL | Features |
| --- | --- | --- |
| Onboarding | `/onboarding` | First-run account setup |
| Schedule & offers | `/app/assignments`, `/app/assignments/:id` | Offers list, **timing-only .ics calendar import** (imports times, never content) |
| Active session | `/app/session/:id`, `/app/assignments/:id/close` | Session focus view with an **operational intervention log** |
| Ops dashboard | `/app/ops` | Profile, availability, billing, diagnostics, documentation, audit resources over `/api/ops` |
| Records assistant | `/app/assistant` | Streaming AI assistant over records, with topic guardrails |
| Admin review | `/app/admin` | Platform-admin review queue and **email outbox** (admin accounts only) |
| Reports | `/app/reports` | Reporting views over ops data |
| Quality | `/app/quality` | Quality review views over ops data |

Plus shared chrome: AppShell navigation, command palette, the floating
**Ask Luma** assistant (public pages and in-app), toasts, and loading states.

## 6. Ask Luma — the built-in assistant

- Floating assistant available across the public site and signed-in app.
- The records assistant (`/api/assistant`) streams answers with a
  **topic-matching guardrail layer**: requests are evaluated before the model
  runs, and off-topic or disallowed requests are handled safely.
- Public-site assistant replies are produced by a dedicated engine
  (`publicAssistantReply`) tuned to site content.

## 7. APIs (serverless, `/api`)

All endpoints enforce same-origin requests, validate input with zod, and
resolve the actor from the Supabase session. Capability checks gate writes.

| Endpoint | Methods | Purpose |
| --- | --- | --- |
| `/api/terms` | GET, POST, DELETE | Interpreter glossary, per account |
| `/api/assignments` | GET, POST, PATCH, DELETE | Assignments with capability checks |
| `/api/ops` | GET, POST, PATCH, DELETE | Ops resources: profile, availability, billing, quality, reports, diagnostics, documentation, audit, assistant, notes transcription flow |
| `/api/admin` | GET, POST | Platform-admin review (admin actors only) |
| `/api/assistant` | POST (streaming) | Records assistant with request evaluation |
| `/api/support` | GET, POST | Support tickets and messages (rate-limited) |
| `/api/contact` | POST | Contact form: audience (interpreter/organization/support/other), languages ≤160 chars, message ≤1000, consent required, locale en/ar, honeypot anti-spam → silent accept |
| `/api/auth` | GET, POST | Session sign-in/out plumbing, cookie management |
| `/api/health`, `/api/ready` | GET | Health + production-config self-checks |
| `/api/status` | GET | Public status payload (AI adapter state, access lock) |

Local development mirrors these via an in-process dev API plugin, so the
whole feature set runs with `npm run dev` and no external services.

## 8. Privacy, safety and governance model

- **T3 Human-Only Policy**: interpretation itself is never automated; AI is
  limited to preparation, records and assistance.
- **No identifiers in briefings**: warnings in the interpreter glossary, a
  live identifier detector in the organization briefing drawer, and an
  organization rule that warns on identifier-like content.
- **Organization rules travel to the interpreter**: AI note taker and
  recording default **off**; acknowledgement requirements and verified-only
  filtering are shown to interpreters before sessions.
- **Ephemeral by default**: zero-retention audio coaching is the default;
  private notes stay typed and local-first.
- **Transcript/audio flows** go through `/api/ops` note-transcription
  endpoints with request evaluation; nothing in the public API surface
  accepts raw session audio for storage.
- **Abuse controls**: per-endpoint rate limiting (including a local limiter
  for dev), honeypot on the contact form, HTML escaping on stored messages,
  generic auth errors that never leak configuration details.
- **Auditability**: organization activity log; ops `audit` resource.

## 9. Design and experience system

- **Typography**: Newsreader (serif headlines) + Plus Jakarta Sans (UI),
  self-hosted — zero Google Fonts requests; DM Mono micro-labels in the
  organization desk.
- **Dual theme everywhere**: Claude-flat dark (flat near-black `#0a0a0a`
  surfaces, hairline borders, off-white text, no gradients/glass/shadows on
  surfaces) as the default, with a warm light theme. One toggle, one stored
  preference (`vx-theme`), both workspaces.
- **Landing**: glass header, mega-menu panels with feature imagery,
  animated hero workspace showcase, editorial sections.
- **Accessibility**: full keyboard support (Esc closes drawers/panels,
  Ctrl/Cmd+K palette), ARIA pressed/current states, visible focus rings,
  reduced-motion support throughout, zero italics on workspace UI.
- **Responsive**: mobile-first navigation and drawers, no horizontal
  overflow at 320–390px verified by probe (including the landing menu).

## 10. Performance and engineering quality

- **Imagery**: 44 photos converted to WebP (≈16.8 MB → 3.0 MB), self-hosted
  fonts with preloads; cumulative layout shift measured at **0.0006**.
- **Tests**: **413 automated tests across 64 files** — workspace contract
  tests (routes, drawer/palette flows, confidentiality preview, sign-out
  bridges), API tests, auth-flow tests, and settings tests. Lint and
  typecheck are clean.
- **Browser-verified**: layout/theme changes are probed in a real Chromium
  with computed-style and screenshot audits across themes, routes and
  mobile widths before shipping.

## 11. Infrastructure

- **Hosting**: Vercel (static frontend + `/api` serverless functions),
  deployed automatically from `main`.
- **Auth & data**: Supabase (sessions, accounts, service client); a local
  in-process DB backs development.
- **Stack**: React + Vite + TypeScript frontend; the two workspaces are
  self-contained HTML/JS documents embedded by thin React shells, talking to
  the host via typed postMessage bridges (theme, sign-out, password change,
  loading navigation).
- **Repo**: `hussainjuher1-svg/VOXRELAY`; feature work ships as reviewed PRs
  with browser probes and screenshots attached.

## 12. Honest current status

Things that are previews or deliberately limited today:

- Interpreter **Schedule & rates** runs on example data (labelled in-app).
- **Organization desk** data is a built-in preview set; its flows (drawer,
  identifier check, rules preview, palette) are fully functional against it.
- **Enterprise SSO** is not enabled — the UI says so instead of faking it.
- Some React app pages (reports/quality views) operate over the ops API's
  local-backed resources and are part of the internal tooling surface.

Everything else above — accounts, terminology, assignments, contact,
support, assistant, privacy rules, themes — is live and connected.

---

*Generated from the codebase. Product: <https://voxrelay-ten.vercel.app>*
