# New Email Reminder

A staff deadline alert system — an admin single-page application built with **React + Vite**, deployed to **GitHub Pages**, backed by **Firestore**, and using a **daily GitHub Actions cron** to send reminder emails via **Gmail SMTP**.

---

## What it does

- Manage **staff**, **staff groups**, and **group tasks** with configurable due dates
- Build **email templates** with a WYSIWYG editor and live preview
- Define **scheduling rules** that automatically trigger emails to the right people at the right time
- Monitor the **email queue** (pending / sent / failed / cancelled) in real time
- Emails are dispatched daily by a GitHub Actions cron job — no dedicated server required

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18 + Vite 5 + TypeScript |
| Routing | React Router v6 (`HashRouter`) |
| Forms | Formik + Yup |
| WYSIWYG | TipTap |
| Picklists | react-select |
| Toasts | react-hot-toast |
| Database | Firebase Firestore |
| Auth | Firebase Auth (Google Sign-In, allowlist-gated) |
| Email | Gmail SMTP via Nodemailer + isomorphic-dompurify |
| Scheduling | GitHub Actions cron (`0 8 * * *` UTC) |
| Hosting | GitHub Pages (`gh-pages` branch) |
| Tests | Vitest + Testing Library |

---

## Project Structure

```
new_email_reminder/
├── plans/                         ← All planning documents (see below)
│   ├── email-reminder-app.plan.md
│   ├── comprehensive-improvements.plan.md
│   └── audit-log-decision.md
├── scripts/                       ← GitHub Actions cron email sender
│   ├── send-emails.ts
│   ├── package.json
│   └── tsconfig.json
├── src/
│   ├── components/
│   │   ├── layout/                ← Sidebar, PageLayout
│   │   ├── ConfirmModal.tsx       ← Accessible <dialog>-based confirm modal
│   │   └── ErrorBoundary.tsx      ← React error boundary with fallback UI
│   ├── features/
│   │   ├── auth/                  ← LoginPage, AuthGuard
│   │   ├── staff/                 ← Staff CRUD
│   │   ├── staffGroups/           ← Staff Group CRUD (tree hierarchy)
│   │   ├── tasks/                 ← Group Task CRUD
│   │   ├── templates/             ← Email Template CRUD (WYSIWYG)
│   │   ├── rules/                 ← Rule CRUD (with isEnabled toggle)
│   │   └── emailQueue/            ← Email Queue viewer (retry / cancel all)
│   ├── hooks/
│   │   └── useAuth.ts
│   ├── services/
│   │   ├── firebase.ts            ← Firebase init (db, auth)
│   │   └── firestore/             ← Per-collection service modules
│   ├── types/                     ← TypeScript interfaces
│   └── utils/
│       ├── dueDateUtils.ts        ← calculateDependDueDate()
│       ├── ruleEngine.ts          ← evaluateRules() — core scheduling logic
│       └── placeholders.ts        ← Template placeholder definitions + VALID_PLACEHOLDER_KEYS
├── .github/
│   ├── agents/                    ← AI agent definitions
│   └── workflows/
│       ├── deploy.yml             ← Run tests → Build → Deploy to GitHub Pages
│       └── send-emails.yml        ← Daily cron email sender (with job summary)
├── firestore.rules
├── CLAUDE.md                      ← AI/agent conventions for this project
├── .env.example                   ← Required environment variables
└── vite.config.ts
```

---

## Planning

**All planning documents must be saved in the [`plans/`](./plans/) folder.**

This ensures AI agents and team members can find context for past decisions, understand the architecture, and continue development consistently.

- [`plans/email-reminder-app.plan.md`](./plans/email-reminder-app.plan.md) — Initial full plan: architecture decisions, feature spec, implementation steps, alternatives considered, and definition of done.
- [`plans/comprehensive-improvements.plan.md`](./plans/comprehensive-improvements.plan.md) — MAGI-reviewed improvement plan covering security hardening, architecture resilience, operational reliability, UX quality, and testing (all milestones complete).
- [`plans/audit-log-decision.md`](./plans/audit-log-decision.md) — Decision record: why full audit logging was deferred and how to add it later.

When adding a new feature or significant change, create a new plan file in `plans/` following the same structure before starting implementation. Reference it in your PRs.

---

## Local Development Setup

### Prerequisites

- Node.js 20+
- A Firebase project (Firestore + Google Auth enabled)
- A Gmail account with 2FA and an App Password generated

