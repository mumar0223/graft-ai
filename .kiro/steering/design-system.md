---
inclusion: always
---

# Dashboard Design System

## Two-Panel Operations Cockpit

- The protected dashboard is an engineering telemetry and operations cockpit, not an AI chat surface.
- Use a two-panel shell: a fixed `w-[250px]` left sidebar and a flexible main content panel. Do not add a right sidebar or third dashboard column.
- The dashboard layout must use a full-height Deep Obsidian surface with the sidebar and main panel sharing the viewport. The main panel owns the scrollable analytics content.
- Do not add prompt inputs, chat transcripts, model badges, agent suggestion pills, or AI assistant controls to the dashboard.
- Do not restore `NEON CONNECTED` or `INNGEST RUNNING` status badges to the dashboard header.

## Left Navigation Sidebar

- `components/dashboard/dashboard-sidebar.tsx` owns the persistent left navigation and uses `w-[250px]`, `min-w-[250px]`, `max-w-[250px]`, `#0B070E` surface, and `#261829` right border.
- The brand header uses the glowing crimson icon, `GRAFT AI`, and `Modernization Ops` label.
- The `WORKSPACE` group contains `Dashboard` (`/dashboard`), `Connect Repos` (`/dashboard/connect`), `Codebase Map` (`/dashboard/map`), `Nightly Automations` (`/dashboard/automations`), `Migration Studio` (`/dashboard/migrations`), and `Activity Logs` (`/dashboard/activity`).
- The `MANAGE` group contains `Profile` (`/dashboard/profile`), `Security & Tokens` (`/dashboard/security`), and `Settings` (`/dashboard/settings`).
- The bottom section contains the pulsing emerald `● Worker Engine: Ready` indicator and a user card with avatar or initials, display name, email, and one-click sign out.
- Active navigation uses the current pathname and the existing crimson highlight treatment. Keep all sub-route links inside the protected route group even when their page implementations are added later.

## Dashboard Top Navbar

- `components/dashboard/dashboard-navbar.tsx` is exactly `h-16` / 64px, uses `#09060C` at 85% opacity, `backdrop-blur-xl`, and the `#261829` bottom border.
- The left side contains the command search field with placeholder `Search repositories, flagged symbols, PRs... ⌘K`.
- The right side contains the emerald `3 Repos Connected` telemetry badge, crimson `+ Run AST Sweep` action, and authenticated user avatar chip.
- Keep the header operational and compact. Do not add AI model controls or infrastructure-status badges.

## Analytics Cockpit Content

- The global health header shows the user greeting, connected monorepo summary, and the `96% Grade A` health scorecard.
- Render four telemetry cards: Connected Repositories, Active Deprecations, Nightly Sweeps, and Verified PRs.
- Render visual analytics: a 7-Day flagged-versus-resolved bar chart and a deprecation distribution breakdown.
- Render a Connected Repositories table with repository, branch, health score, flags, interactive nightly cron state, last sweep, and actions.
- Render a Discovered Deprecations audit table with file and line, deprecated syntax, modern target, severity, and PR status.
- Use Hyper Crimson tokens for active modernization state and emerald accents for verified, healthy, or ready state. Keep tables readable at full remaining viewport width.

## Responsive and Interaction Rules

- The main panel must consume all width remaining after the fixed sidebar. Do not constrain it to a three-column grid or reserve space for a right rail.
- Analytics grids may collapse responsively inside the main panel, but the shell remains sidebar plus main content.
- Dashboard actions must remain explicit operations: repository connection, AST sweep, cron toggle, migration review, activity inspection, profile, security, and settings.
- Preserve server-side `getVerifiedSession()` guards in both dashboard layout and page entry points. Do not render protected cockpit data for unauthenticated users.
