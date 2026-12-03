# Collaborative Research Paper Explorer — Eight-Sprint Plan

**Team:** Group-19 (ScholarSphere), IT314 Software Engineering  

## Sprint 1 — Requirements Analysis

**Description:** Identify the stakeholders and agree on what the system must do.

- Stakeholder identification and requirement elicitation through interviews and brainstorming.
- Functional, non-functional, and domain requirements.
- Database direction: PostgreSQL with normalized tables for tags, paper sections, notes, and permissions.

## Sprint 2 — Foundation and Authentication

**Description:** Set up the project and build the basic sign-in system.

- React frontend, Express backend, and initial PostgreSQL database schema.
- Registration, login, logout, and email verification.
- Authentication validation, security, forgot password, and Google single sign-on.

## Sprint 3 — Core Research Features

**Description:** Build paper management, access control, collaboration, and discovery.

- PDF upload, arXiv import, and paper metadata (FR-06, FR-07).
- Role-based access control, and password reset with session revocation.
- Threaded discussions, collaborator permissions, and notifications (FR-17, FR-18, notifications module).
- Hierarchical tag assignments, tag deduplication, and tag-based search (FR-11, FR-12, FR-13).
- Literature recommendations and interactive citation graph (FR-14, FR-16).
- First attempt at AI summaries (FR-08), replaced in Sprint 5.

## Sprint 4 — Monitoring and Extraction Foundation

**Description:** Add administrator monitoring, start PDF asset extraction, and fix the interface.

- System-administrator monitoring dashboard.
- Foundation of the figure and table extraction pipeline (FR-09).
- Frontend improvements and PDF viewer fixes.

## Sprint 5 — Reader, Summaries, Messaging, and Researchers

**Description:** Deliver the research workspace, summaries, communication, and researcher features.

- Split-pane reader with LaTeX and Markdown notes (FR-15).
- AI summaries and research export (FR-08, FR-20).
- Direct messaging, messaging groups, group discovery, and group messaging (FR-31 to FR-34).
- Researcher search and profiles (FR-37, FR-38).
- Summary PDF work, external publications, and administrator monitoring (FR-36, FR-39, FR-21).
- Explorer stabilization and PDF.js fixes.

## Sprint 6 — Access Control, Visibility, and Sharing

**Description:** Strengthen permissions, complete extraction, and add public and private posting.

- Paper ownership authorization, research workspace, and student read-only view.
- Completion of figure and table extraction (FR-09).
- Account and post visibility, public feed, and private-post permissions (FR-25, FR-26, FR-30).
- New tag suggestions, post sharing, and publication verification (FR-23, FR-29, FR-41).

## Sprint 7 — AI Tags, Interactions, and Publications

**Description:** Add AI-assisted tagging, post interactions, and publication checks.

- Google OAuth login and registration.
- AI-powered hierarchical tag suggestions (FR-22).
- Post likes, unlikes, and comments (FR-27, FR-28).
- Summary PDF export and publication deduplication (FR-35, FR-40).

## Sprint 8 — Deployment and Final Fixes

**Description:** Prepare the system for release and deploy it.

- Continuous integration and delivery pipeline with GitHub Actions.
- Gmail API for email and ImageKit for PDF storage.
- Vercel deployment and routing fixes.
- Navigation and extraction fixes, and final code refactoring.

---

**Final outcome:** A connected web platform for managing, reading, discussing, and organizing research papers, with AI summaries, figure and table extraction, collaboration, community features, and administrator monitoring. Group messaging is available in the backend but is not yet reachable from the web interface.
