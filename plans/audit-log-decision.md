# Decision: Audit Logging

**Date:** 2025-07  
**Status:** Decided — Not implementing at this stage

---

## Context

During the MAGI deliberation review of this project, real-time audit logging was identified as a potential improvement — specifically, recording who created, edited, or deleted records in Firestore (staff, groups, tasks, templates, rules, emailQueue).

---

## Options Considered

### Option A: Full Audit Log Collection
- Add an `auditLog` Firestore collection
- Write an entry on every create / update / delete across all entities
- Entries would store: `actorEmail`, `action`, `targetCollection`, `targetId`, `before`, `after`, `timestamp`

**Pros:**
- Full tamper-evident history of all admin actions
- Useful for compliance in organisations with HR policy governance

**Cons:**
- Additional write on every mutation (~1 extra write per admin action)
- No query interface planned — logs would be write-only junk unless a UI is built
- Firestore free tier (50k reads/day, 20k writes/day) is materially consumed by audit writes for no current user value
- Firebase Auth already provides a sign-in audit trail via the Firebase console
- No current requirement from project stakeholders for audit trail

### Option B: Timestamp Fields Only (`createdAt`, `updatedAt`)
- Already implemented on all documents
- Sufficient for "when was this last changed" queries
- Zero cost overhead

**Pros:** Already done; lightweight; satisfies the majority of temporal audit needs  
**Cons:** Does not capture who changed it or what changed

### Option C: Defer — Implement on Demand
- Keep the architecture clean (no audit coupling in service layer)
- Revisit if a specific compliance requirement is raised

---

## Decision

**Implement Option B (already done) + defer Option A.**

Rationale:
1. This is a small-team admin tool with Google SSO — only allowlisted admins can make changes, reducing the need for a defensive audit trail.
2. Firestore's built-in `createdAt`/`updatedAt` fields already answer the primary temporal questions.
3. Building an audit log UI is significant scope not requested.
4. The architecture isolates all writes in `src/services/firestore/` — if audit logging is required later, it can be added as a decorator layer in those service files without touching components.

---

## Future Work (if required)

If audit logging becomes a requirement:
1. Add a `src/services/firestore/auditLog.ts` service with `writeAuditEntry(entry)`.
2. Call it inside each service module's mutating functions (create, update, delete).
3. Build a read-only `/audit` admin page with date-range filtering.
4. Add Firestore security rules to prevent audit log tampering (allow write from authenticated users only; disallow update/delete).
