# Plan: Email Reminder App — React/Vite + Firestore + GitHub Pages

> **Planning Confidence**: High — All open questions resolved. Architecture is clear, all constraints confirmed, stack is well-defined.
> **Created**: 2026-03-06
> **Status**: Approved — implementation started

---

## Overview

Build a single-page admin application with React + Vite, deployed as static HTML/CSS/JS to GitHub Pages, using Firestore as the sole data store and Firebase Auth (Google Sign-In) for admin access. Only allowlisted Google accounts can access the admin app (checked against a Firestore `admins` collection). A daily GitHub Actions cron job runs a Node.js script that reads Firestore, evaluates scheduling rules, and sends emails via Gmail SMTP (Nodemailer + Gmail App Password). No dedicated server or paid email API required. Scope: **Large** (~30–40 source files across 8 modules + 1 GitHub Actions script).

---

## Context & Requirements

- **Goal**: Admin tool to schedule and send deadline-alert emails to staff based on configurable rules and task due dates.
- **Scope**: Large — ~30–40 source files across 8 modules
- **Acceptance Criteria**:
  - [ ] Admin can sign in with Google; only accounts in the Firestore `admins` allowlist can proceed past the auth gate
  - [ ] Admin can create/edit/delete staff with all required fields; staff group field is a multi-select picklist
  - [ ] Admin can create/edit/delete staff groups with parent-child hierarchy; parent field is a picklist
  - [ ] Admin can create/edit/delete group tasks; `dueType` conditionally shows/hides fields; staff field picklist is seeded from known date fields on the staff schema
  - [ ] Admin can create/edit/delete email templates with a WYSIWYG editor, placeholder insertion buttons, and a live side-by-side preview
  - [ ] Admin can create/edit/delete rules linking a trigger (staff or task), a date field + offset, and an email template with optional CC/BCC
  - [ ] Email queue page shows all emails with status (pending / sent / failed / cancelled), filterable by status
  - [ ] A GitHub Actions cron runs daily, evaluates rules against current Firestore data, writes `pending` queue entries, and sends them via Gmail SMTP; updates each entry to `sent` or `failed`
  - [ ] App builds to static files (`dist/`) and is correctly served from GitHub Pages with working client-side routing
  - [ ] All Firestore reads/writes are protected by security rules requiring the authenticated user's email to exist in the `admins` collection

- **Hard Constraints**:
  - Output must be static HTML/CSS/JS deployable to GitHub Pages
  - React + Vite as the build toolchain
  - Firestore as the only database
  - Firebase Auth (Google Sign-In) with admin allowlist
  - Email sending via Gmail SMTP (Nodemailer) from a GitHub Actions cron — no dedicated server
  - No paid third-party email API

- **Soft Constraints**:
  - TypeScript throughout (both frontend and the cron script)
  - Follow existing project skill patterns (Formik for forms, design tokens for styling, React UI patterns for loading/error states)
  - Keep dependencies lean

- **Assumptions**:
  - `[ASSUMED]` Gmail SMTP is accessed using a **Gmail App Password** (requires 2FA on the sender Google account). The sender account does not need to be an admin account. App Password is stored as a GitHub Actions secret.
  - `[ASSUMED]` The cron runs once per day (e.g., `0 8 * * *` — 08:00 UTC). Emails scheduled for "today" or earlier that are still `pending` are sent in that run.
  - `[ASSUMED]` The admin allowlist is checked on the **client side** after Google Sign-In: if the signed-in user's email is not in the `admins` collection, they are shown an "Access denied" screen and signed out. Firestore security rules enforce the same check server-side.
  - `[ASSUMED]` "Contact effective date" is the only date-type staff field for now; the `staffField` picklist is seeded with this field and can be extended later by adding to a config array.
  - `[ASSUMED]` GitHub Pages is served under `https://<owner>.github.io/new_email_reminder/`, so Vite `base` config is `/new_email_reminder/`.
  - `[ASSUMED]` Client-side routing uses `HashRouter` to avoid 404 issues with GitHub Pages deep links.
  - `[ASSUMED]` The WYSIWYG editor for email templates uses **TipTap** (headless, React-first, active maintenance).

---

## Research Summary

- **Closest Existing Pattern**: Greenfield project — `.claude/skills/` provide the primary implementation reference.
- **Key Files to Create**:
  - `src/main.tsx`, `src/App.tsx`, `src/router.tsx` — app shell
  - `src/services/firebase.ts` — Firebase init, `db`, `auth`
  - `src/features/{auth,staff,staffGroups,tasks,templates,rules,emailQueue}/` — 7 feature modules
  - `src/components/{layout,ui}/` — shared layout and UI components
  - `src/utils/{dueDateUtils,ruleEngine,placeholders}.ts` — business logic
  - `scripts/send-emails.ts` — cron email sender (Node.js, runs in GitHub Actions)
  - `scripts/package.json` — separate `package.json` for script dependencies (firebase-admin, nodemailer)
  - `.github/workflows/deploy.yml` — GitHub Pages build and deploy
  - `.github/workflows/send-emails.yml` — daily cron for email sending
  - `vite.config.ts`, `tsconfig.json`, `CLAUDE.md`, `.env.example`
  - `firestore.rules` — Firestore security rules
