# Comprehensive Project Improvement Plan

**MAGI Deliberation Date:** 9 March 2026
**Mode:** DEEP
**System Confidence:** 81% (High)
**Final Ruling:** APPROVED

---

## MAGI Report Summary

🧠 **MAGI REPORT — Mode: DEEP**

⚗️ **MELCHIOR-1 [Scientist]** — APPROVE (88%)
→ 30 findings verified from file reads. Seven constitute correctness/security defects; remainder are maintainability and UX debts. Tier ordering: security → architecture → UX/testing.

🛡️ **BALTHASAR-2 [Mother]** — CAVEATED → APPROVE with sequencing conditions (81%)
→ Not production-safe in current state. Cron race condition can duplicate emails. Missing ErrorBoundary locks out all admins on render error. Silent rule failures mean emails stop without anyone knowing.

💙 **CASPER-3 [Woman]** — CAVEATED → APPROVE with priority sequencing (88%)
→ The silence is doing the most damage. Human trust is built in small confirmations. Sequence by cost-of-silence first.

🗳️ VOTE: 1 APPROVE / 2 CAVEATED (conditions met by milestone structure)
📊 System Confidence: 81% (High)
🏛️ FINAL RULING: APPROVED

---

## Overview

Five sequential, independently deployable milestones addressing all 30+ findings across security, architecture resilience, operational reliability, UX quality, and testing.

**Hard constraint:** Milestone 1 must be deployed before any production cron run.

---

## Context & Requirements

- **Goal:** Harden, improve, and professionalise the project across all quality dimensions
- **Stack:** React 18, Vite 5, TypeScript, Firebase, GitHub Actions, Gmail SMTP
- **Constraints:** HashRouter, no backend server, Gmail SMTP only, Firebase Admin SDK for cron

---

## Definition of Done

- [x] `firestore.rules` admin read restricted to `request.auth.token.email == email`
- [x] `send-emails.ts` uses Firestore transaction for `pending → claiming → sent/failed`
- [x] `days_until_due` computed at send time in cron, not at queue generation time
- [x] `EmailQueueEntry` TypeScript type includes `updatedAt` and `claiming` status
- [x] `getStaffDateField()` logs a warning for unknown fields and handles all `STAFF_DATE_FIELDS` dynamically
- [x] Startup validates all `VITE_FIREBASE_*` vars before rendering
- [x] CC/BCC Yup validator splits and validates each address individually
- [x] `ErrorBoundary` wraps the React app root
- [x] All route components loaded with `React.lazy()`
- [x] `Rule` type and service include `isEnabled: boolean`; ruleEngine filters disabled rules
- [x] `npm test -- --run` added as a required CI step in deploy workflow; all tests green
- [x] `react-hot-toast` installed; all form saves show success/error toasts
- [x] `ConfirmModal` component created; all `window.confirm()` calls replaced
- [x] All list pages have a working search/filter input
- [x] `EmailQueuePage` displays rule name and template name (not raw IDs)
- [x] "Retry failed" and "Cancel All Pending" actions present in EmailQueuePage
- [x] Placeholder validation warns on unknown `{{...}}` patterns at rule-save time
- [x] All icon-only action buttons have `aria-label` with item name
- [x] SMTP retry (3 attempts, exponential backoff) implemented in `send-emails.ts`
- [x] Cron workflow posts send/fail summary
- [x] Cascade delete warnings shown before deleting a group or template referenced by other records
- [x] `isomorphic-dompurify` sanitizes HTML content in `send-emails.ts` before send
- [x] Component smoke tests for `AuthGuard`, `EmailQueuePage`, `RuleList` pass
- [x] New `ruleEngine` unit tests for `isEnabled`, unknown fields, and `days_until_due` accuracy pass
- [x] Audit log decision documented in `plans/audit-log-decision.md`
- [x] All existing Vitest tests still pass
- [x] No new TypeScript errors

---

## Milestone 1 — Critical Security & Data Defects

*Gate: Must be deployed before any production cron run.*

### Step 1 — Harden `firestore.rules` admin enumeration
- **File:** `firestore.rules`
- Change `admins/{email}` read from `request.auth != null` to `request.auth.token.email == email`
- **Effort:** XS | **Complexity:** Low

