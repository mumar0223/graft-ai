---
inclusion: always
---

# Dashboard Design System

## Two-Panel Operations Cockpit

- The protected dashboard is an engineering telemetry and operations cockpit. Agent Studio is the dedicated conversational modernization surface; dashboard home, connect, import, and other operations views remain free of AI chat inputs.
- Use a two-panel shell: a fixed `w-[250px]` left sidebar and a flexible main content panel. Agent Studio may use the main panel for its conversation viewport plus a 280px frosted session-history rail.
- The dashboard layout must use a full-height Deep Obsidian surface with the sidebar and main panel sharing the viewport. Agent Studio and each child view own their local scroll containers.
- Do not add prompt inputs, chat transcripts, model badges, agent suggestion pills, or AI assistant controls to dashboard home, connect, import, or migration operations views. Agent Studio is the explicit dedicated exception.
- Do not restore `NEON CONNECTED` or `INNGEST RUNNING` status badges to the dashboard header.

## Left Navigation Sidebar

- `components/dashboard/dashboard-sidebar.tsx` owns the persistent left navigation and uses `w-[250px]`, `min-w-[250px]`, `max-w-[250px]`, `#0B070E` surface, and `#261829` right border.
- The brand header uses the glowing crimson icon, `GRAFT AI`, and `Modernization Ops` label.
- The `WORKSPACE` group contains `Dashboard` (`/dashboard`), `Agent Studio` (`/dashboard/agent-studio`), `Connect Repos` (`/dashboard/connect`), `Codebase Map` (`/dashboard/codebase-map`), `Nightly Automations` (`/dashboard/automations`), `Migration Studio` (`/dashboard/migration-studio`), and `Security Watch` (`/dashboard/vulnerabilities`).
- The `MANAGE` group contains `Profile` (`/dashboard/profile`) and `Settings` (`/dashboard/settings`).
- The bottom section contains a user card with avatar or initials, display name, email, and one-click sign out. Do not restore the removed Worker Engine status pill.
- Active navigation uses the current pathname and the existing crimson highlight treatment. Keep all sub-route links inside the protected route group even when their page implementations are added later.

## Dashboard Top Navbar

- `components/dashboard/dashboard-navbar.tsx` is exactly `h-16` / 64px, uses `#09060C` at 85% opacity, `backdrop-blur-xl`, and the `#261829` bottom border.
- The left side contains the command search field with placeholder `Search repositories, flagged symbols, PRs... ⌘K`.
- The right side contains the `NotificationPopover` bell and a GitHub connection state derived from the sanitized session snapshot. Disconnected users see a branded `Connect GitHub` link to `/dashboard/connect`; connected users see the emerald `{connectedReposCount} Repos Connected` pill linking to `/dashboard/connect` and a crimson `+ Connect Repo` action linking to `/dashboard/connect/import`. AST sweeps are triggered from repository rows in the cockpit, not from the navbar. Do not add an avatar circle or chip to this navbar.
- Keep the header operational and compact. Do not add AI model controls or infrastructure-status badges.

## Analytics Cockpit Content

- The global health header shows the user greeting, connected monorepo summary, and a health scorecard computed from real scan data, styled by `getHealthTier()` in `lib/ui/health-tier.ts`. `Pending First Scan` shows when no repository has a persisted score. Never hardcode a sample score.
- Every health badge uses the same tier, through `getHealthTier()` or `components/ui/health-pill.tsx` (`HealthPill`). Never color a health score green regardless of its value. Tiers: 90–100 Grade A · Alive, emerald, `HeartPulse`; 75–89 Grade B · A few ghosts, sky, `Ghost`; 60–74 Grade C · Haunted, amber, `Ghost`; 30–59 Needs Refactor · Danger, crimson `#FF2A5F`, `Siren`; 0–29 Critical · Dead code walking, rose, `Skull` (the only pulsing icon); no score Unscanned · Not dug up yet, grey, `CircleDashed`. The factual grade is the main label; the Kiroween line appears only under it on large surfaces (the Dashboard health box) and in the `title` tooltip. `Flame` stays the brand logo and is never a health icon.
- Render four telemetry cards: Connected Repositories (scanned, scheduled, On Push), Active Deprecations (patch ready, pending, resolved), Modernization Sweeps (passed, failed, pass rate), and Verified PRs (PR records, awaiting review).
- Below the cards, `DashboardOperationsPanels` renders Pipeline Run Timing (average full run plus per-stage average/slowest bars with a crimson Slowest tag), Sweep Outcomes & Triggers (PR Opened/Staged/Failed/Running bar, trigger chips, Stage 4 E2B vs Static AST verification counts), Awaiting Your Review (staged runs with crimson `See Code Diff` links), and Pull Requests Opened (source chips and recent PRs with safe GitHub links). They use the standard `rounded-2xl border-border/70 bg-card/75 backdrop-blur-xl` card surface.
- Render visual analytics: a 7/14-day Findings (flagged vs resolved), Sweeps (passed vs failed), and PRs chart grouped by the browser's local day, and a findings lifecycle breakdown labelled Pending, Patch Ready, and PR Opened.
- The repository table shows each repository's last run result (PR Opened, Staged, Failed, Running) linking to that run's pipeline page, and the next scheduled run.
- Render a Connected Repositories table with repository, branch, health score, flags, interactive nightly cron state, last sweep, and actions.
- Render a Discovered Deprecations audit table with repository and file, deprecated symbol and version, replacement, and PR status. A severity column is planned; `DeprecationFinding` has no severity field yet.
- Use Hyper Crimson tokens for active modernization state and emerald accents for verified, healthy, or ready state. Keep tables readable at full remaining viewport width.