- **Existing Patterns to Follow**:
  - `.claude/skills/formik-patterns` — all CRUD forms use Formik + Yup
  - `.claude/skills/core-components` — design tokens for all spacing/colour/typography
  - `.claude/skills/react-ui-patterns` — loading/error/empty state pattern on every data-fetching page
  - `.claude/skills/testing-patterns` — TDD + factory functions for business logic utilities
- **External Dependencies** (frontend):
  - `firebase` (Firestore + Auth client SDK)
  - `react-router-dom` (HashRouter)
  - `formik`, `yup`
  - `@tiptap/react`, `@tiptap/starter-kit`
  - `react-select` (multi-select and tree picklists)
- **External Dependencies** (cron script):
  - `firebase-admin` (Firestore Admin SDK, service account auth)
  - `nodemailer` (Gmail SMTP)
  - `tsx` (TypeScript executor for GitHub Actions)

---

## Implementation Steps

### Milestone 1: Project Foundation

1. **Scaffold Vite + React + TypeScript project, configure GitHub Pages, and create CLAUDE.md**
   - **Files**: `package.json`, `vite.config.ts`, `index.html`, `tsconfig.json`, `.github/workflows/deploy.yml`, `CLAUDE.md`, `.env.example`, `.gitignore`
   - **What to do**: Run `npm create vite@latest . -- --template react-ts`. Set `base: '/new_email_reminder/'` in `vite.config.ts`. Add `gh-pages` package with a `deploy` npm script. Create GitHub Actions `deploy.yml` that triggers on `push` to `main`, runs `npm ci && npm run build`, and deploys `dist/` to the `gh-pages` branch. Create `CLAUDE.md` documenting the stack, feature module list, and critical rules.
   - **Dependencies**: None
   - **Effort**: S
   - **Complexity**: Low
   - **Risks**: `base` path mismatch causes a blank page on GitHub Pages — must exactly match the repo name slug.

2. **Initialise Firebase, write Firestore security rules, and create the admin allowlist**
   - **Files**: `src/services/firebase.ts`, `.env.example`, `firestore.rules`
   - **What to do**: Create a Firebase project; enable Firestore and Google Auth. Export `db` and `auth`. Write `firestore.rules` requiring `request.auth != null && exists(/databases/$(database)/documents/admins/$(request.auth.token.email))`. Create `admins` collection with one example document (document ID = admin Gmail address e.g. `admin@example.com`, field `{ "addedAt": <timestamp> }`).
   - **Dependencies**: Step 1
   - **Effort**: S
   - **Complexity**: Low
   - **Risks**: Firestore rules use `request.auth.token.email` — confirm Google Sign-In populates this claim (it always does for Firebase Auth Google provider).

3. **Build app shell: routing, layout, and admin allowlist auth guard**
   - **Files**: `src/App.tsx`, `src/main.tsx`, `src/router.tsx`, `src/components/layout/Sidebar.tsx`, `src/components/layout/PageLayout.tsx`, `src/features/auth/LoginPage.tsx`, `src/features/auth/AuthGuard.tsx`, `src/hooks/useAuth.ts`
   - **What to do**: Set up `HashRouter` with all feature routes behind `<AuthGuard>`. `useAuth` subscribes to `onAuthStateChanged` and checks `admins/{email}` in Firestore. `AuthGuard` shows login, "Access denied", or the child route. `Sidebar` navigation for all 6 modules.
   - **Dependencies**: Steps 1–2
   - **Effort**: M
   - **Complexity**: Medium
   - **Risks**: Show loading spinner during the async allowlist check to prevent flash of "Access denied".

### Milestone 2: Data Management Modules

4. **Implement Staff Group management (CRUD + parent picklist + tree display)**
   - **Files**: `src/features/staffGroups/StaffGroupList.tsx`, `src/features/staffGroups/StaffGroupForm.tsx`, `src/services/firestore/staffGroups.ts`, `src/types/staffGroup.ts`
   - **What to do**: Firestore collection `staffGroups` `{ name, description, parentId: string|null }`. Tree view list. Parent picklist excludes current group and descendants (prevent circular reference). Formik + Yup.
   - **Dependencies**: Step 3
   - **Effort**: M
   - **Complexity**: Medium
   - **Risks**: Must filter descendants from parent picklist options.

