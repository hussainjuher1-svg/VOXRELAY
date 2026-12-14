# VoxRelay handoff and reproducibility

## Instruction for the next agent

Clone this repository and use the exact branch and commit supplied in the accompanying checkpoint report, **not automatically `main`**. Follow this setup. Do not redesign or modify anything first. Start the app and verify it matches the saved preview. Confirm your actual commit with `git rev-parse HEAD`. This document deliberately does not embed its own commit SHA, which would change when the document is committed.

- Repository: `https://github.com/hussainjuher1-svg/VOXRELAY`
- Working branch: `arena/641c2348-voxrelay` (do not rename or switch it in the active Arena session).
- The checkpoint report gives the exact full SHA and commit link. Do not assume `main` or an older Arena branch has the approved work.
- All approved work currently comes from the branch/GitHub plus the user-provided design references. **Recovered from export:** none. **Reconstructed from references:** a missing mega-menu fourth-step text in the earlier landing rebuild; illustrations made for this project are original. Four previously missing files (`src/public-material.css`, `src/components/PublicNavigation.tsx`, `tests/public-account-routes.test.tsx`, `public/images/materials/editorial-paper.webp`) must not be recreated without user direction.

## Setup and run

Verified local runtime: Node.js **22.22.3**, npm **10.9.8**. Node 22 is important for the built-in `node:sqlite` used by local API mode. Use a compatible OS/browser and internet access to the npm registry for installation.

```sh
git clone --branch arena/641c2348-voxrelay https://github.com/hussainjuher1-svg/VOXRELAY.git
cd VOXRELAY
git rev-parse HEAD                 # compare with the exact SHA in the checkpoint report
npm ci                             # installs from package-lock.json
npm run dev                        # Vite listens on 0.0.0.0:5173
```

Open `/` for the landing page and `/login` for the sign-in design. Static, fictional workspace **design previews** are at `/organization-workspace.html` and `/interpreter-workspace.html`. They are not protected data or a replacement for the authenticated `/app` route. A fresh local run uses a separate, initially empty SQLite database under ignored `.data/`; it will not have another environment's accounts, browser cookies or data. Workspace sample content is explicitly labelled and actions do not represent live bookings. The interpreter notes pad uses browser local storage; do not enter sensitive information into these previews.

In the Arena proxy environment, expose the server on `0.0.0.0`, permit the preview host, and use same-origin `/api` requests rather than browser-facing localhost URLs. The original preview panel URLs and the temporary convenience proxies are not committed or transferable; use the paths above on the new server.

## Environment and external services

