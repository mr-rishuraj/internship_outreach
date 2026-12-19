# Progress Log

Overview of every session. Detailed reports are appended below the table after each session. Plan: see `docs/STAGES.md`.

| Session | Name | Status |
|---|---|---|
| 1.1 | Scaffold and design system | DONE (review pending) |
| 1.2 | Application shell and routing | DONE (browser check pending) |
| 1.3 | Core pages with placeholder data | Not started |
| 1.4 | Outreach, pipeline, dashboard, resumes, profile, settings UI | Not started |
| 2.1 | Server foundation | Not started |
| 2.2 | Authentication | Not started |
| 2.3 | Profile and resumes | Not started |
| 2.4 | Companies and contacts | Not started |
| 2.5 | Jobs, bookmarks, CSV import, matching | Not started |
| 3.1 | Gmail connection | Not started |
| 3.2 | Templates and AI draft generation | Not started |
| 3.3 | Sending email | Not started |
| 3.4 | LinkedIn DM drafts and timeline | Not started |
| 4.1 | Reply sync and message history | Not started |
| 4.2 | Pipeline (CRM) | Not started |
| 4.3 | Dashboard and activity | Not started |
| 5.1 | Automated tests | Not started |
| 5.2 | Security review and hardening | Not started |
| 5.3 | Deployment | Not started |

---

<!-- Session reports are appended below this line, newest last. -->

## Session 1.1 — Scaffold and design system

Status: DONE (build and lint pass; visual review in a browser still pending from you)

### Done
- `client/` scaffolded with Vite 8, React 19, TypeScript (strict), oxlint.
- Tailwind CSS v4 wired through `@tailwindcss/vite`.
- Design tokens in `client/src/index.css`: semantic colours (surface, text, border, accent, success/warning/danger/info), light on `:root`, dark under `.dark`. Exposed as Tailwind utilities via `@theme inline`.
- Base primitives in `client/src/components/ui/`: Button, Input, Textarea, Select, Field (label + hint + error), Card, Badge, Dialog (native `<dialog>`), Tooltip, EmptyState, Skeleton.
- `cn()` class helper in `client/src/utils/cn.ts`.
- Dev-only design page at `client/src/pages/DesignPage.tsx`, currently rendered by `App.tsx` (no router yet; Session 1.2 replaces it).
- Pipeline status list and label map in `client/src/features/pipeline/statusBadge.ts`.

### Verified
- `npm run build` (tsc -b + vite build) passes.
- `npx oxlint` exits 0.
- Compiled CSS contains the semantic tokens and the `.dark` variant.
- Not yet checked in a real browser.

### Still required in this session
- Browser check of light and dark themes on desktop and a 360 px width.

### Still required for the stage
- Routing and shell (1.2), placeholder data (1.3), remaining pages (1.4).
- Remove the `/design` route before deployment.

### Your action items
- Run `npm run dev` in `client/` and open the page; switch themes; report anything that looks wrong.
- **Your part:** implement `statusBadgeVariant` in `client/src/features/pipeline/statusBadge.ts`. It currently returns `neutral` for every status (marked TODO).

### Code to read
- `client/src/index.css` — the token table (light and dark) and the `@theme inline` mapping. Change colours here only.
- `client/src/components/ui/Field.tsx` — `controlBase` string, shared by all form controls.
- `client/src/components/ui/Dialog.tsx` — how the native `<dialog>` is synced with the `open` prop.
- `client/src/components/ui/Button.tsx` — variant and size maps.
- `client/src/features/pipeline/statusBadge.ts` — your TODO.

### Questions / decisions needed
- Do you want Inter (or another font) instead of the system font stack? Adding it means a font file or a web-font dependency, so I did not add it.
- Confirm the palette (indigo accent, stone neutrals) before 1.2.


## Session 1.2 — Application shell and routing

Status: DONE (build and lint pass; browser check pending from you)

### Done
- React Router (`react-router` 8) installed. Routes defined in `client/src/app/router.tsx`.
- Routes: `/login`, `/design` (outside the shell), and inside the shell: `/`, `/jobs`, `/jobs/:jobId`, `/companies`, `/companies/:companyId`, `/pipeline`, `/outreach`, `/resumes`, `/profile`, `/settings`, plus a 404 page.
- `AppShell` (`client/src/app/AppShell.tsx`): collapsible sidebar on desktop (state remembered in localStorage), drawer on mobile, top bar with search field, theme toggle, "Skip to content" link.
- `/` focuses the search field (ignored while typing in a field). Escape closes the mobile drawer.
- Navigation list in one place: `client/src/app/navigation.ts`.
- Theme: `ThemeProvider` (`client/src/app/ThemeProvider.tsx`) with three choices (light, dark, system), stored in localStorage. Context in `ThemeContext.ts`. Hook in `useTheme.ts`.
- `index.html` sets the theme before first paint (no flash).
- Route error page and 404 page. Route-level error boundary via `errorElement`.
- All feature pages are placeholders (`client/src/pages/placeholders.tsx`) using `PagePlaceholder`.
- `LoginPage` renders a disabled Google button (wired in 2.2).
- `App.tsx` removed; `main.tsx` renders the provider and router.

### Verified
- `npm run build` passes (strict TypeScript).
- `npx oxlint` exits 0 with no warnings.
- Not yet checked in a browser.

### Still required in this session
- Browser check: sidebar collapse, mobile drawer at 360 px, `/` shortcut, theme toggle and reload persistence, each route renders.

### Still required for the stage
- Placeholder content for Jobs and Companies (1.3); Dashboard, Pipeline, Outreach, Resumes, Profile, Settings (1.4).
- Route guard (2.2).

### Your action items
- Browser check as above. Report anything broken.
- Review `client/src/app/useTheme.ts`. The plan listed this hook as your part; I wrote it so the theme toggle works now. Rewrite it yourself if you want to practise, and tell me.

### Code to read
- `client/src/app/router.tsx` — every route in one list.
- `client/src/app/AppShell.tsx` — layout, drawer, keyboard shortcut (`useEffect` on `keydown`).
- `client/src/app/ThemeProvider.tsx` — how preference and OS setting become one `resolvedTheme`, and how the `dark` class is applied.
- `client/src/app/SidebarNav.tsx` — `NavLink` with active styling.
- `client/src/components/icons/Icon.tsx` — icon set; add icons here.

### Questions / decisions needed
- None blocking.