## Responsive and Interaction Rules

- The main panel must consume all width remaining after the fixed sidebar. Do not constrain it to a three-column grid or reserve space for a right rail.
- Analytics grids may collapse responsively inside the main panel, but the shell remains sidebar plus main content.
- Dashboard actions must remain explicit operations: repository connection, repository import, AST sweep, cron toggle, migration review, activity inspection, profile, security, and settings.
- The Connect Repos view must show a cardless disconnected GitHub CTA directly on `#09060C`; its connected state must use full-width live repository rows, search, and crimson monitoring switches.
- The import view must use an inline back control adjacent to its heading, full-width search and repository cards, and no modal or dialog container.
- Preserve server-side `getVerifiedSession()` guards in both dashboard layout and page entry points. Do not render protected cockpit data for unauthenticated users.

## Repository Connection and Import Views

- Keep `/dashboard/connect` and `/dashboard/connect/import` as dedicated sub-pages under the persistent dashboard shell. Do not replace them with modals or dialogs.
- When GitHub is disconnected, render a glowing crimson GitHub icon and connection copy directly on the `#09060C` page background without a surrounding card.
- When GitHub is connected, render a full-width repository list, live search, clean header without divider clutter, and crimson monitoring switches with optimistic persistence.
- On the import view, place the inline `< back` control directly beside the heading. Make search and repository cards `w-full` inside the centered `w-full max-w-6xl mx-auto` content wrapper.
- Use real GitHub repository data and zero mock repository rows. Use `Import & Monitor` to create user-owned records with active scan defaults.
- Do not expose `githubAccessToken` to client session state, rendered HTML, or browser-visible API payloads even though server-side session hydration includes it for GitHub operations.

## Codebase Map Explorer

- `/dashboard/codebase-map` has two modes: repository intelligence grid without `?repo=`, and direct-background exploration canvas with `?repo=<id>`.
- Keep the map canvas on `#09060C` with a radial neon dotted grid, no breadcrumb bar, no wrapper card border, and full available height and width.
- Use floating top-left graph/file controls, a bottom-left collapsible legend, and a responsive repository footer. The footer uses `min-h-11 max-h-24 overflow-y-auto` and `flex-wrap`.
- The legend uses `Layers`, `Legend`, `max-h-48 overflow-y-auto`, and the six graph state definitions documented in the Repository Intelligence design.
- Status labels show real state, never fixed text. The map grid card and footer show the sweep state from `describeSweepState()` (Scheduled, On every push, Paused), GitHub's reported language or `—` (no TypeScript default and no framework guess), and "Sandbox-verified before push" for pull requests. No surface claims a fixed schedule time such as "Nightly at 02:00 UTC": each repository has its own schedule. The Settings E2B description names the real fixed checks (TypeScript parse and `node --check`, `py_compile`, `cargo check`, `go vet`) and states that the target's test suite is not run. Landing showcase mocks follow the same wording.
- The dedicated `AiChatSidebar` is the only dashboard surface allowed to contain AI chat input. It is 380px open, has an edge-sticking tab, an in-sidebar history sheet, and conditional `SwarmTabs` for concurrent sub-agents.
- Use `@ai-sdk/google-vertex` for the Vertex AI Archaeologist and keep `MarkdownRenderer` compatible with react-markdown v10 and React 19 hydration rules.

