# Graft AI — Autonomous Codebase Resurrection

<div align="center">

![Graft AI Banner](public/og-image.png)

<br/>

[![Kiroween 2026](https://img.shields.io/badge/Kiroween%202026-Category%3A%20Resurrection-FF2A5F?style=for-the-badge&logo=ghost&logoColor=white)](https://kiroween.devpost.com/)
[![Built with Kiro IDE](https://img.shields.io/badge/Built%20With-Kiro%20IDE-7928CA?style=for-the-badge&logo=visualstudiocode&logoColor=white)](https://kiro.dev/)
[![Next.js](https://img.shields.io/badge/Next.js-16.4.5-black?style=for-the-badge&logo=next.js&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19.3.0-blue?style=for-the-badge&logo=react&logoColor=white)](https://react.dev/)
[![Inngest](https://img.shields.io/badge/Inngest-Background%20Sweeps-black?style=for-the-badge&logo=inngest&logoColor=white)](https://inngest.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge)](LICENSE)

<p align="center">
  <strong>Autonomous agent swarms, AST deprecation scanning, deterministic upgrades, 3D architecture blast radius topology, and scheduled Inngest nightly sweeps — bringing legacy codebases back to life with isolated sandbox and AST safety gates before every push.</strong>
</p>

</div>

## 🎬 Demo, Live App & Story

<div align="center">

[![Watch the Graft AI demo on YouTube](https://img.youtube.com/vi/jA6qPK9lczs/hqdefault.jpg)](https://www.youtube.com/watch?v=jA6qPK9lczs)

**▶️ Click the image to watch the 3-minute demo on YouTube**

[![Watch Demo](https://img.shields.io/badge/▶%20Watch%20Demo-YouTube-FF0000?style=for-the-badge&logo=youtube&logoColor=white)](https://www.youtube.com/watch?v=jA6qPK9lczs)
[![Live App](https://img.shields.io/badge/🌐%20Live%20App-graft--ai--beta.vercel.app-FF2A5F?style=for-the-badge&logo=vercel&logoColor=white)](https://graft-ai-beta.vercel.app)
[![Read the Story](https://img.shields.io/badge/✍️%20Build%20Story-Medium-000000?style=for-the-badge&logo=medium&logoColor=white)](https://medium.com/@mumar0223/how-i-built-graft-ai-with-kiro-resurrecting-legacy-code-safely-8aefa8774144)

</div>

| | |
| :--- | :--- |
| 🎬 **Demo video** | [youtube.com/watch?v=jA6qPK9lczs](https://www.youtube.com/watch?v=jA6qPK9lczs) |
| 🌐 **Live app** | [graft-ai-beta.vercel.app](https://graft-ai-beta.vercel.app) |
| ✍️ **How I built it with Kiro** | [Read on Medium](https://medium.com/@mumar0223/how-i-built-graft-ai-with-kiro-resurrecting-legacy-code-safely-8aefa8774144) |
| 🧪 **Judges' tour** | [JUDGES.md](JUDGES.md) |

---

## In 30 seconds

| | |
| :--- | :--- |
| **What** | Graft finds the ghosts in a repository (outdated packages, known CVEs, APIs a framework already buried), shows exactly which files they haunt, verifies the fix in an isolated sandbox, and opens a pull request only after you approve it. |
| **Who it's for** | Solo maintainers and small teams with aging JS/TS repositories who don't have time for an upgrade sprint and can't risk a blind one. |
| **Why not Dependabot?** | Dependabot tells you a package is old. Graft tells you which of your files import it, parses your code with the TypeScript compiler for deprecated APIs, checks that the upgrade changed nothing else, verifies the exact file in a sandbox, and waits for your click. |
| **Why it matters** | Upgrades get skipped because nobody can see the blast radius. Once the risk is visible and checked, upgrading becomes a five-minute review instead of a gamble. |
| **Built with Kiro** | 4 specs, 5 steering docs, 4 agent hooks, a custom Spec Auditor agent, and property-based tests. The whole story is in [KIRO.md](KIRO.md). |
| **Judges** | A 5-step guided tour is in [JUDGES.md](JUDGES.md). |

---

## 🎃 Built for Kiroween 2026 (The Resurrection Category)

> *"Bring your favorite dead technology back to life. Reimagine obsolete tech with today’s innovations or solving tomorrow’s problems."*

Enterprise codebases do not die with a bang; they slowly decay under the weight of **deprecation fatigue, circular import chains, unmaintained dependencies, and breaking framework updates**. 

Thousands of production web applications remain trapped on legacy versions (React 15–18, Next.js 12–15, deprecated Node APIs) because engineering teams fear breaking undocumented runtime behavior.

**Graft AI** is an autonomous modernization cockpit built to perform **Codebase Resurrection**. Instead of relying on manual refactoring sprints or hallucinated generic AI prompts, Graft AI combines **TypeScript-compiler AST scanning, deterministic manifest upgrades, 3D import blast radius graphs, and durable Inngest sweeps** to upgrade legacy applications safely, with sandbox-verified GitHub pull requests that you review before anything is pushed.

---

## What is Graft AI?

Graft AI transforms technical debt remediation from a dreaded multi-month slog into an automated, transparent background process:

* **No Blind Hallucinations:** Most AI assistants generate code that looks right on the surface but breaks subtle rules. Graft keeps the version edit deterministic, uses AI only for grounded explanations, and checks every changed file with invariants and a sandbox before you see the diff.
* **Blast Radius Awareness:** Before changing a single line of code, Graft AI traces the entire caller-callee import graph. If modifying an export breaks five downstream components, you see the ripple effect immediately on an interactive 3D map.
* **Wake Up to Modern Code:** Through scheduled nightly Inngest sweeps, Graft AI audits repositories while the team sleeps, detects new security CVEs and deprecated APIs, prepares verified upgrades, and stages them for your morning review.

---

## Flagship Modules & Capabilities

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                               GRAFT AI COCKPIT                              │
├──────────────────────┬──────────────────────┬───────────────────────────────┤
│    AGENT STUDIO      │     CODEBASE MAP     │       SECURITY WATCH          │
│  Multi-agent swarms  │  3D/2D call graph    │  Live OSV vulnerability scan  │
│  Interactive briefs  │  Circular import viz │  Deterministic upgrades       │
│  In-chat repo picker │  Blast radius tracer │  Guarded human approval gate  │
├──────────────────────┴──────────────────────┴───────────────────────────────┤
│                   NIGHTLY AUTOMATIONS & BACKGROUND SWEEPS                   │
│   Inngest-powered cron workflows · Automated daily PR patch synthesis      │
└─────────────────────────────────────────────────────────────────────────────┘
```

### 🤖 1. Agent Studio (Interactive Swarm Intelligence)
* **Natural-Language Modernization:** Chat directly with an autonomous modernization swarm powered by Google Vertex AI (Gemini 3.7 Flash).
* **In-Chat Repository Selector:** Seamlessly switch context between connected GitHub repositories directly within the stream.
* **Multi-Tab Executive Briefings:** Jump between live generated **Architecture Graphs**, **AST Deprecations**, **Codemod Diffs**, and **Security Advisories** without leaving the chat.

### 🗺️ 2. Codebase Map & AI Archaeologist
* **3D/2D Architecture Graph:** Interactive force-directed topology powered by Three.js that visualizes every file, export, import, and module boundary.
* **Circular Import Detection:** Identifies buried cyclic dependencies that choke build bundlers and cause runtime initialization bugs.
* **Blast Radius Simulation:** Click any file to highlight its upstream callers and downstream dependents in glowing crimson.
* **AI Archaeologist Sidebar:** Ask deep architectural questions about any file, historical commit reasonings, or potential refactoring risks.

### 🌙 3. Nightly Automations (Autonomous Inngest Engine)
* **One Schedule per Repository:** Every connected repository starts at **12:00 AM daily in your local time**. Change it on the schedule page to daily, weekly, monthly, every N days, a one-time date, or **On Push**. Graft stores the time as one UTC instant (12:00 AM in India is stored as 18:30 UTC) and sends a single delayed Inngest event that fires at that moment, with no polling. Each occurrence runs exactly once.
* **On Push:** In this mode, every push to the default branch runs one full 5-stage sweep for that commit.
* **Nightly Schedule Keeper:** A daily Inngest cron (`0 0 * * *`) starts no scans. It only re-arms the day's alarms so a lost one still fires on time.
* **Morning Briefings:** Wakes developers up with a sandbox-verified diff staged in Migration Studio and an in-app notification. A pull request opens automatically only when `autoOpenPRs` is enabled in Settings.
* **Continuous Health Monitoring:** Monitors dependencies against the OSV vulnerability database. GitHub push and Dependabot webhooks trigger a fresh audit; remediation PRs open automatically only when you enable `autoOpenPRs` in Settings.

### 🛡️ 4. Security Watch & Codemod Synthesis
* **Deterministic Upgrade Engine:** Upgrades `package.json` with a structural JSON edit that changes only the targeted versions, keeps your `^`/`~` style, and refuses anything that is not a plain version. Each upgrade lists the files that import the package, found by the TypeScript compiler AST.
* **Deprecated-API Findings:** Flags `ReactDOM.render`, `next/router` inside the App Router, and `new Buffer()` at their exact line for review. The Agent Studio migration synthesizer can propose a fix for any finding, grounded in the real file.
* **Guarded Human Approval Gate:** Every proposed change produces an interactive syntax-highlighted side-by-side diff. When the AI prepares a PR in Agent Studio or the Codebase Map sidebar, it shows an in-chat approval card instead of pushing. Only your **Approve & Open PR** click opens it, even days later: Graft first re-checks the live repository (already patched? files changed since?), runs the sandbox gate, and then continues the same chat bubble with the result.

---

## The 5-Stage Modernization Pipeline

```mermaid
flowchart TD
    A[1. Dependency Sentinel] -->|Manifest + live registry + OSV audit| B[2. Deep AST Archaeologist]
    B -->|TypeScript compiler AST: rule hits + import blast radius| C[3. AI Codemod Synthesizer]
    C -->|Structural package.json edit + Gemini upgrade notes| D[4. Isolated Sandbox Verification]
    D -->|Invariant check + E2B verification of the exact files| E[5. Autonomous PR Generation]
    
    style A fill:#130D16,stroke:#FF2A5F,stroke-width:2px,color:#fff
    style B fill:#130D16,stroke:#FF2A5F,stroke-width:2px,color:#fff
    style C fill:#130D16,stroke:#FF2A5F,stroke-width:2px,color:#fff
    style D fill:#130D16,stroke:#FF2A5F,stroke-width:2px,color:#fff
    style E fill:#130D16,stroke:#10B981,stroke-width:2px,color:#fff
```

1. **Dependency Sentinel:** Audits Node.js, Python, Rust, and Go manifests against the live OSV vulnerability database and package registries.
2. **Deep AST Archaeologist:** Downloads up to 150 of the repository's JS/TS files and parses each one with the TypeScript compiler API. It flags deprecated APIs (`ReactDOM.render` on React 18+, `next/router` inside the App Router, `new Buffer()`) with their exact line, and records which files import each package being upgraded (the blast radius). Codebase Doctor then rebuilds the 3D architecture graph and health score.
3. **AI Codemod Synthesizer:** Builds the real updated `package.json` with a structural JSON edit: only the targeted version values change, the original `^`/`~` style and indentation are kept, and ranges, tags, or `file:`/`workspace:` references are left alone. Gemini writes upgrade notes for major bumps, grounded in the importing files from Stage 2.
4. **Isolated Sandbox Verification:** Checks that the edited manifest differs from the original only in the declared versions, then verifies those exact files in an E2B micro-VM with fixed ecosystem checks and up to three AI-repair attempts. A repaired file must pass the invariant check again. Without E2B, a syntax-only check runs and is labeled as the weaker mode.
5. **Autonomous PR Generation:** Pushes exactly the files Stage 4 verified, with a PR body listing each version change, its blast radius, the upgrade notes, and the verification receipt. With Auto-Open PRs off (the default), the run is staged for review in Migration Studio, and nothing reaches GitHub until you approve.

### What works today, and what's next

This is a hackathon prototype. Everything below "Works today" runs end to end on real repositories; "Next" is the roadmap.

| Works today | Next |
| :--- | :--- |
| Manifest audits for npm, PyPI, crates.io, and Go against live registries and OSV.dev | Lockfile-aware resolution |
| TypeScript-compiler AST scanning of JS/TS with three deprecated-API rules and import blast radius | More rules (Pages Router data APIs, Next.js 16, Prisma 7), Python/Go/Rust source scanning |
| Deterministic structural `package.json` upgrades, checked by manifest invariants and property-based tests | Automatic source-code codemods (e.g. `ReactDOM.render` → `createRoot`) with formatting-preserving edits |
| E2B pre-push verification of the exact files being pushed, with bounded AI repair | Running the target repository's own `npm ci` + `tsc --noEmit` and tests in the sandbox |
| Human approval by default: approval cards and Migration Studio, with Auto-Open PRs off unless you turn it on | Rollback metadata and automatic branch cleanup |

---

## 🧙 Built with Kiro IDE (The Kiro Engineering Story)

Graft AI was built **100% exclusively in Kiro IDE**, leveraging Kiro's native AI agent, spec-driven development system, event-driven hooks, and architectural steering docs.

```
                  ┌─────────────────────────────────────────────────────────┐
                  │                 THE KIRO IDE WORKFLOW                   │
                  │                                                         │
                  │   .kiro/steering/           .kiro/specs/                │
                  │   (Persistent Rules) ──►    (Phased Architecture)       │
                  │            │                     │                      │
                  │            ▼                     ▼                      │
                  │       KIRO AGENT ────────► AUTONOMOUS EXECUTION         │
                  │            ▲                     │                      │
                  │            │                     ▼                      │
                  │   .kiro/hooks/       ◄──  SAVE TRIGGER                  │
                  │   (Auto tsc & Prisma)    (Instant Feedback Loop)        │
                  └─────────────────────────────────────────────────────────┘
```

### 1. Unified Cockpit: Zero Context-Switching
Rather than jumping between external web chats, terminals, documentation pages, and code editors, Kiro IDE provided a unified native development environment. Kiro Agent retained full workspace context, reasoning simultaneously across Next.js 16 server actions, Prisma schemas, Inngest background functions, and Three.js canvas components.

### 2. Spec-Driven Development (`.kiro/specs/`) vs. "Vibe Coding"
Instead of unguided prompt-and-pray development, every major system in Graft AI was planned and executed using Kiro's Spec-Driven framework. Inside `.kiro/specs/`, four specifications govern development:
* **`code-migration`** (`requirements.md`, `design.md`, `tasks.md`): The five-stage pipeline, sandbox verification, Migration Studio review, and the shared pull-request engine.
* **`dependency-modernization`** (`requirements.md`, `design.md`, `tasks.md`): OSV vulnerability scanning, semver upgrade rules, and automated pull request generation.
* **`repository-intelligence`** (`requirements.md`, `design.md`, `tasks.md`): GitHub import, source scanning, Codebase Doctor health scores, and Three.js 3D visual topology.
* **`source-codemods`** (`requirements.md`, `design.md`, `tasks.md`): The roadmap for automatic source codemods and the target typecheck gate. Every task is open.

Each spec's `tasks.md` is honest about scope: checked tasks are built, and unchecked tasks (with a note on how much exists today) are the roadmap.

### 3. Continuous Guardrails with Agent Hooks (`.kiro/hooks/`)
To ensure rapid iteration without regressions, custom event-driven hooks were configured to run automatically inside Kiro IDE:
* **Global TypeScript Guard (`verification.json`):** Triggers `npx tsc --noEmit` on every `.ts` and `.tsx` file save, immediately catching type errors before they compound.
* **Prisma Schema Generator (`migration-integration.json`):** Automatically regenerates the Prisma client via `npx prisma generate` whenever `prisma/schema.prisma` is saved.
* **Inngest Workflow Lint (`analyzer-integration.json`):** Runs `npx eslint lib/inngest/functions` whenever a durable workflow is saved, adding lint coverage on top of the global typecheck.
* **Unit & Property Tests (`unit-tests.json`):** Runs `npx vitest run` whenever the AST engine, automation helpers, or a test file is saved.

### 5. Custom Agent: the Spec Auditor (`.kiro/agents/spec-auditor.md`)
A read-only Kiro agent that checks every checked task in `.kiro/specs/` against the real code and returns file-and-line evidence for any claim that isn't built. Its first full run flagged 15 overclaimed tasks, and each one was reworded or unchecked. Details are in [KIRO.md](KIRO.md#custom-agent-the-spec-auditor).

### 6. Property-Based Testing
`tests/properties.test.ts` uses [fast-check](https://fast-check.dev/) to test the parts where a hand-picked example is not enough. It generates hundreds of random `package.json` files and checks that the manifest codemod always yields valid JSON, changes nothing it was not asked to, and gives the same result when applied twice. It also feeds random text to the AST scanner (it must never throw) and checks schedule math across every UTC offset.

The first run found a real bug that the unit tests had missed: a package declared in both `dependencies` and `devDependencies` with different constraints made the invariant check reject a correct edit. The fix keys expected versions by section, and the counterexample is kept as a regression test.

### 4. Zero-Drift Engineering via Steering Docs (`.kiro/steering/`)
Five active steering documents guided Kiro Agent’s decision-making across every file creation and edit:
* **`architecture.md`:** Standardized Next.js 16 App Router server components, Inngest background lifecycles, and dual-layer session authentication caching.
* **`design-system.md`:** Enforced the Hyper Crimson on Deep Obsidian visual system—Obsidian `#09060C` base with glowing Hyper Crimson `#F43F5E` accents, glassmorphic cards, and clean sans-serif typography.
* **`modernization-rules.md`:** Required every code transformation to go through syntax-aware AST visitors (never regex rewrites), every patch to be deterministic and reversible as a unified diff, and detection to stay separate from transformation.
* **`security-and-sandbox.md`:** Defined isolated execution boundaries and token-safe GitHub API operations.
* **`testing-strategy.md`:** Outlined regression prevention rules and sandbox verification before pull requests.

---

## 💻 Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Framework & Runtime** | [Next.js 16](https://nextjs.org/) (App Router, Turbopack), [React 19](https://react.dev/), [Node.js 20+](https://nodejs.org/) |
| **Styling & Design** | [Tailwind CSS v4](https://tailwindcss.com/), Hyper Crimson & Deep Obsidian theme, Lucide React, Framer Motion |
| **AI Intelligence** | [Google Vertex AI](https://cloud.google.com/vertex-ai) (Gemini 3.7 Flash) via [AI SDK](https://sdk.vercel.ai/) |
| **Background Workflows** | [Inngest 4.26](https://inngest.com/) (Scheduled sweeps, event queues, resilience pipelines) |
| **Database & ORM** | [PostgreSQL](https://www.postgresql.org/) with [Prisma 7](https://www.prisma.io/) (`@prisma/adapter-pg`) |
| **Authentication** | Custom Dual-Layer Session Engine (5-minute memory cache + Neon PostgreSQL verification) with GitHub OAuth |
| **Visualizations** | [Three.js](https://threejs.org/) (3D spherical architecture graph), [Mermaid v12](https://mermaid.js.org/), [Shiki](https://shiki.style/) Syntax Highlighting |
| **Code Analysis** | TypeScript compiler API (`lib/ast/`) for source scanning and import blast radius |
| **Code Execution Sandbox**| [E2B Code Interpreter](https://e2b.dev/) for pre-push verification of the exact changed files |
| **Testing** | [Vitest](https://vitest.dev/) unit tests and [fast-check](https://fast-check.dev/) property-based tests (`npm test`) |

---

## 🚀 Quick Start & Setup Guide

### Prerequisites
* **Node.js:** `v20.x` or higher
* **PostgreSQL:** Running database instance (local or hosted e.g. Neon, Supabase)
* **GitHub App:** Client ID and Secret. Permissions: Contents and Pull requests (read and write), Webhooks (read and write), Dependabot alerts (read), Metadata (read), and account Email addresses (read). Set the callback URL to `<your-url>/api/auth/callback/github`, turn off user token expiration, turn on **Request user authorization (OAuth) during installation**, and make the App public (Advanced → Make public) so any GitHub account can install it. Set `GITHUB_APP_SLUG` to the name in the App's URL (`github.com/apps/<slug>`, for example `graft-ai-v1`). Connect GitHub authorizes first, then sends users who have not installed the App to its install page. The Import page lists only repositories the App is installed on, with `+ Install on more repositories` and `Refresh list` to add more.
* **Google Cloud:** A Vertex AI service account (client email and private key)

### 1. Clone the Repository
```bash
git clone https://github.com/mumar0223/graft-ai.git
cd graft-ai
npm install
```

### 2. Configure Environment Variables
Copy the template and set your credentials:

```bash
cp .env.example .env.local
```

Required keys in `.env.local` (or `.env`):
* `DATABASE_URL`: Neon or PostgreSQL connection string (`?sslmode=require`)
* `NEXT_PUBLIC_APP_URL`: Public base URL of the deployment (`http://localhost:3000` locally). Webhook registration is skipped when it is unset.
* `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET`: GitHub App client credentials
* `GOOGLE_VERTEX_PROJECT` / `GOOGLE_VERTEX_LOCATION`: Google Cloud project configuration
* `GOOGLE_CLIENT_EMAIL` / `GOOGLE_PRIVATE_KEY`: Google Cloud service account credentials
* `GOOGLE_VERTEX_MODEL`: `gemini-3.7-flash`
* `E2B_API_KEY` (optional): E2B key for micro-VM verification. Without it, the syntax-only fallback runs.
* `GITHUB_WEBHOOK_SECRET`: HMAC secret for GitHub webhook signatures. Required in production.
* `UPLOADTHING_TOKEN`: Profile image uploads
* `EXA_API_KEY` / `SERPAPI_API_KEY` (optional): Web research and security news grounding
* `INNGEST_DEV`: Set to `"1"` for local background execution. In production, remove it and set `INNGEST_EVENT_KEY` and `INNGEST_SIGNING_KEY` from the Inngest dashboard.

### 3. Sync Database Schema
```bash
npx prisma db push
```

If this reports `P1001` with a Neon URL even though the database is up, remove `&channel_binding=require` from `DATABASE_URL` for this command. The Prisma schema engine may not accept that parameter, while the app's `pg` driver does.

### 4. Start Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) to view the application cockpit.

### 5. Launch Inngest Background Engine
In a separate terminal, launch the local Inngest Dev Server:
```bash
npm run inngest
```
Access the Inngest execution dashboard at [http://localhost:8288](http://localhost:8288).

---

## 📂 Repository Structure & Kiro Artifacts

```
├── .kiro/                       # Kiro IDE configuration & artifacts
│   ├── hooks/                   # Active event hooks (tsc guard, prisma sync, Inngest lint)
│   ├── specs/                   # Spec-Driven Development (requirements, design, tasks)
│   └── steering/                # Persistent architectural steering rules
├── app/                         # Next.js 16 App Router routes
│   ├── (app)/dashboard/         # Product cockpit (Agent Studio, Map, Sweeps, Security)
│   ├── (auth)/                  # Glassmorphic auth screens (Login, Signup)
│   └── api/                     # Server routes (AI stream, GitHub sync, Inngest handler)
├── components/                  # Design system primitives & interactive widgets
├── lib/                         # Core engines (AST parsers, Inngest functions, AI SDK, Prisma)
├── public/                      # Brand assets (Flame Logo, OpenGraph banners, icons)
├── LICENSE                      # MIT Open Source License
└── README.md                    # Project documentation
```

---

## 📜 Open Source License

This project is licensed under the **MIT License**. See the [LICENSE](LICENSE) file for complete details.
