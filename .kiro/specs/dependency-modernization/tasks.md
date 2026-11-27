# Implementation Plan

## Overview

Implementation plan for dependency and security modernization: multi-ecosystem manifest auditing, OSV-backed Security Watch, remediation pull requests behind the pre-push gate, and webhook-triggered audits. Checked tasks are built; unchecked tasks are the roadmap.

## Tasks

- [x] 1. Implement the user-owned finding model.
  - [x] 1.1 Relate `DeprecationFinding` to `User`, `Repository`, and optional `ScanJob`.
  - [x] 1.2 Persist `originalCode`, `proposedCode`, source location, replacement, and status fields.
- [ ] 2. Define the modernization scanner boundary.
  - [ ] 2.1 Cover Pages Router, React 19, Next.js 16, and Prisma 7 rule families. (React `ReactDOM.render`, Next.js `next/router` in `app/`, and Node `new Buffer()` are built in `lib/ast/source-scanner.ts`; Pages Router data APIs and Prisma 7 are still open.)
  - [ ] 2.2 Define severity, source evidence, and finding reconciliation fields. (Source evidence and one-open-finding reconciliation are built; there is no severity field yet.)
- [x] 3. Register the Inngest deprecation-scan workflow.
  - [x] 3.1 Register `scanAstDeprecations` with bounded concurrency. (Retired: Stage 2 of the pipeline now persists findings.)
  - [x] 3.2 Persist user-related findings. (Stage 2 now writes `outdatedDepsCount` and `deprecatedApisCount` on every run. Found by spec-auditor.)
  - [x] 3.3 Keep `originalCode` and `proposedCode` available for migration review.
- [x] 4. Implement the focused modernization-facing landing UI baseline.
  - [x] 4.1 Ship the flagship Agent Studio hero and four alternating capability showcases.
  - [x] 4.2 Ship the upgraded CTA/footer with trust badges, live engine status, and canonical capability links.
- [ ] 5. Implement the custom Babel visitor.
  - [ ] 5.1 Detect Pages Router and React 19 patterns through AST traversal. (React 18+ `ReactDOM.render` is detected with the TypeScript compiler AST; a Babel visitor and Pages Router rules are not built.)
  - [x] 5.2 Preserve source evidence and source locations. (Each rule hit stores its file, line, and matched node text.)
- [ ] 6. Implement TypeScript Compiler API visitors.
  - [x] 6.1 Detect Next.js navigation misuse: `next/router` imported inside the App Router.
  - [ ] 6.2 Detect Prisma 7 schema and client syntax.
- [ ] 7. Implement dependency resolution and regression coverage.
  - [ ] 7.1 Normalize manifest and lockfile versions. (package.json constraints are normalized by `nextVersionSpec()`; lockfiles are not read.)
  - [ ] 7.2 Report conflicts without speculative resolution. (package.json constraints that are not a plain version are skipped and listed for review. Security Watch package.json edits now use `updatePackageJsonVersions()`. Open: Stage 2 still saves a guessed proposal for non-npm manifests, and the Security Watch fix edits requirements.txt, go.mod, and TOML by line-level regex. Found by spec-auditor.)
  - [x] 7.3 Test unchanged, unsupported, ambiguous, and valid syntax. (`tests/source-scanner.test.ts`, `tests/manifest-edit.test.ts`, and fast-check properties in `tests/properties.test.ts`.)
  - [ ] 7.4 Test deterministic evidence hashes and finding reconciliation. (Findings carry no source hash yet.)

- [x] 8. Record runtime and session-aware review enhancements.
  - [x] 8.1 Hydrate the landing navbar and modernization CTAs through `useSession()`.
  - [x] 8.2 Revalidate client authentication on mount and window focus.
  - [x] 8.3 Document the Neon SSL pool lifecycle and idle-error guard.
  - [x] 8.4 Document P1000 auth API handling without exposing credentials.

- [x] 9. Implement the deprecation analytics cockpit.
  - [x] 9.1 Add the four modernization telemetry cards.
  - [x] 9.2 Add the seven-day flagged-versus-resolved chart and stack distribution breakdown.
  - [x] 9.3 Add the discovered deprecations audit table with modern targets and PR status. (Severity is open; see 2.2.)
  - [x] 9.4 Remove AI assistant and infrastructure-status badge surfaces from the dashboard.