## 3D Constellation and Architecture Visual Tokens

### Sphere Nodes and Rings

- Standard Three.js sphere nodes use a radius of `r = 4–5px`.
- Community hub nodes use `r = 8px`.
- Deprecated nodes use `r = 6px` with Hyper Crimson Coral `#FC5C65` and an animated `RingGeometry` pulsating ring.
- AI-reviewed files use a separate crimson `#FF2A5F` animated ring. Keep node labels and selected-node focus readable against the transparent canvas.

### Semantic Community Palette

- API & Routes: Steel Blue `#5B8FF9`.
- Services & AI: Soft Lavender `#B794F4`.
- UI & Views: Leaf Green `#68D391`.
- Entry & Config: Amber `#F6E05E`.
- Data & Security: Cyan Teal `#4FD1C5`.
- AST Violations: Coral Red / Crimson `#FC5C65`.

### Canvas Overlay HUD Constraints

- The top-left category filter container must use `max-w-[calc(100%-240px)]` so filter pills never collide with top-right graph/file switcher controls.
- The selected-node inspector must be anchored at `absolute top-1/2 -translate-y-1/2 right-7 z-30 w-80`, leaving a dedicated margin for the AI Archaeologist sidebar collapse toggle.
- The bottom-left accordion title is exactly `Legend`. Do not rename it to `Galaxy Legend`.
- Preserve `#09060C` transparency, ambient crimson radial gradients, Three.js OrbitControls, and raycast hover/click behavior as the canonical map interaction language.

## Modernization Automation Console

- The automation overview uses filterable repository cards on the left and a sticky five-stage pipeline card on the right.
- The schedule view uses a searchable repository selector, armed switch, recurrence cadence controls, and exact hour/minute/second plus AM/PM pickers.
- The pipeline view is a full-page diagnostics cockpit with stage status, stage-specific duration, tool calls, logs, and live SSE updates. Keep the selected stage stable after a user click.
- Stage badges come from `components/dashboard/pipeline-stage-parts.tsx`: crimson RUNNING with a live server-anchored timer, emerald DONE, amber STAGED with a `FileDiff` icon, rose FAILED, and neutral PENDING. The diagnostics metric cards show Stage Duration, Stage Status, and either Verify Attempts (Stage 4, with E2B or Static AST mode) or the stage's Tool Calls count. No hardcoded retry or concurrency values.
- A staged Stage 5 shows a small crimson `See Code Diff` link on its row and a full-width `See Code Diff & Approve Push` button in the stage detail section, on both the automations card and the full pipeline page. An opened PR shows an emerald `View PR #N ↗` link.
- Spinning icons use `RotateCw` with `animate-spin` so the arrow turns in the direction it points. Do not pair `RotateCcw` with `animate-spin`.

## Loading Skeletons

- Skeletons live in `components/dashboard/pipeline-skeletons.tsx` and `components/vulnerabilities/security-watch-skeletons.tsx`. Each one reuses the real component's container classes (border, radius, background, padding, grid, and fixed heights such as the news card `aspect-[1.9/1]` image) so content fills in place without layout shift.
- Only text, icons, badges, and images become muted pulse blocks (`SkeletonBar`: `animate-pulse rounded bg-white/[0.06]`). Primary action shapes keep a faint crimson tint (`border-crimson/40 bg-crimson/20`). No new colors, spinners, or generic gray cards.
- The sidebar and 64px navbar stay visible; only the main panel shows the skeleton. When the real layout changes, update its skeleton in the same change.
- `components/dashboard/page-skeletons.tsx` also holds the Dashboard (overview banner with health box, live pipeline card, four telemetry cards, link tiles, operations panels, security card, charts), Profile (avatar and summary cards, personal information form, GitHub integration card), and Settings (header with Reset Defaults, three toggle cards) skeletons.
- `components/dashboard/page-skeletons.tsx` holds the Connect Repos, Codebase Map grid, Migration Studio, and code diff review skeletons. The review skeleton keeps the action bar on the canvas, the split-grid code box with `w-12` line gutters, and the 300px Changed Files explorer with its Repository/Branch footer. The Codebase Map loading screen reuses `GraphCanvasSkeleton` when opening `?repo=<id>`.
- Stage colors follow the existing Hyper Crimson/Deep Obsidian language, with emerald for completed/healthy states, crimson for active modernization, amber for warnings, and neutral slate for pending stages.
- `components/ui/custom-dropdown.tsx` must render menus through `createPortal` into `document.body`, position them from `getBoundingClientRect()` with fixed coordinates, flip above the trigger when needed, and use a high z-index so parent cards never stretch or clip the menu.
- Searchable dropdowns autofocus their inline search on open and filter labels/descriptions live. Non-searchable schedule pickers must remain compact option selectors.
- Dropdown menus must close on outside mousedown, Escape, scroll reposition, resize reposition, option selection, and unmount. Use a bounded scroll region and preserve the existing Hyper Crimson focus treatment.