### Step 2 — Fix cron race condition with `claiming` status
- **File:** `scripts/send-emails.ts`
- Add Firestore transaction: atomically check `status === 'pending'` → set `status: 'claiming'`
- On success: update to `sent`; on failure: revert to `pending`
- Add `updatedAt` to `failed` branch
- Add cleanup for stuck `claiming` docs (> 10 min → reset to `pending`)
- **Effort:** S | **Complexity:** Medium

### Step 3 — Add `updatedAt` and `claiming` to `EmailQueueEntry` type
- **File:** `src/types/emailQueue.ts`
- Add `updatedAt?: Timestamp`, add `'claiming'` to `EmailStatus`
- **Effort:** XS | **Complexity:** Low

### Step 4 — Fix `days_until_due` to compute at send time
- **Files:** `src/utils/ruleEngine.ts`, `scripts/send-emails.ts`
- Remove `days_until_due` from `buildStaffPlaceholders()` — leave `{{days_until_due}}` unreplaced in stored content
- Replace it in `send-emails.ts` at send time from `scheduledFor`
- **Effort:** S | **Complexity:** Medium

### Step 5 — Generalise `getStaffDateField()` with warning logs
- **File:** `src/utils/ruleEngine.ts`
- Replace hardcoded check with dynamic `STAFF_DATE_FIELDS` lookup
- Log `console.warn` for unrecognised fields
- **Effort:** S | **Complexity:** Low

### Step 6 — Startup environment variable validation
- **File:** `src/main.tsx`
- Validate `VITE_FIREBASE_*` vars before rendering; show error page if missing
- **Effort:** XS | **Complexity:** Low

### Step 7 — CC/BCC per-address email validation
- **File:** `src/features/rules/RuleForm.tsx`
- Yup custom validator: split by comma → validate each segment as email
- **Effort:** S | **Complexity:** Low

### Step 8 — Standardise `placeholders.ts` key convention
- **File:** `src/utils/placeholders.ts`
- Add JSDoc documenting key format contract
- Export `VALID_PLACEHOLDER_KEYS` set for use in validation
- **Effort:** XS | **Complexity:** Low

---

## Milestone 2 — Architecture Resilience

### Step 9 — Add `ErrorBoundary`
- **Files:** `src/components/ErrorBoundary.tsx`, `src/App.tsx`
- Class component with fallback UI and reload button
- **Effort:** S | **Complexity:** Low

### Step 10 — Add `isEnabled` flag to `Rule`
- **Files:** `src/types/rule.ts`, `src/utils/ruleEngine.ts`, `src/services/firestore/rules.ts`, `src/features/rules/RuleForm.tsx`, `src/features/rules/RuleList.tsx`
- Default `true`; filter in ruleEngine; toggle in UI
- **Effort:** M | **Complexity:** Medium

### Step 11 — Lazy load all routes
- **File:** `src/router.tsx`
- `React.lazy()` + `<Suspense>` for all feature pages
- **Effort:** S | **Complexity:** Low

### Step 12 — CI vitest gate
- **File:** `.github/workflows/deploy.yml`
- Add `npm test -- --run` before build
- **Effort:** XS | **Complexity:** Low

### Step 13 — Warning logs for skipped rules
- **File:** `src/utils/ruleEngine.ts`
- `console.warn` when template not found; when empty target arrays
- **Effort:** XS | **Complexity:** Low

### Step 14 — Fix `TASK_DATE_FIELDS` misuse in `RuleForm.tsx`
- **File:** `src/features/rules/RuleForm.tsx`
- Hide date field selector when `trigger === 'task'`
- **Effort:** S | **Complexity:** Low

### Step 15 — Template list order by `updatedAt desc`
- **File:** `src/services/firestore/templates.ts`
- Change `orderBy('subject')` → `orderBy('updatedAt', 'desc')`
- **Effort:** XS | **Complexity:** Low

---

## Milestone 3 — Operational Reliability

### Step 16 — SMTP retry logic
- **File:** `scripts/send-emails.ts`
- Max 3 attempts, exponential backoff (2s → 4s → 8s, max 10s)
- **Effort:** S | **Complexity:** Medium