- [x] 10. Implement the multi-ecosystem dependency sentinel.
  - [x] 10.1 Detect package.json, requirements.txt, pyproject.toml, Cargo.toml, and go.mod manifests.
  - [x] 10.2 Parse package.json, requirements.txt, Poetry tables, simple Cargo entries, and go.mod. (Open: PEP 621 dependency arrays, Cargo inline tables, and Go module proxy path escaping. Found by spec-auditor.)
  - [x] 10.3 Audit npm, PyPI, crates.io, and Go Proxy registries in concurrent batches of 15.
  - [x] 10.4 Classify major, minor, patch, and current drift plus deprecation/yank notices.
  - [x] 10.5 Persist real audit duration, logs, tool calls, and drift counts for the pipeline.

- [x] 11. Implement the modernization automation presentation layer.
  - [x] 11.1 Add filterable repository cards and sticky five-stage pipeline overview.
  - [x] 11.2 Add searchable repository scheduling with recurrence and exact time controls.
  - [x] 11.3 Add the full pipeline diagnostics view with stage logs and tool calls.
  - [x] 11.4 Add CustomDropdown portal positioning, search, focus, flip-up, and cleanup behavior.

- [x] 12. Implement Security Watch vulnerability intelligence.
  - [x] 12.1 Add the user-owned one-to-one `VulnerabilityReport` persistence model.
  - [x] 12.2 Add OSV.dev batch/detail queries and live registry version resolution.
  - [x] 12.3 Add severity normalization, risk scoring, safe upgrade/downgrade/keep actions, and advisory news.
  - [x] 12.4 Add grounded code-impact analysis with CODE_UPDATE_REQUIRED and LEAVE_CODE_AS_IS verdicts.
  - [x] 12.5 Add protected hub/detail/scan/apply vulnerability routes and Security Watch views.
  - [x] 12.6 Add Next.js `after()` asynchronous scans and stale report recovery.
  - [x] 12.7 Add HMAC GitHub vulnerability/push webhook handling.

- [x] 13. Add shared AI vulnerability intelligence, interactive charts, and security write resilience.
  - [x] 13.1 Add the `check_package_vulnerabilities` shared pre-code gate to Sidebar AI and Agent Studio.
  - [x] 13.2 Document the PRE-CODE VULNERABILITY GATE in both AI system prompts.
  - [x] 13.3 Add `chart`/`chart-json`/`json-chart`/`recharts`/`xychart` Markdown chart rendering for bar, line, area, and pie data.
  - [x] 13.4 Add fixed `FloatingToast` feedback with severity palettes, action-aware timeouts, safe links, and zero-layout-shift positioning.
  - [x] 13.5 Add GitHub scope diagnostics, `reconnectRequired` responses, direct-write permission checks, user-fork creation, fork readiness polling, and cross-repository PR fallback.
  - [x] 13.6 Add live manifest/open-PR pre-checks that skip already-patched targets and duplicate security remediation PRs.
  - [x] 13.7 Gate the AI security-fix PR tool behind an in-chat approval card (no model-supplied confirmation flag) and keep ordinary scan/audit flows read-only.
  - [x] 13.8 Accept GitHub App user tokens: check the scope header only when it lists scopes, decide write access from `permissions.push`, and word permission errors as "install the Graft GitHub App on this repository".
  - [x] 13.9 Replace inline feedback banners with `FloatingToast`: the Migration Studio push error (with a Connect Repos action on `reconnectRequired`), pipeline card and full pipeline page toasts, schedule saves, and login/signup errors.

- [x] 14. Add Security Watch news marquee and AI Markdown cards.
  - [x] 14.1 Keep live `NEWS` articles separate from `RELEASE_ADVISORY` package cards.
  - [x] 14.2 Add the ten-card hover-pausable Security News Marquee with safe external links and image fallbacks.
  - [x] 14.3 Add `news-cards` JSON rendering with independent five-card NEWS and five-card RELEASE_ADVISORY caps.
  - [x] 14.4 Render advisory severity, avoid versions, recommended targets, action, code impact, and source metadata without exposing raw provider payloads.