## Migration Studio and PR Diff Visual System

- The Migration Studio overview uses a split cockpit: searchable repository cards on the left and a sticky verification/receipt card on the right. Use `max-w-7xl` centered content on the Deep Obsidian canvas.
- The review studio is full-height with no bottom page footer. Place the action bar directly on `#09060C`, then a main code editor and corner-attached Changed Files explorer.
- Use a single shared `flex-1 overflow-y-auto` code container with a two-column grid for Split mode. Unified mode must reuse the same line model. Do not synchronize two independent scroll containers with JavaScript.
- Keep syntax colors readable on GitHub Dark/VS Code Dark+: property keys sky blue, strings emerald, keywords purple, built-in types teal, booleans/numbers amber, functions blue, comments italic slate, and punctuation zinc.
- Deleted gutter marks use rose `-`; added gutter marks use emerald `+`. Search matches use amber background with black text without overriding syntax token colors.
- The Changed Files explorer is a 300px collapsible corner sidebar with crimson folder/file icons, single-line truncated file rows, `+N -N` badges, selected crimson glow, nested overflow-x/y, and only Repository/Branch in its footer.
- Use a glowing crimson `Approve & Push to GitHub ↗` action and switch to emerald `View GitHub PR ↗` after a successful push. Completion and failure toasts must link to review or diagnostics.
- Notification popovers use the existing bell and Hyper Crimson surfaces. Refresh only on mount or the `graft:fetch-notifications` event; never poll on an interval.

## Profile, Settings, and Command Search Views

- `/dashboard/profile` uses the standard protected cockpit with profile identity fields, read-only email/GitHub identity, editable display name and bio, circular avatar crop/upload, repository/finding/sweep telemetry, Modernization Lead badge, and GitHub OAuth status.
- `/dashboard/settings` uses `pb-8` content breathing room, a Reset Defaults action, floating feedback toast, and three persistent sandbox controls: `isolatedContainer`, `autoOpenPRs`, and `strictInvariants`, with `strictTypeScript` accepted only as a compatibility alias. Cosmetic theme/color fields are retired. Sync changes to `/api/user/settings` after a 600ms debounce.
- The dashboard navbar command search opens `CommandSearchDialog` through click or `Cmd/Ctrl+K`, searches repositories, deprecation findings, and quick navigation through `/api/search`, and closes with Escape or backdrop click.
- UploadThing profile images use a circular crop workflow and CDN URL persistence. The upload control must preserve the dark-only cockpit and crimson focus treatment.

## Permanent Dark Theme and Layout Rhythm

- The application is permanently dark. Use `html { color-scheme: dark; }`, `bg-[#09060C]`, `text-[#F8FAFC]`, and the Hyper Crimson `#FF2A5F` accent. Do not restore `next-themes`, light mode, theme scripts, or accent-palette switchers.
- Keep the global slim crimson scrollbar: `scrollbar-width: thin`, `scrollbar-color: rgba(255, 42, 95, 0.3) transparent`, six-pixel WebKit tracks/thumbs, and transparent tracks.
- Standardize dashboard content breathing room with `pb-8` / 32px bottom padding. Do not add artificial spacer blocks or page-level footers that create unnecessary scrolling.
- Preserve the 3D graph dotted overlay `radial-gradient(#261829 1.2px, transparent 1.2px)` with `background-size: 100% 100%, 28px 28px`.

Permanent dark mode is mandatory across the cockpit; there is no light-mode or accent-switcher UI.

## Agent Studio Design System

