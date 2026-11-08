# Repository Intelligence Requirements

## Feature Summary

Repository Intelligence registers authorized GitHub repositories, ingests their file trees, parses source-file hierarchies, and creates stable AST fingerprints for downstream modernization scans. The workflow uses the existing Inngest orchestration layer and Prisma-backed repository and scan metadata.

## User Stories

- As an authenticated user, I want to register an authorized GitHub repository so Graft can inspect it without exposing credentials.
- As a modernization worker, I want to clone a repository at a known revision so every scan has reproducible input.
- As a developer, I want the file hierarchy and source metadata indexed so rules can target the right files efficiently.
- As a scan worker, I want AST fingerprints so unchanged files can be skipped and scan results can be compared safely.
- As an operator, I want ingestion failures recorded with safe diagnostics so failed scans can be retried without leaking secrets.

## Acceptance Criteria

- WHEN an authenticated user submits an authorized GitHub repository THE SYSTEM SHALL validate the repository identity and persist a repository record without storing an OAuth token in application data.
- WHEN a repository ingestion event is dispatched THE SYSTEM SHALL clone the requested revision in an isolated workspace and record the resolved commit SHA.
- WHEN the clone completes THE SYSTEM SHALL enumerate the repository tree while excluding configured secrets, generated artifacts, dependency caches, and files outside the scan policy.
- WHEN a supported source file is encountered THE SYSTEM SHALL parse its syntax tree and persist file metadata and a deterministic AST fingerprint.
- WHEN a source file cannot be parsed THE SYSTEM SHALL record a non-secret diagnostic for that file and continue processing other eligible files.
- WHEN the same repository revision is ingested again THE SYSTEM SHALL reuse or reconcile equivalent metadata without creating duplicate scan state.
- WHEN ingestion finishes THE SYSTEM SHALL persist a ScanRun outcome with counts, commit identity, timestamps, and a retry-safe status.
- WHEN an unauthorized repository is requested THE SYSTEM SHALL reject the request before cloning or accessing repository contents.