- [x] 15. Add the image priority cascade and ecosystem query disambiguation.
  - [x] 15.1 Prefer bounded `og:image`/`twitter:image` scraping with timeout and HTML-size limits.
  - [x] 15.2 Preserve thumbnails, upgrade supported Google CDN URLs to `=s600`, and use ambient framing for low-resolution images.
  - [x] 15.3 Render an Obsidian/Crimson editorial badge when no usable remote image remains.
  - [x] 15.4 Add `ecoHintMap` and `newsAliases` for npm, PyPI, crates, Go, and ambiguous package names.
  - [x] 15.5 Keep the live pre-code vulnerability gate and explicit-only security/modernization PR boundaries in both AI streams.


- [x] 16. Integrate live security auditing, autonomous GitHub webhook triggers, stream resilience, sidebar synchronization, and settings pipeline enforcement.
  - [x] 16.1 Integrate OSV.dev live CVE advisory auditing into Stage 1 `step-1-dependency-sentinel` and persist security counters and stage telemetry.
  - [x] 16.2 Implement the background `/api/webhooks/github` handler with Next.js `after()`, HTTP 202 acknowledgment, HMAC validation, and user-owned vulnerability audit scheduling.
  - [x] 16.3 Implement automated webhook registration through GitHub REST API on repository connect for push, Dependabot, and vulnerability-alert events.
  - [x] 16.4 Route eligible webhook remediation through the E2B pre-push verifier and shared PR engine, gated by the owner's explicit `settings.autoOpenPRs` opt-in.
  - [x] 16.5 Replace artificial AI step termination with the multi-agent continuation runner and bounded retry resilience.
  - [x] 16.6 Add strict sequence and URL-match guards for AI chat switching, reload hydration, and stale response cancellation.
  - [x] 16.7 Enforce `isolatedContainer`, `autoOpenPRs`, and `strictInvariants` across Stage 4 sandbox verification and Stage 5 PR/staged-review behavior.

- [x] 17. Document Agent Studio and direct-routing refinements.
  - [x] 17.1 Implement the parallel multi-chat background streaming registry with `activeStreamsRef` and `activeStreamMap`.
  - [x] 17.2 Keep chat input non-blocking for concurrent sessions without page reloads.
  - [x] 17.3 Show rotating background-stream activity indicators in `studio-history-sidebar.tsx` and reveal row actions on hover.
  - [x] 17.4 Stabilize Swarm Tabs with arrival-order slotting through `arrivalOrderRef` and locked viewport anchoring.
  - [x] 17.5 Prevent Mermaid SVG `0px` collapse with isolated `graft_diag_<uuid>` IDs and scoped rendering styles.
  - [x] 17.6 Align Swarm Tabs and Thinking Accordion scrollbars to Hyper Crimson `#FF2A5F` tokens.
  - [x] 17.7 Purge retired `/dashboard/map` and `/dashboard/migrations` paths from toasts, notifications, redirects, and handoffs.
  - [x] 17.8 Harden AI SSE controller close guards and request-abort cleanup for parallel streams.

- [x] 18. Add per-repository scheduled sweeps alongside the nightly cron.
  - [x] 18.1 Add pure UTC schedule math in `lib/automation/schedule.ts` for daily, weekly, monthly, every-N-days, one-time, and webhook modes using the browser UTC offset.
  - [x] 18.2 Add `syncRepositorySchedule()` and `queueScheduledSweep()` to save `nextScanAt` and send one delayed `repository/scheduled.sweep` event with an idempotency ID.
  - [x] 18.3 Validate schedule input and reject past one-time dates in `PATCH /api/repositories/[id]`; route the `set_repository_schedule` tool through the same sync path.
  - [x] 18.4 Register `scheduledRepositorySweep` with stale-event validation, next-occurrence queuing before dispatch, chain end for one-time and auto-pause, and a visible ScanJob.
  - [x] 18.5 Limit the nightly cron to repositories without a custom schedule and re-queue missed custom schedules from the same daily run. (Superseded by 18.8: every repository has its own schedule.)
  - [x] 18.6 Show the saved next run (or the push-sweep note) on the automation schedule view.
  - [x] 18.7 Default every connected repository to 12:00 AM daily in the user's local time (stored as UTC) and stop manual sweeps from overwriting the saved time.
  - [x] 18.8 Turn the nightly cron into a schedule keeper that starts no scans, and make each occurrence claimable only once.
  - [x] 18.9 Run one full 5-stage sweep per default-branch push for "On Push" repositories, idempotent per commit.
  - [x] 18.10 Backfill existing repositories with a UTC `nextScanAt`, moving untouched 2 AM defaults to 12:00 AM.