- Treat `/dashboard/agent-studio` as the conversational modernization studio. Preserve the parent 250px `DashboardSidebar` and 64px `DashboardNavbar`, and require `h-full min-h-0` on the viewport container to prevent navbar tucking.
- Use `bg-transparent` for `AgentStudioView` so the cockpit's ambient crimson aura shines through. The session history rail is 280px with `bg-background/65 backdrop-blur-2xl backdrop-saturate-150 border-l border-border`.
- Keep the chat viewport local: use `scrollViewportRef.current.scrollTo(...)` and synchronous `useLayoutEffect` scroll locks. Never use document-level `scrollIntoView()` for Agent Studio message positioning.
- Render a centered floating Scroll to bottom button above the input with `absolute -top-11 left-1/2 -translate-x-1/2` when the user is more than 180px from the bottom.
- Keep `StudioInput` typeable at all times. Disable only the send action while streaming, preserve Shift+Enter newlines, and keep the textarea auto-growing.
- Render stream failures as an in-chat dark-rose card using `border-rose-900/60 bg-rose-950/20 text-rose-200` with an in-place frosted Retry action that restarts the same conversation bubble. The card appears only when nothing was saved for the turn; a saved turn is shown instead.
- When an Agent Studio connection drops mid-stream, the partial answer stays in place and the same dark-rose box appears below it without a button: a spinning `RotateCw`, "Connection lost. The server is still finishing this answer.", and a monospace status line ("Checking for the saved answer in 5s · check 2 of 6", or "Checking for the saved answer… · check N of 6" during a check). The Copy and Read Aloud bar stays hidden. When the saved turn arrives the box disappears and the bubble completes in place. When no check finds it, the box below the partial answer reads "The saved answer didn't arrive. You can retry, or reload later." with the Retry button.
- Use `InChatRepoSelector` as an inline searchable CustomDropdown with health telemetry and locked default `main` branch. Tool confirmations update the existing assistant message instead of adding a user bubble.
- `StudioHistorySidebar` supports frosted session history, pinned/recent groups, search, rename, pin, delete, new session, and collapse. `SwarmTabs` shows live sub-agent tabs and the Lead Architect briefing below them. `ThinkingAccordion` contains tool calls only and stays hidden when there are none.

## Agent Studio Refinements

- A pending InChatRepoSelector is full width. After confirmation, replace it with a full-width `Target Repository Selected` detail card containing repository, locked `main` branch, health, deprecation, and outdated-dependency telemetry. Persist the submitted state so reloads never restore the ask card.
- SwarmTabs is cardless: render Markdown directly on the chat canvas, mount only non-empty tabs, cap at ten tabs, preserve first-to-stream order, and show pills only when at least two tabs are active. Calling tabs show a Loader2 spinner and no LIVE text. Include the Codebase Architecture tab icon and diagnostics.
- Tighten tab/document rhythm with `space-y-2`, `py-0.5`, and first-heading margin overrides. Keep the Lead Architect briefing below the active tab content.
- Mermaid loading, rendered, and source/error views share `my-3 h-[320px] w-full rounded-xl border border-[#28192D] bg-[#0E0812]`. Use Diagram/Source toggle and Copy action without layout shift.
- ThinkingAccordion shows a shimmering `Thinking... (01s)` state before tool calls arrive, hides after completion when no tools exist, and expands only tool action rows. Completed assistant turns expose Copy and Read Aloud actions.
- Keep the sticky Agent Studio input on a transparent-to-background gradient without backdrop blur. The collapsed history rail is a rounded-full pill containing New Studio Session and Open History actions.
- NotificationPopover clear and dismiss controls remove items from the popover only. Persist `graft_popover_cleared_at` and `graft_popover_dismissed_ids` locally, fetch up to 20 rows, filter locally, and display the top five without deleting PostgreSQL history.
- SwarmTabs renders a maximum of ten content-bearing tabs.

## Grounded AI Rendering and Code Inspection

- Render code blocks through Shiki Core with `createJavaScriptRegexEngine`, Tokyo Night, lazy language/alias loading, and a bounded 250-entry line cache. Preserve `select-text` on assistant messages and code blocks.
- Use shared `CopyMessageButton` and `SpeakMessageButton` for Agent Studio and Sidebar Archaeologist assistant actions. Speech synthesis must strip Markdown and cancel on unmount.
- The 3D graph and Codebase File Tree use normalized `ToolCallItem.files` and `isFilePathMatch` to highlight multiple inspected files. Graph nodes/edges not connected to inspected/selected paths dim; inspected nodes glow crimson; reviewed tree folders auto-expand and files show AI Inspecting badges.
- Grounded sub-agent output must cite only retrieved repository paths/symbols/packages and use clean GFM, Shiki code blocks, and quoted Mermaid labels.
- Use the shared `CopyMessageButton` and `SpeakMessageButton`, `createTabStreamer`, `codebase_doctor` tab, and explicit-only `push_to_github_pr` presentation. Syntax-highlighted Markdown uses Shiki Core Tokyo Night with selectable text.