5. **Implement Staff management (CRUD + group multi-select picklist)**
   - **Files**: `src/features/staff/StaffList.tsx`, `src/features/staff/StaffForm.tsx`, `src/services/firestore/staff.ts`, `src/types/staff.ts`
   - **What to do**: Firestore collection `staff` `{ fullName, staffNo, email, contactEffectiveDate: Timestamp, groupIds: string[] }`. `react-select` isMulti for groups. Formik + Yup with email format and positive integer validation.
   - **Dependencies**: Step 4
   - **Effort**: M
   - **Complexity**: Low
   - **Risks**: Standardise on Firestore `Timestamp` for all date fields.

6. **Implement Group Task management (CRUD + conditional field visibility)**
   - **Files**: `src/features/tasks/TaskList.tsx`, `src/features/tasks/TaskForm.tsx`, `src/services/firestore/tasks.ts`, `src/types/task.ts`, `src/utils/dueDateUtils.ts`
   - **What to do**: Firestore collection `groupTasks` `{ name, description, staffGroupId, dueType: 'fixed'|'depend', fixDueDate?, staffField?, offset?, unit? }`. Conditional field rendering based on `dueType`. Yup `.when()` conditional required validation. `dueDateUtils.ts` exports `calculateDependDueDate(baseDate, offset, unit): Date`.
   - **Dependencies**: Step 4
   - **Effort**: M
   - **Complexity**: Medium
   - **Risks**: Yup conditional validation — fields must not be required when hidden.

### Milestone 3: Email Content and Scheduling

7. **Implement Email Templates management (WYSIWYG + placeholder buttons + live preview)**
   - **Files**: `src/features/templates/TemplateList.tsx`, `src/features/templates/TemplateForm.tsx`, `src/features/templates/TemplatePreview.tsx`, `src/services/firestore/templates.ts`, `src/types/template.ts`, `src/utils/placeholders.ts`
   - **What to do**: Firestore `emailTemplates` `{ subject, content: HTML }`. TipTap for content. Two-column layout: editor left, live preview right. Placeholder buttons (`{{task_name}}`, `{{staff_full_name}}`, `{{due_date}}`, `{{staff_email}}`) append to the focused field. Use `onMouseDown + preventDefault` to keep editor focus when clicking placeholder buttons.
   - **Dependencies**: Step 3
   - **Effort**: L
   - **Complexity**: High
   - **Risks**: TipTap `insertContent` requires editor to retain focus — use `onMouseDown + e.preventDefault()` on placeholder buttons.

8. **Implement Rules management**
   - **Files**: `src/features/rules/RuleList.tsx`, `src/features/rules/RuleForm.tsx`, `src/services/firestore/rules.ts`, `src/types/rule.ts`
   - **What to do**: Firestore `rules` `{ name, trigger: 'staff'|'task', targetId: string|'all', dateField, offset, unit, templateId, cc?, bcc? }`. Multi-step form: trigger → target → dateField → offset/unit → template → CC/BCC. Formik + Yup.
   - **Dependencies**: Steps 5, 6, 7
   - **Effort**: L
   - **Complexity**: High
   - **Risks**: `ruleEngine.ts` is the core business logic — define and test it as a pure function independently.

### Milestone 4: Email Queue and Cron Sender

9. **Implement email queue generation and queue management page**
   - **Files**: `src/features/emailQueue/EmailQueuePage.tsx`, `src/services/firestore/emailQueue.ts`, `src/utils/ruleEngine.ts`, `src/types/emailQueue.ts`
   - **What to do**: Firestore `emailQueue` `{ status, to, subject, content, scheduledFor, sentAt?, error?, ruleId, templateId }`. `ruleEngine.ts` is a pure function: `evaluateRules(rules, staff, tasks, today): EmailQueueEntry[]`. "Regenerate Queue" button writes with deterministic doc ID (hash of `ruleId + email + date`) for idempotency. `onSnapshot` for real-time updates. Cancel button sets `status: 'cancelled'`.
   - **Dependencies**: Step 8
   - **Effort**: L
   - **Complexity**: High
   - **Risks**: Use deterministic document ID to prevent duplicates from multiple "Regenerate" runs.

10. **Build daily GitHub Actions cron script for email sending via Gmail SMTP**
    - **Files**: `scripts/send-emails.ts`, `scripts/package.json`, `scripts/tsconfig.json`, `.github/workflows/send-emails.yml`
    - **What to do**: Firebase Admin SDK initialised from `FIREBASE_SERVICE_ACCOUNT` secret. Query `emailQueue` for `status == 'pending' && scheduledFor <= now`. For each entry, send via Nodemailer Gmail SMTP with `GMAIL_USER` and `GMAIL_APP_PASSWORD` secrets. Update document to `sent` or `failed`. Cron: `0 8 * * *`. Add `workflow_dispatch` for manual runs. Handle partial failures (one failure must not abort the batch).
    - **Dependencies**: Step 9
    - **Effort**: M
    - **Complexity**: Medium
    - **Risks**: Gmail free 500/day limit; 2FA required for App Password; partial batch failure handling.