`.env.example` lists names, not secrets. For public Supabase client configuration, the project expects `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (the latter accepts the public publishable/anon key). For server configuration, names are `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`. The privileged server key must never be put in a `VITE_` variable or committed. The application also references `SESSION_SECRET`, `APP_ORIGIN`, `RESEND_API_KEY`, and `EMAIL_FROM`; configure only what the actual deployment needs, via that environment's secure settings. Never put real secrets in this document, chat, or Git. A connected Supabase management app does not automatically configure the application or its preview.

Real Supabase auth, server authorization, membership/role routing, policies, redirects, database data and email need their own reviewed configuration and end-to-end tests. Do not assume the public URL and key alone configure the whole backend. This sandbox has restricted outbound hosts; a deployment with access to Supabase is needed to verify real service calls. Password-reset and organization SSO flows are not implemented here and must not show simulated success. The existing sign-in backend differs between local SQLite and hosted environments; do not weaken its boundaries or assume a user exists in both.

## Approved work to preserve

- Landing page and public editorial work, including the confirmed working actual hover dropdown panels, typography, responsive layouts, original illustrations, lighthouse snapshot and motion. Preserve existing navigation and landing content; no global theme reset or unrelated redesign. The approved giant wordmark is original and should remain so.
- Organization workspace: `public/organization-workspace.html`, `public/organization-workspace.js` and locally hosted licensed fonts. This is an explicitly labelled **sample** with overview, assignments, interpreters, availability, rules, team, activity and interactive previews; actions and rules do not save or send real data.
- Independent interpreter workspace: `public/interpreter-workspace.html`, `public/interpreter-workspace.js`; separate sample workspace design from the user's supplied HTML. Existing sign-out bridge and role-based route are preserved. Do not treat fictional sessions, rates or sample notes as real data.
- Sign-in design: `public/welcome-login.html` and `public/welcome-login.js`, using the user's supplied visual design and local fonts. The user specifically requested the striped trim removed and two user-chosen languages instead of a fixed pair. Language/focus selection is currently **not saved** and is labelled accordingly. Keep password whitespace, server error distinctions, role switch, signup, access-request endpoint and existing authentication boundaries. SSO/reset must remain honest about being unavailable until actually implemented.
- Shared routing: `src/pages/WorkspaceGate.tsx`, `src/pages/OrgWorkspace.tsx`, `src/pages/InterpreterWorkspace.tsx`, `src/pages/Auth.tsx`; existing routes and sign-out must continue working. Actual Supabase organization membership routing has not been fully verified.
- Static assets (including editorial images, textures and licensed fonts) are tracked under `public/images/` and `public/fonts/`. Do not replace them with screenshot-as-UI or lose their licenses.

## Known gaps and cautions

- This checkpoint is **WIP for verification**: the requested design changes pass targeted checks, but the full suite has failures. On the current workspace, `npm test -- --reporter=dot` reported **204 passed, 7 failed**, across `tests/auth-page-fallback.test.tsx` (4 failures involving its old React-form expectations) and `tests/landing-a11y.test.tsx` (3 failures involving landing accessibility/FAQ/navigation expectations). Investigate before changing approved UI; no claim of a fully green suite. A separate clean checkout must report its own results.
- Reference file `voxrelay_sign_in.html` included fake SSO/sign-in confirmation and unverified privacy/compliance statements; these were not copied as real functionality. The current status label mentions `/api/health` although the implementation fetches `/api/status`. The existing pricing claim “Free for interpreters” has not been verified. Do not turn mock actions into claims about live operations.
- Public sign-in is a real form using existing API paths, but the preview's local database and hosted Supabase are different. The preview does not currently prove a hosted account can sign in.
- A Supabase connector key-list response previously returned a service-role credential in conversation tool output. Treat it as exposed; coordinate a safe rotation with the project owner after assessing service impact. Do not copy or disclose that key.

## Checks and checkpoint procedure

Landing workflow: adapted the user's Prepare / Check / Coordinate / Debrief reference to the purpose section with native radio choices, desktop mouse hover, keyboard and touch support, a scoped editorial art panel, four animated SVG scenes, and a woven pattern reconstructed in SVG. Reduced motion disables the animation. The user requested no external-platform-like marks or row arrows; both the arrows and star-like caption ornament were removed. After the user clarified color matching with references, the workflow alone was recolored in warm off-white, near-black ink and coral. At their subsequent request, the illustration frame border and offset shadow, caption rule, and choice divider/active lines were removed. Mouse hover and the initial touch or pen press now switch the illustration immediately, without waiting for a click; native click and keyboard selection remain available. Browser checks at 1440, 1024, 768, 390 and 320 px confirmed all four selections, keyboard navigation, desktop hover, no overflow and no browser errors; build and targeted landing tests passed. The supplied workflow copy describes product capabilities and privacy; these claims, especially private notes and handoff summaries, have not been verified by this styling work. No backend or data behavior changed.

Session preparation: added Community and Conference beside the original three native radio choices, with distinct locally stored editorial artwork, descriptions, and ink-line accents. The compact selector uses a balanced 3+2 arrangement in narrower containers. The user rejected frosted glass; the selector remains solid and now has soft blurred shadows around its choices instead. Original art, animation and behavior remain in place. Checks covered all five choices and keyboard navigation at 1440, 1024, 768, 390 and 320 px, with no horizontal overflow, browser errors or failed responses. New artwork is tracked under `public/images/session-preparation/`.

Workspace showcase texture: after the user found the first fine grain too faint and uniform, it was revised to a visibly mottled, multiscale SVG texture on `#showcase`, behind the content and with pointer events disabled. At the user's request, the showcase base was darkened to near-black. The later experimental grain tuning was reverted at the user's request to the prior `c6e64ae` texture; other sections remain unchanged. The build passed; `tests/landing-showcase-texture.test.ts` and `tests/landing-navigation.test.tsx` passed 5/5 tests. Browser checks at 1440, 1024, 768 and 390 px confirmed the four feature choices switch panels, the grain renders without blocking clicks, and there were no page errors, failed responses or horizontal overflow. The full suite was not rerun for this cosmetic change; the previously documented seven failures remain known.

Prior sign-in checkpoint checks: `npm run build` passed; the targeted command below passed **27 tests**; browser checks exercised the language fields and both role themes at 1440, 768 and 390 px with no horizontal overflow or page errors. A separate clean clone of checkpoint `b018b16a99a8cf50f4ba709ec7a5bc2f07e9f210` ran `npm ci`, built and started without hidden workspace files; targeted tests passed 27/27. Its full suite matched the working copy: 204 passed, 7 failed. A separate archive of the preceding commit `48b926743a923fba597beaed0d5cdf248c1432e0` reproduced all seven failures in those two test files, so they predate the language/trim checkpoint.

With reduced motion and fresh browser state, the clean and working previews were compared at 1440 and 390 px for the landing page, both sign-in roles, and both standalone workspace designs. Nine of ten screenshots were pixel-identical; the 1440 px interpreter sign-in screenshot had only tiny 1–2/255 color differences in the card area. No visual layout differences, failed asset responses, page errors or horizontal overflow were detected. Git tree IDs for the fonts, images and lockfile matched, and required assets were present in the clean build. Differences in real accounts, local notes, saved browser state, service configuration and preview URL are expected and were not treated as design differences.

```sh
npm run build
npx vitest run tests/welcome-login-errors.test.ts tests/cookie-auth.test.js tests/workspace-route-boundary.test.tsx tests/interpreter-workspace-preview.test.ts tests/organization-workspace-preview.test.ts --reporter=dot
npm test -- --reporter=dot
```

For every meaningful completed task, checkpoint the intended files on the assigned branch, review for credentials/private data, commit and push without force, then fetch/check the remote ref and record the exact SHA. Never casually discard work, force-push, merge or deploy. If checks fail, label the checkpoint WIP and describe the failures. For major milestones, clone the pushed branch into a separate clean directory, run `npm ci`, test/build and start it, then compare its preview and assets against the working preview; record differences and any external requirements. Never claim that an unpushed or unverified result is backed up.

**Excluded from Git:** `.env`/`.env.local` and other secrets, `.data/` including SQLite and WAL files, browser storage and sessions, `node_modules`, `dist`, and QA/cache output. If any local-only database records or secrets matter, the owner must arrange a separate secure backup; they do not transfer through GitHub. `npm ci` recreates dependencies, and builds recreate `dist`. Configuration values and production data are not transferred by this repository.