- [x] 19. Gate the security-fix PR tool behind an in-chat approval card in both AI surfaces.
  - [x] 19.1 Build security-fix plans from the persisted audit (or a fresh no-news audit) and emit a `pr_confirmation` card without writing to GitHub.
  - [x] 19.2 Add `ChatMessage.interactiveUi` and port the Studio continuation flow to `/api/ai/stream` with exact card matching, atomic claims, and same-bubble continuation.
  - [x] 19.3 Render the shared approval card in the Sidebar Archaeologist and keep failed clicks from replacing the card bubble.
- [x] 20. Load Security Watch data on demand.
  - [x] 20.1 Select only report counts on the overview and pick up to 10 unique news cards inside Postgres.
  - [x] 20.2 Run stale-scan recovery only when a scan is stuck and store fixed scan-failure messages.

## Notes

- Checked tasks are built and kept as an implementation record. Unchecked tasks are open roadmap work; a note in parentheses says how much of each exists today.
- The dependency graph runs one wave per top-level task: its sub-tasks are independent, and each top-level task follows the previous one.
- The steering files in `.kiro/steering/` are the source of truth for current behavior; update them in the same change as any task here.

## Task Dependency Graph

```json
{
  "waves": [
    {
      "id": 0,
      "tasks": [
        "1.1",
        "1.2"
      ]
    },
    {
      "id": 1,
      "tasks": [
        "2.1",
        "2.2"
      ]
    },
    {
      "id": 2,
      "tasks": [
        "3.1",
        "3.2",
        "3.3"
      ]
    },
    {
      "id": 3,
      "tasks": [
        "4.1",
        "4.2"
      ]
    },
    {
      "id": 4,
      "tasks": [
        "5.1",
        "5.2"
      ]
    },
    {
      "id": 5,
      "tasks": [
        "6.1",
        "6.2"
      ]
    },
    {
      "id": 6,
      "tasks": [
        "7.1",
        "7.2",
        "7.3",
        "7.4"
      ]
    },
    {
      "id": 7,
      "tasks": [
        "8.1",
        "8.2",
        "8.3",
        "8.4"
      ]
    },
    {
      "id": 8,
      "tasks": [
        "9.1",
        "9.2",
        "9.3",
        "9.4"
      ]
    },
    {
      "id": 9,
      "tasks": [
        "10.1",
        "10.2",
        "10.3",
        "10.4",
        "10.5"
      ]
    },
    {
      "id": 10,
      "tasks": [
        "11.1",
        "11.2",
        "11.3",
        "11.4"
      ]
    },
    {
      "id": 11,
      "tasks": [
        "12.1",
        "12.2",
        "12.3",
        "12.4",
        "12.5",
        "12.6",
        "12.7"
      ]
    },
    {
      "id": 12,
      "tasks": [
        "13.1",
        "13.2",
        "13.3",
        "13.4",
        "13.5",
        "13.6",
        "13.7",
        "13.8",
        "13.9"
      ]
    },
    {
      "id": 13,
      "tasks": [
        "14.1",
        "14.2",
        "14.3",
        "14.4"
      ]
    },
    {
      "id": 14,
      "tasks": [
        "15.1",
        "15.2",
        "15.3",
        "15.4",
        "15.5"
      ]
    },
    {
      "id": 15,
      "tasks": [
        "16.1",
        "16.2",
        "16.3",
        "16.4",
        "16.5",
        "16.6",
        "16.7"
      ]
    },
    {
      "id": 16,
      "tasks": [
        "17.1",
        "17.2",
        "17.3",
        "17.4",
        "17.5",
        "17.6",
        "17.7",
        "17.8"
      ]
    },
    {
      "id": 17,
      "tasks": [
        "18.1",
        "18.2",
        "18.3",
        "18.4",
        "18.5",
        "18.6",
        "18.7",
        "18.8",
        "18.9",
        "18.10"
      ]
    },
    {
      "id": 18,
      "tasks": [
        "19.1",
        "19.2",
        "19.3"
      ]
    },
    {
      "id": 19,
      "tasks": [
        "20.1",
        "20.2"
      ]
    }
  ]
}
```
