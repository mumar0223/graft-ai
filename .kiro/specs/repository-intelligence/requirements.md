# Repository Intelligence Requirements

## Feature Introduction

Repository Intelligence registers authorized GitHub repositories, ingests revision-pinned repository trees, indexes file hierarchies, and calculates a health score for each user-owned repository. The workflow must preserve tenant isolation and provide stable input for dependency detection and code migration.

## User Stories

- As an authenticated user, I want to register an authorized GitHub repository so Graft can monitor only my repositories.
- As a maintainer, I want a revision-pinned repository tree so scan results are reproducible.
- As a modernization worker, I want file metadata and source fingerprints so unchanged files can be skipped safely.
- As a dashboard user, I want a health score that reflects current dependency and deprecation findings.
- As an operator, I want ingestion failures recorded without leaking credentials so scans can be retried safely.

## Acceptance Criteria

- WHEN an authenticated user registers an authorized GitHub repository THE SYSTEM SHALL persist the repository with the authenticated user's `userId` and reject access outside that user's authorization scope.
- WHEN a repository ingestion event is dispatched THE SYSTEM SHALL clone the requested revision in an isolated workspace and persist the resolved commit identity.
- WHEN a repository tree is ingested THE SYSTEM SHALL index eligible file paths and exclude secrets, dependency caches, generated output, and files outside the configured scan policy.
- WHEN a supported source file is encountered THE SYSTEM SHALL parse its syntax tree and persist a deterministic source fingerprint associated with the owning user and scan job.
- WHEN a repository scan completes THE SYSTEM SHALL calculate a health score from the configured dependency and deprecation metrics and persist the score on the user-owned repository.
- WHEN a scan encounters an unreadable or unsupported file THE SYSTEM SHALL record a bounded non-secret diagnostic and continue processing other eligible files.
- WHEN a user requests repository data THE SYSTEM SHALL return only records whose `userId` matches the verified session user.
- WHEN an unauthorized repository is requested THE SYSTEM SHALL reject the request before cloning, scanning, or persisting repository contents.
- WHEN the same repository revision is ingested more than once THE SYSTEM SHALL reconcile equivalent scan state without creating duplicate user-scoped records.
- WHEN ingestion finishes THE SYSTEM SHALL persist a ScanJob status, counts, timestamps, and retry-safe failure information.