## Security Watch News and Feedback Surfaces

- `FloatingToast` is fixed at `bottom-6 right-6 z-50` with `max-w-md`, rounded Deep Obsidian surfaces, and severity palettes: emerald for SUCCESS, rose for ERROR, and Hyper Crimson for INFO. It overlays content without reserving layout space and supports concise action links plus dismiss.
- Chart hover never shows Recharts' default #ccc cursor. Every Recharts tooltip uses `CHART_TOOLTIP_STYLE` from `lib/ui/chart-styles.ts` (frosted `rgba(20,13,24,0.82)` with `backdrop-filter: blur(12px)` and a crimson hairline border); bar charts use `BAR_CHART_CURSOR` (faint crimson fill, crimson outline) and line/area charts use `LINE_CHART_CURSOR` (dashed crimson guide).
- Do not render operation errors or save confirmations as inline banners above page content. Migration Studio push errors, pipeline completion/error feedback, schedule saves, and login/signup errors all use `FloatingToast`. Success uses the emerald SUCCESS palette and failure the rose ERROR palette; never show an error with a success icon.
- Security Watch uses a dedicated live-news marquee for `NEWS` cards and keeps release/security advisories in package detail and AI card sections. The marquee caps at ten articles, scrolls continuously right-to-left, and pauses on hover. News cards use safe external links and image fallbacks without displaying raw provider payloads.
- AI `news-cards` blocks render separate carousels for up to five NEWS and five RELEASE_ADVISORY cards. Invalid JSON or unsafe links are omitted without changing the surrounding Markdown layout.
- News card imagery follows the visual cascade of high-resolution OG/Twitter cover, crisp thumbnail with ambient blurred framing, then an Obsidian/Crimson editorial badge. Google CDN thumbnails may use the normalized `=s600` variant; low-resolution sources must never be stretched as full-bleed covers.

## Sidebar AI Input Overlay

- The Sidebar Archaeologist input is an absolute overlay at `bottom-3 left-3 right-3 z-20`. It remains visually attached to the sidebar edge while graph/file content keeps its original dimensions. Use a local scroll viewport and preserve the crimson focus treatment; do not insert the composer into normal canvas flow.
- The overlay is distinct from dashboard operations views. Dashboard home, connect, import, automation, migration, and Security Watch surfaces must not gain chat inputs or assistant controls.

## Developer-Native Iconography

- Remove generic consumer-AI `Sparkles` and magic-wand imagery from the operations cockpit. Use `Bot` for Agent Studio and chat sessions, `Workflow` for autonomous modernization and swarm badges, `Cpu` for Migration Studio, `FolderGit2` for Codebase Map, and `Clock` for Nightly Automations.
- Icon swaps must preserve the existing label, route, active state, hover treatment, accessibility label, and dark/crimson visual system. Do not use iconography to imply an operation that the underlying route does not perform.

## Session History Sidebar Background Activity Indicator

- `components/agent-studio/studio-history-sidebar.tsx` shows real-time execution state for every background chat.
- An active background session displays a rotating crimson loader on the right side of its row using `w-3.5 h-3.5`, a two-pixel crimson border, a transparent top border, rounded geometry, and `animate-spin`.
- Hovering an active row swaps the loader for Pin, Rename, and Delete controls without interrupting its stream.

## Kiroween Haunted Layer and Ghost Cursor

