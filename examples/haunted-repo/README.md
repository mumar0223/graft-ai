# Haunted Repo 👻

A small demo repository that is **outdated on purpose**, so every part of Graft has something real to find. Copy it into its own public GitHub repository, connect that repository in Graft, and run a sweep.

## What Graft finds here

| Ghost | Where | Found by |
| :--- | :--- | :--- |
| `ReactDOM.render` (deprecated in React 18, removed in 19) | `src/index.tsx` | Stage 2, rule `react/dom-render` |
| `next/router` inside the App Router | `app/dashboard/page.tsx` | Stage 2, rule `next/router-in-app-dir` |
| `new Buffer()` (Node.js DEP0005) | `lib/legacy-hash.js` | Stage 2, rule `node/new-buffer` |
| `axios` 0.21, `lodash` 4.17.15, `moment` 2.29.1, `next` 13.5.6 with known advisories | `package.json` | Stage 1 and Security Watch (OSV.dev) |
| Outdated `react`, `react-dom`, `next`, `typescript` | `package.json` | Stage 1, then the Stage 3 structural edit |
| `uuid` declared as `>=3.0.0` | `package.json` | Stage 3 leaves it alone: a range is not a plain version |

Stage 2 also reports the blast radius, for example `lodash → 2 files` and `axios → 1 file`.

## Set it up

```bash
# From the Graft repository root
cp -r examples/haunted-repo ../haunted-repo
cd ../haunted-repo
mv package.haunted.json package.json
git init && git add . && git commit -m "A haunted repo for Graft"
gh repo create haunted-repo --public --source . --push
```

`package.json` is stored as `package.haunted.json` inside Graft so GitHub does not raise security alerts on Graft itself for these intentionally vulnerable versions.

Then in Graft: **Connect Repos → Import & Monitor** the new repository, open **Nightly Automations**, and click **Run Sweep**. Keep **Auto-Open PRs** off to review the change in Migration Studio before anything reaches GitHub.

There is nothing to install or run here. Graft reads the files from GitHub.
