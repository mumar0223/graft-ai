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
  <strong>Autonomous agent swarms, AST deprecation codemods, 3D architecture blast radius topology, and scheduled Inngest nightly sweeps — bringing legacy codebases back to life with isolated sandbox and AST safety gates before every push.</strong>
</p>

</div>

---

## 🎃 Built for Kiroween 2026 (The Resurrection Category)

> *"Bring your favorite dead technology back to life. Reimagine obsolete tech with today’s innovations or solving tomorrow’s problems."*

Enterprise codebases do not die with a bang; they slowly decay under the weight of **deprecation fatigue, circular import chains, unmaintained dependencies, and breaking framework updates**. 

Thousands of production web applications remain trapped on legacy versions (React 15–18, Next.js 12–15, deprecated Node APIs) because engineering teams fear breaking undocumented runtime behavior.

**Graft AI** is an autonomous modernization cockpit built to perform **Codebase Resurrection**. Instead of relying on manual refactoring sprints or hallucinated generic AI prompts, Graft AI combines **deterministic AST (Abstract Syntax Tree) transformation engines, 3D caller-callee blast radius graphs, and autonomous Inngest agent sweeps** to safely upgrade legacy applications to modern standards (Next.js 16, React 19, modern async boundaries) with sandbox-verified GitHub pull requests that you review before anything is pushed.

---

## What is Graft AI?

Graft AI transforms technical debt remediation from a dreaded multi-month slog into an automated, transparent background process:

* **No Blind Hallucinations:** Most AI assistants generate code that looks right on the surface but breaks subtle lifecycle rules or triggers infinite re-renders. Graft AI verifies code against formal AST rules and sandbox validation before presenting diffs.
* **Blast Radius Awareness:** Before changing a single line of code, Graft AI traces the entire caller-callee import graph. If modifying an export breaks five downstream components, you see the ripple effect immediately on an interactive 3D map.
* **Wake Up to Modern Code:** Through scheduled nightly Inngest sweeps, Graft AI audits repositories while the team sleeps, detects new security CVEs and deprecated APIs, synthesizes verified AST codemods, and stages pull requests ready for morning review.

---

## Flagship Modules & Capabilities

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                               GRAFT AI COCKPIT                              │
├──────────────────────┬──────────────────────┬───────────────────────────────┤
│    AGENT STUDIO      │     CODEBASE MAP     │       SECURITY WATCH          │
│  Multi-agent swarms  │  3D/2D call graph    │  Live OSV vulnerability scan  │
│  Interactive briefs  │  Circular import viz │  Precision AST codemods       │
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
* **Precision AST Codemod Engine:** Performs deterministic code transformations including:
  * Next.js 16 async lifecycles (`await cookies()`, `await headers()`, dynamic route params).
  * React 19 `ref` as prop modernization and removal of `forwardRef` boilerplate.
  * Deprecated package replacements and lifecycle method migration.
* **Guarded Human Approval Gate:** Every proposed change produces an interactive syntax-highlighted side-by-side diff. When the AI prepares a PR in Agent Studio or the Codebase Map sidebar, it shows an in-chat approval card instead of pushing. Only your **Approve & Open PR** click opens it, even days later: Graft first re-checks the live repository (already patched? files changed since?), runs the sandbox gate, and then continues the same chat bubble with the result.

---

## The 5-Stage Modernization Pipeline

```mermaid
flowchart TD
    A[1. Dependency Sentinel] -->|Lockfile & Manifest Audit| B[2. Deep AST Archaeologist]
    B -->|Detect Deprecated APIs & Call Chains| C[3. AI Codemod Synthesizer]
    C -->|Gemini 3.7 Flash AST Patch Synthesis| D[4. Isolated Sandbox Verification]
    D -->|E2B Micro-VM Execution & Self-Healing| E[5. Autonomous PR Generation]
    
    style A fill:#130D16,stroke:#FF2A5F,stroke-width:2px,color:#fff
    style B fill:#130D16,stroke:#FF2A5F,stroke-width:2px,color:#fff
    style C fill:#130D16,stroke:#FF2A5F,stroke-width:2px,color:#fff
    style D fill:#130D16,stroke:#FF2A5F,stroke-width:2px,color:#fff
    style E fill:#130D16,stroke:#10B981,stroke-width:2px,color:#fff
```

1. **Dependency Sentinel:** Audits Node.js, Python, Rust, and Go manifests against the live OSV vulnerability database and package registries.
2. **Deep AST Archaeologist:** Scans codebase syntax trees for breaking API usages, deprecated lifecycle methods, and maps circular dependencies.
3. **AI Codemod Synthesizer:** Grounds Google Vertex AI (Gemini 3.7 Flash) with repository context to synthesize deterministic AST refactoring patches.
4. **Isolated Sandbox Verification:** Boots an isolated E2B micro-VM and runs fixed ecosystem checks: the TypeScript compiler parser for TS/TSX, `node --check` for JavaScript, Python `compile()`, `cargo check`, and `go vet`. Failures get up to three attempts with AI repair in between, and a failed gate blocks the push. Without E2B, a syntax-only TypeScript compiler API check runs instead and is labeled as the weaker mode.
5. **Autonomous PR Generation:** Stages verified patches in PostgreSQL for developer review, or automatically opens a pull request on GitHub when `autoOpenPRs` is enabled.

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
Instead of unguided prompt-and-pray development, every major system in Graft AI was planned and executed using Kiro's Spec-Driven framework. Inside `.kiro/specs/`, three comprehensive specifications governed development:
* **`code-migration`** (`requirements.md`, `design.md`, `tasks.md`): Phased AST codemod execution, TypeScript typecheck verification, and E2B sandbox isolation.
* **`dependency-modernization`** (`requirements.md`, `design.md`, `tasks.md`): OSV vulnerability scanning, semver upgrade rules, and automated pull request generation.
* **`repository-intelligence`** (`requirements.md`, `design.md`, `tasks.md`): Caller-callee dependency mapping, circular import detection, and Three.js 3D visual topology.

By following structured requirement checklists, Kiro Agent delivered complex AST transforms without architectural drift or missed edge cases.

### 3. Continuous Guardrails with Agent Hooks (`.kiro/hooks/`)
To ensure rapid iteration without regressions, custom event-driven hooks were configured to run automatically inside Kiro IDE:
* **Global TypeScript Guard (`verification.json`):** Triggers `npx tsc --noEmit` on every `.ts` and `.tsx` file save, immediately catching type errors before they compound.
* **Prisma Schema Generator (`migration-integration.json`):** Automatically regenerates the Prisma client via `npx prisma generate` whenever `prisma/schema.prisma` is saved.
* **Inngest Workflow Lint (`analyzer-integration.json`):** Runs `npx eslint lib/inngest/functions` whenever a durable workflow is saved, adding lint coverage on top of the global typecheck.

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
| **Code Execution Sandbox**| [E2B Code Interpreter](https://e2b.dev/) for pre-push build and type verification |

---

## 🚀 Quick Start & Setup Guide

### Prerequisites
* **Node.js:** `v20.x` or higher
* **PostgreSQL:** Running database instance (local or hosted e.g. Neon, Supabase)
* **GitHub OAuth App:** Client ID and Secret with `repo` scope permissions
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
* `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET`: GitHub OAuth application credentials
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