- `components/haunted/haunted-backdrop.tsx` (`HauntedBackdrop`) is a decorative add-on layer, never a layout change. It renders only after mount, as a `fixed inset-0 z-0 pointer-events-none` layer marked `aria-hidden`, behind page content (content stays `relative z-10`). Sprites are inline SVG from `components/haunted/haunted-sprites.tsx` (`GhostSprite`, `BatSprite`), with no image requests and no CSS filters.
- Variants: `landing`: slow upward-drifting ghosts, a bat flock every 25–40 s, fog, and a ghost peeking from the bottom edge. `dashboard`: 2–3 ghosts at 6–9% opacity, fog, and one bat flock per tab session. `auth`: two hovering ghosts, a walking ghost that stops to dance, and one bat flock. The dashboard layer is skipped on `/dashboard/codebase-map`, `/dashboard/agent-studio`, and `/dashboard/migration-studio/review`, where people use a 3D canvas or read code.
- `components/haunted/auth-haunt.tsx` (`AuthHaunt`) adds the sign-in scares inside the auth card wrapper. Every time the login or signup page opens: a welcome fly-by, then a ghost rises from behind the card with a random line (login: "Welcome back, mortal…", "Your code missed you…", "The dead deps await…"; signup: its own set). While the page is open: one ghost at a time peeks from a random card edge every 8–15 s, never the same edge twice in a row, at a random point (20–80%) along it. Top is curious with darting eyes and a wave; bottom hangs upside down and swings; left leans in toward the form; right gives a quick wink. Narrow screens (<640px) use only top and bottom. A focused password field brings out a shy ghost covering its eyes with two mitten hands (stubby arms, three finger bumps) in the ghost cursor's palette (white `#F8FAFC`, thin crimson `#FF2A5F` outline), until the field blurs. Every 2.8 s the whole right arm and hand swing up from the shoulder (`haunt-peekaboo`, a rotation around the shoulder point) so one eye peeks out; moving the arm with the hand keeps the hand attached. A bat drops into the card's top-right corner padding every 18–30 s, hangs, and flies off. Peek ghosts sit behind the card (z-0) and only emerge past its edges; only the bubble and the corner bat sit in front, inside empty padding. Timers skip while the tab is hidden. A `BOO!` jumpscare (`triggerBoo()`, `graft:boo` event) plays once per page load when credentials are rejected. It never fires for database outages, has no sound, and never replaces the `FloatingToast` that explains the error.
- Animations use only `transform` and `opacity` keyframes in `app/globals.css` (`haunt-*` classes). Under `prefers-reduced-motion: reduce`, `.haunt-layer` and `.haunt-overlay` are hidden entirely.
- The default cursor is a CSS ghost (`public/cursors/ghost.svg`, hotspot 3 2), with a pointing ghost on links and buttons (`ghost-pointer.svg`) and a squished ghost while pressed (`ghost-click.svg`). It is pure CSS with no JavaScript cursor follower. Text fields use a ghost I-beam (`ghost-text.svg`, hotspot 16 16, centered for precise selection), disabled controls a ghost arrow with a red crossed circle (`ghost-blocked.svg`), the 3D graph canvas and Recharts surfaces the ghost arrow, and dragging the graph the pressed ghost. Only zoom-in previews keep the system cursor. Every rule keeps a system fallback (`auto`, `pointer`, `text`, `not-allowed`).
- `FloatingToast` renders through a portal into `document.body`, because a parent with `backdrop-filter` (the frosted auth card) becomes the containing block for `position: fixed` and would pull the toast inside it.
- The landing footer bar is frosted: `bg-gradient-to-b from-[#07040A]/30 via-[#07040A]/75 to-[#07040A] backdrop-blur-xl` with a crimson hairline top border, and it reaches the bottom of the page (no bottom padding on `<main>`).

## App-Wide Crimson Scrollbar Tokens

- Horizontal and vertical scroll containers in `SwarmTabs` and `ThinkingAccordion` use the Graft Crimson thumb `#FF2A5F`.
- The thumb uses `[&::-webkit-scrollbar-thumb]:bg-crimson/50` with a hover state of `hover:[&::-webkit-scrollbar-thumb]:bg-crimson`.
- The track remains transparent through `[&::-webkit-scrollbar-track]:bg-transparent`. Zinc, gray, and default browser scrollbar colors are not used on dark chat surfaces.

## Chat and Typography Formatting