### Step 17 — Cron monitoring summary
- **File:** `.github/workflows/send-emails.yml`
- Add `if: always()` summary step; optional Slack webhook
- **Effort:** S | **Complexity:** Low

### Step 18 — Cascade delete safety warnings
- **Files:** `src/services/firestore/staffGroups.ts`, `src/services/firestore/templates.ts`, `src/services/firestore/staff.ts`, `src/features/staffGroups/StaffGroupList.tsx`, `src/features/templates/TemplateList.tsx`
- Pre-deletion reference queries; show warnings in ConfirmModal
- **Effort:** M | **Complexity:** Medium
- **Dependencies:** ConfirmModal (Step 20)

---

## Milestone 4 — UX Quality

### Step 19 — Toast notification system
- **Dependency:** `npm install react-hot-toast`
- **Files:** `src/main.tsx`, all Form components
- Replace silent navigate-after-save with `toast.success/error`
- **Effort:** M | **Complexity:** Low

### Step 20 — ConfirmModal component
- **Files:** `src/components/ConfirmModal.tsx`, `src/components/ConfirmModal.module.css`
- `<dialog>` element, focus trap, accessible
- Replace all `window.confirm()` calls
- **Effort:** M | **Complexity:** Medium

### Step 21 — Search/filter on all list pages
- **Files:** All 5 list pages
- Client-side filter input, debounced 150ms
- **Effort:** M | **Complexity:** Low

### Step 22 — Rule/template names in EmailQueuePage
- **File:** `src/features/emailQueue/EmailQueuePage.tsx`
- Load rule and template lookup maps; display names not IDs
- **Effort:** S | **Complexity:** Low

### Step 23 — Retry failed & bulk cancel in EmailQueuePage
- **Files:** `src/features/emailQueue/EmailQueuePage.tsx`, `src/services/firestore/emailQueue.ts`
- "Retry" button per failed row; "Cancel All Pending" bulk action; date range filter
- **Effort:** M | **Complexity:** Medium

### Step 24 — Placeholder validation at rule-save time
- **Files:** `src/features/rules/RuleForm.tsx`, `src/utils/placeholders.ts`
- Warn on unknown `{{...}}` patterns; validate against `VALID_PLACEHOLDER_KEYS`
- **Effort:** S | **Complexity:** Medium

### Step 25 — `aria-label` on all icon-only action buttons
- **Files:** All 6 list/page components
- `aria-label="Edit [name]"`, `aria-label="Delete [name]"`, etc.
- **Effort:** S | **Complexity:** Low

---

## Milestone 5 — Testing & Observability

### Step 26 — Component smoke tests
- **Files:** `AuthGuard.test.tsx`, `EmailQueuePage.test.tsx`, `RuleList.test.tsx`
- **Effort:** L | **Complexity:** High

### Step 27 — ruleEngine unit tests update
- **File:** `src/utils/ruleEngine.test.ts`
- Tests for `isEnabled`, unknown `dateField`, `days_until_due` accuracy
- **Effort:** S | **Complexity:** Low

### Step 28 — DOMPurify sanitization in cron
- **Files:** `scripts/send-emails.ts`, `scripts/package.json`
- Install `isomorphic-dompurify`; sanitize `content` before send
- **Effort:** S | **Complexity:** Low

### Step 29 — Audit log decision document
- **File:** `plans/audit-log-decision.md`
- Document personal data scope, obligations, and implementation approach
- **Effort:** S | **Complexity:** Low

---

## Risks & Mitigation

| Risk | Impact | Likelihood | Mitigation |
|---|---|---|---|
| `claiming` leaks if cron crashes | High | Low | Cleanup query at startup resets stuck docs > 10 min |
| DOMPurify strips legitimate TipTap HTML | Medium | Medium | Tune ALLOWED_TAGS; test with representative output |
| Firestore index needed for `updatedAt` ordering | Low | Medium | Create in Firebase console before deploying |
| GDPR audit log required post-launch | High | Medium | Document decision in Milestone 5 before go-live |

---

## Open Questions

1. Has the cron job ever run in a live environment? (Affects urgency of Step 2)
2. Are staff records bound by GDPR/PDPA? (Affects Step 29 audit log decision)
3. Is a Slack webhook configured for Step 17?
