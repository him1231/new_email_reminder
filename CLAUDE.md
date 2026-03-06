# CLAUDE.md — Email Reminder Admin App

## Overview

This is a React + Vite + TypeScript single-page admin application deployed to GitHub Pages.
It uses Firestore as its database and Firebase Auth (Google Sign-In, allowlist-gated) for authentication.
A daily GitHub Actions cron job sends emails via Gmail SMTP (Nodemailer). There is no dedicated backend server.

---

## Stack

- **Frontend**: React 18, Vite 5, TypeScript, React Router v6 (HashRouter)
- **Forms**: Formik + Yup validation
- **WYSIWYG**: TipTap
- **Picklists**: react-select
- **Database**: Firebase Firestore
- **Auth**: Firebase Auth (Google Sign-In)
- **Email**: Nodemailer + Gmail SMTP (`scripts/send-emails.ts`)
- **Cron**: GitHub Actions `.github/workflows/send-emails.yml` (daily 08:00 UTC)
- **Hosting**: GitHub Pages (`gh-pages` branch, base path `/new_email_reminder/`)
- **Tests**: Vitest + Testing Library

---

## Directory Structure

```
src/
  components/layout/   Sidebar, PageLayout
  features/            One folder per feature module (auth, staff, staffGroups, tasks, templates, rules, emailQueue)
  hooks/               useAuth
  services/
    firebase.ts        Firebase init — exports db, auth
    firestore/         One file per Firestore collection (service layer)
  types/               TypeScript interfaces for all Firestore documents
  utils/               Pure business logic (dueDateUtils, ruleEngine, placeholders)
scripts/               Node.js cron email sender (runs in GitHub Actions)
plans/                 All planning documents — save new plans here before implementing
```

---

## Critical Rules

### General
- **NEVER hard-code colours, spacing, or font sizes.** Always use CSS custom properties or the token map from `.claude/skills/core-components`.
- All forms **must use Formik + Yup** — see `.claude/skills/formik-patterns`.
- All data-fetching components **must follow the loading/error/empty state pattern** — see `.claude/skills/react-ui-patterns`.
- All business logic utilities must be **pure functions** and **unit-tested** — see `.claude/skills/testing-patterns`.
- **Never commit `.env.local` or real secrets.** Document all required env vars in `.env.example`.

### Routing
- Use `HashRouter` throughout — GitHub Pages does not support server-side routing.
- All admin routes are wrapped in `<AuthGuard>`.

### Authentication
- Auth uses Firebase Auth Google Sign-In.
- After sign-in, check `admins/{email}` Firestore document. If it does not exist, show "Access denied" and sign the user out.
- Firestore security rules **also** enforce the allowlist server-side — client-side check is not the only protection.

### Firestore
- All dates are stored as Firestore `Timestamp` objects, never as ISO strings or Unix numbers.
- Each collection has a dedicated service module in `src/services/firestore/`.
- Use deterministic document IDs (hash/string-key) for the `emailQueue` collection to ensure idempotency.

### Email Cron (scripts/)
- The cron script uses the **Firebase Admin SDK** (service account), never the client SDK.
- All secrets (`FIREBASE_SERVICE_ACCOUNT`, `GMAIL_USER`, `GMAIL_APP_PASSWORD`) come from GitHub Actions environment variables — never hard-coded.
- The script must process emails sequentially and handle per-email failures without aborting the whole batch (try/catch per email, not surrounding the loop).
- Gmail free tier: ~500 emails/day. Log a warning if the batch exceeds 400.

---

## Firestore Collections

| Collection | Purpose |
|---|---|
| `admins` | Allowlist of admin Gmail addresses (doc ID = email) |
| `staffGroups` | Staff groups with optional parent (tree hierarchy) |
| `staff` | Individual staff members |
| `groupTasks` | Tasks assigned to a staff group with fixed or relative due dates |
| `emailTemplates` | WYSIWYG email templates with placeholder support |
| `rules` | Scheduling rules that trigger emails based on staff/task dates |
| `emailQueue` | Queue of emails to send (pending/sent/failed/cancelled) |

---

## Email Template Placeholders

Defined in `src/utils/placeholders.ts`:

| Placeholder | Value |
|---|---|
| `{{staff_full_name}}` | Staff member's full name |
| `{{staff_email}}` | Staff member's email address |
| `{{staff_no}}` | Staff member's staff number |
| `{{task_name}}` | Name of the task |
| `{{due_date}}` | Formatted due date of the task |
| `{{days_until_due}}` | Number of days until due |

---

## Environment Variables

All `VITE_FIREBASE_*` variables are required in `.env.local` for local development.
See `.env.example` for the full list and instructions.

For the cron script (`scripts/`), the following **GitHub Actions secrets** are required:
- `FIREBASE_SERVICE_ACCOUNT` — service account JSON
- `GMAIL_USER` — sender Gmail address
- `GMAIL_APP_PASSWORD` — Gmail App Password (not the account password)

---

## Planning

Before starting any significant feature or change:
1. Save a plan to `plans/` in Markdown format
2. Reference `.claude/skills/` for implementation patterns
3. Answer all open questions before writing code

---

## Git Conventions

- Main branch is `main` — protected (no direct commits enforced by `.claude/hooks/`)
- Branch naming: `feat/feature-name`, `fix/issue-description`, `chore/task-description`
- Commit messages: imperative, present tense (e.g. `Add staff group CRUD`, `Fix date comparison in ruleEngine`)