- User message bubbles align right with `max-w-[85%]`, `rounded-2xl rounded-tr-sm`, `bg-[#1F0E20]`, `border-[#FF2A5F]/40`, `px-3.5 py-2`, `text-xs`, `leading-relaxed`, `select-text`, `break-words`, and `[overflow-wrap:anywhere]`.
- When a user message contains tables or box-drawing characters matching `/[┌┐└┘├┤┬┴┼─│]|\+[+-=]+\+/`, route the content through `MarkdownRenderer`. Normal text uses `whitespace-pre-wrap break-words`; user bubbles do not create internal horizontal scrollbars.
- Assistant messages remain one continuous turn using `ThinkingAccordion` and `SwarmTabs`. Tables render as responsive HTML with `border-[#28192D]`, `bg-[#140D18]`, crimson accents, and monospace uppercase column headers.
- Mermaid diagrams use a hidden fixed `1600px × 1200px` offscreen stage, `theme: "base"`, FIFO rendering, and a safe fallback pass. A `0px` measuring host is not permitted.
- Graft AI brand assets replace default Next.js/Vercel favicon assets across `public/logo.png`, `public/og-image.png`, `public/logo.svg`, `public/site.webmanifest`, `app/icon.png`, `app/apple-icon.png`, and favicon metadata. Use the Deep Obsidian `#09060C` base with dark-rose accents `#FF2A5F`, `#F43F5E`, and `#1F0E20`; remove the animated red ping dot from Flame logo marks while preserving the static icon.

## Landing Showcase Architecture & Uniform Constraints

- The public landing page uses one flagship Agent Studio hero, four alternating capability showcase cards, and one upgraded CTA/footer surface. The redundant before/after ModernizationSlider is not rendered in the active page flow.
- All four capability showcase cards use a strict outer height of `h-[580px]`. Each card owns its internal overflow with `overflow-y-auto scrollbar-thin`; content must not expand the page vertically or change the height of neighboring cards.
- The Codebase Map showcase uses the seven-column layout with a proportionally balanced right sidebar of `w-[38%] min-w-[250px]`. The 3D WebGL architecture graph receives the remaining approximately 62% of the card width.
- The alternating card anchors use `scroll-mt-28` and map to `#architecture`, `#security`, `#codemods`, and `#pipeline`. The Security Watch card routes to the canonical `/dashboard/vulnerabilities` page.
- The CTA surface uses the glass/crimson treatment and includes four trust badges: `Real AST Code Scanning`, `Isolated E2B Micro-VM Gate`, `Verified File = Pushed File`, and `Human Approval by Default`. Every badge must describe behavior the code actually performs; change the badge when the behavior changes. "by Default" reflects that Stage 5 and webhook remediation open PRs without a click when a user turns `autoOpenPRs` on. `components/navigation/landing-footer.tsx` provides the multi-column dark footer with live five-stage engine status, smooth-scroll capability links, platform links, and Kiroween 2026 attribution.
- Showcase and footer copy remains strictly left-aligned where the card presents workspace or sidebar text. Agent Studio showcase actions must not add redundant Copy or Read Aloud controls to the autonomous loop presentation.

## PR Approval Card and Saved Schedule State

- `components/ai/pr-confirmation-card.tsx` is shared by Agent Studio and the Sidebar Archaeologist (`compact`). It uses the repo-selector card surface (`border-[#2D1B33] bg-[#140C1A]/90`, rounded-2xl), a `ShieldCheck` or `GitPullRequest` header icon, and a repository/base-branch chip.
- Pending cards list packages (current → target, severity) or files (new/modified, size), state that nothing is written until approval, and show a crimson `Approve & Open PR` button plus a neutral `Cancel`. Buttons lock on the first click and show a spinner while processing.
- Answered cards show only a receipt: emerald for an opened PR with a `View PR #N` link, neutral for declined, amber for no longer needed or outdated, and rose for failed. ThinkingAccordion shimmers only for a pending repo selector, never for a pending PR card.
- The automation schedule view shows the server's saved state below the calculated preview: the next run in local time, or `Sweeps on every push to the default branch` for "On Push" repositories. Time pickers default to 12:00:00 AM, matching the connect-time default.

## Automation "Last Run" Line

- Repository cards on `/dashboard/automations` show the line under the `ARMED & ACTIVE` and Health badges. The pipeline page shows it in the repository identity card under the branch and language row.
- Format: crimson `History` icon, `Last run`, local start time, `·` age (`just now`, `3h ago`), `·` trigger label, then a status chip: crimson Running, emerald PR Opened, amber Staged, rose Failed. Text uses `text-[10.5px] font-mono text-muted-foreground`.
- The line links to `/dashboard/automations/pipeline?repo=<id>&job=<id>` and stops click propagation inside selectable cards. A repository with no runs shows no line.
- The local time shows a fixed-width `animate-pulse rounded bg-white/[0.06]` placeholder until mount. The automations and pipeline skeletons include a matching `h-3.5 w-72` bar.