### 1. Clone and install

```bash
git clone https://github.com/<owner>/new_email_reminder.git
cd new_email_reminder
npm install
```

### 2. Configure environment variables

```bash
cp .env.example .env.local
```

Fill in all `VITE_FIREBASE_*` values from your Firebase project's console (Project Settings → General → Your apps → SDK setup and configuration).

### 3. Start the dev server

```bash
npm run dev
```

The app runs at `http://localhost:5173/new_email_reminder/`.

### 4. Add yourself as an admin

In the Firebase Console, create a document in the `admins` Firestore collection:
- **Document ID**: your Gmail address (e.g. `you@gmail.com`)
- **Fields**: `{ "addedAt": <current date> }`

---

## Deployment

Deployment is automated. On every push to `main`, GitHub Actions:
1. Runs all tests (`npm test -- --run`) — build is blocked if any test fails
2. Builds the app (`npm run build`)
3. Deploys `dist/` to the `gh-pages` branch

The live app is served at: `https://<owner>.github.io/new_email_reminder/`

### Required GitHub Actions Secrets

Add these in **Repository Settings → Secrets and variables → Actions**:

| Secret | Description |
|---|---|
| `VITE_FIREBASE_API_KEY` | Firebase Web API key |
| `VITE_FIREBASE_AUTH_DOMAIN` | e.g. `your-project.firebaseapp.com` |
| `VITE_FIREBASE_PROJECT_ID` | Firebase project ID |
| `VITE_FIREBASE_STORAGE_BUCKET` | e.g. `your-project.appspot.com` |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Firebase sender ID |
| `VITE_FIREBASE_APP_ID` | Firebase app ID |
| `FIREBASE_SERVICE_ACCOUNT` | Full service account JSON (for cron script) |
| `GMAIL_USER` | Sender Gmail address |
| `GMAIL_APP_PASSWORD` | Gmail App Password (not your account password) |

---

## Email Sending (Cron)

The cron job runs daily at **08:00 UTC** via `.github/workflows/send-emails.yml`.

It:
1. Cleans up any `claiming` documents stuck for > 10 minutes (crash recovery)
2. Reads all `pending` documents in `emailQueue` where `scheduledFor <= now`
3. Atomically claims each entry (`pending → claiming`) to prevent duplicate sends across concurrent runs
4. Resolves `{{days_until_due}}` at send time (not at queue generation time)
5. Sanitizes HTML with DOMPurify before sending
6. Sends each via Gmail SMTP (Nodemailer) with up to **3 retry attempts** (exponential backoff: 2s → 4s → 8s)
7. Updates each document to `sent` (with `sentAt`) or `failed` (with `error`)
8. Posts a send/fail summary to the GitHub Actions job summary page

You can also trigger it manually: **GitHub → Actions → Send Emails → Run workflow**.

### Gmail App Password setup
1. Enable 2FA on the sender Google account
2. Go to **Google Account → Security → App Passwords**
3. Generate a password for "Mail"
4. Add it as the `GMAIL_APP_PASSWORD` GitHub secret

> **Gmail daily limit**: ~500 emails/day on free Gmail, ~2,000/day on Google Workspace.

---

## Firestore Security Rules

All collections require the authenticated user's email to exist in the `admins` collection. See [`firestore.rules`](./firestore.rules).

Deploy rules with:
```bash
firebase deploy --only firestore:rules
```

---

## Running Tests

```bash
npm test          # watch mode
npm test -- --run # run once (CI)
```

Tests use **Vitest + Testing Library**. Coverage includes:

- **Unit tests** — `dueDateUtils`, `ruleEngine` (isEnabled flag, unknown dateField handling, `days_until_due` rendering), `placeholders`
- **Component tests** — `AuthGuard`, `RuleList`, `EmailQueuePage`

---

## For AI Agents

- Read `CLAUDE.md` first — it documents all conventions, critical rules, and the cron architecture.
- Read the relevant plan from `plans/` before making significant changes.
- Use the skills in `.claude/skills/` for implementation patterns (Formik, design tokens, loading states, testing).
- When planning a new feature, save the plan to `plans/` before implementing.
- Never hard-code colour, spacing, or typography values — always use design tokens from `core-components` skill.
- All forms must use Formik + Yup (see `formik-patterns` skill).
- All async data pages must follow the loading/error/empty state pattern (see `react-ui-patterns` skill).