### Milestone 5: Polish and Deployment

11. **Finalise GitHub Pages deployment pipeline**
    - **Files**: `.github/workflows/deploy.yml`, `vite.config.ts`
    - **What to do**: Confirm all `VITE_FIREBASE_*` secrets mapped in build step. Set GitHub Pages source to `gh-pages` branch in repository settings.
    - **Dependencies**: Steps 1–10
    - **Effort**: XS
    - **Complexity**: Low
    - **Risks**: GitHub Actions secrets must exactly match `VITE_`-prefixed variable names.

12. **Write unit tests for business logic utilities**
    - **Files**: `src/utils/dueDateUtils.test.ts`, `src/utils/ruleEngine.test.ts`, `src/utils/placeholders.test.ts`
    - **What to do**: Vitest tests for `calculateDependDueDate` (all 4 units, negative offsets, month boundaries), `evaluateRules` (all rule/target combinations), `replacePlaceholders`. Factory functions `getMockStaff`, `getMockTask`, `getMockRule`.
    - **Dependencies**: Steps 6, 8, 9
    - **Effort**: M
    - **Complexity**: Medium
    - **Risks**: None — all targets are pure functions.

**Total Effort Estimate**: ~4–6 days of focused development

---

## Alternatives Considered

1. **Firebase Cloud Functions** — Not chosen: requires paid email API; user confirmed GitHub Actions cron is preferred.
2. **GitHub Actions Cron + Gmail SMTP (Nodemailer)** ✅ — **Chosen**: no paid email API; uses own Gmail; version-controlled; transparent via Actions log.
3. **EmailJS (client-side)** — Not chosen: exposes API key in bundle; no background scheduling.

---

## Definition of Done

- [ ] `npm run build` completes with no TypeScript errors
- [ ] App loads at `https://<owner>.github.io/new_email_reminder/` — all routes reachable
- [ ] Google Sign-In works; non-allowlisted account sees "Access denied"; allowlisted account reaches dashboard
- [ ] `admins` collection has example document; Firestore rules enforce allowlist
- [ ] All 6 CRUD modules: correct loading/empty/error states
- [ ] All forms validate with Formik + Yup; inline errors on invalid submit
- [ ] Task form conditional fields work correctly
- [ ] Email template WYSIWYG saves/restores HTML; placeholders append; live preview renders
- [ ] "Regenerate Queue" is idempotent
- [ ] Queue page: real-time updates, cancel works
- [ ] `send-emails.yml` cron succeeds; emails arrive; queue docs update to `sent`
- [ ] All utility unit tests pass via `npm test`
- [ ] `deploy.yml` succeeds on push to `main`

---

## Risks & Mitigation

1. **Gmail daily send limit (500/day)** — Impact: Medium. Mitigation: Switch to Google Workspace SMTP relay if volume grows (config change is one line).
2. **Gmail App Password requires 2FA** — Impact: Medium. Mitigation: Document setup steps in `CLAUDE.md`; fall back to OAuth2 if 2FA not available.
3. **GitHub Actions cron timing drift** — Impact: Low. Mitigation: Script sends all `scheduledFor <= now` (not just today), self-healing drift. Add `workflow_dispatch` for manual runs.
4. **Flash of "Access denied" during allowlist check** — Impact: Low. Mitigation: Show loading spinner while both auth state and `admins` doc check are in flight.
5. **Duplicate queue entries from multiple "Regenerate" runs** — Impact: Medium. Mitigation: Deterministic Firestore doc ID via hash of `ruleId + email + date`; use `setDoc` with merge.

---

## Prerequisites (manual, outside codebase)

Before starting implementation:
1. Create Firebase project in Firebase Console; enable Firestore (production mode) and Google Auth
2. Enable 2FA on the Gmail sender account; generate an App Password (Google Account → Security → App Passwords)
3. Add GitHub Actions repository secrets:
   - `FIREBASE_SERVICE_ACCOUNT` — full service account JSON from Firebase Console → Project Settings → Service Accounts
   - `GMAIL_USER` — sender Gmail address (e.g. `sender@gmail.com`)
   - `GMAIL_APP_PASSWORD` — the generated App Password
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_STORAGE_BUCKET`
   - `VITE_FIREBASE_MESSAGING_SENDER_ID`
   - `VITE_FIREBASE_APP_ID`
4. In `admins` Firestore collection, create a document with ID = your Gmail address and field `{ "addedAt": <current timestamp> }`
