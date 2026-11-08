# Requirements Document

## Introduction

Repository Intelligence registers authorized GitHub repositories, ingests revision-pinned repository trees, indexes file hierarchies, and calculates a health score for each user-owned repository. The workflow preserves tenant isolation and provides stable input for dependency detection and code migration.

## Requirements

### Requirement 1
**User Story:** As an authenticated user, I want to register an authorized GitHub repository, so that Graft monitors only repositories I am allowed to access.

#### Acceptance Criteria
1. WHEN an authenticated user registers an authorized GitHub repository THE SYSTEM SHALL persist the repository with the authenticated user's `userId`.
2. WHEN an authenticated user registers a repository outside that user's authorization scope THE SYSTEM SHALL reject the request before cloning or persisting repository contents.
3. WHEN a user requests repository data THE SYSTEM SHALL return only records whose `userId` matches the verified session user.

### Requirement 2
**User Story:** As a maintainer, I want a revision-pinned repository tree, so that scan results are reproducible.

#### Acceptance Criteria
1. WHEN a repository ingestion event is dispatched THE SYSTEM SHALL clone the requested revision in an isolated workspace and persist the resolved commit identity.
2. WHEN a repository tree is ingested THE SYSTEM SHALL index eligible file paths and exclude secrets, dependency caches, generated output, and files outside the configured scan policy.
3. WHEN the same repository revision is ingested more than once THE SYSTEM SHALL reconcile equivalent scan state without creating duplicate user-scoped records.

### Requirement 3
**User Story:** As a modernization worker, I want source metadata and fingerprints, so that unchanged files can be skipped safely.

#### Acceptance Criteria
1. WHEN a supported source file is encountered THE SYSTEM SHALL parse its syntax tree and persist a deterministic source fingerprint associated with the owning user and scan job.
2. WHEN a scan encounters an unreadable or unsupported file THE SYSTEM SHALL record a bounded non-secret diagnostic and continue processing other eligible files.
3. WHEN ingestion finishes THE SYSTEM SHALL persist a ScanJob status, counts, timestamps, and retry-safe failure information.

### Requirement 4
**User Story:** As a dashboard user, I want a repository health score, so that I can prioritize modernization work.

#### Acceptance Criteria
1. WHEN a repository scan completes THE SYSTEM SHALL calculate a health score from the configured dependency and deprecation metrics.
2. WHEN a health score is calculated THE SYSTEM SHALL persist it on the user-owned repository with the scan timestamp.
3. WHEN the same scan input is evaluated again THE SYSTEM SHALL produce the same health score.
