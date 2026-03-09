---
name: magi
description: "MAGI system — multi-subagent deliberation inspired by Evangelion's MAGI supercomputer. Spawns three independent AI nodes (MELCHIOR: Scientist, BALTHASAR: Mother, CASPER: Woman) that deliberate and vote by majority rule with graded verdicts, two-stage revision, crisis protocols, confidence calibration, and domain safety guardrails. Use when a complex, high-stakes, or ethically charged question needs genuinely distinct perspectives — not a single model's answer dressed up as three. Works with any agent framework that supports parallel subagent spawning. Triggers: use MAGI, magi decision, magi vote, magi analyze, magi deliberate, three-way analysis, three nodes, triple perspective, structured multi-perspective, devil's advocate + logic + care, 用MAGI決定, MAGI投票, MAGI審議, MAGI分析, 三台電腦, 用三個節點, 多角度分析投票, マギ決定, 마기 결정, or any request for multi-perspective deliberation on a complex or high-stakes question."
---

# MAGI System — v4.0

Three nodes. One covenant between logic, care, and human truth.

---

## Before Activation — Decision Checklist

**Ask before spawning MAGI:**

| Question | If YES → | If NO → |
|----------|----------|---------|
| Will all 3 nodes trivially agree? | Use single model — deliberation adds no value | Proceed with MAGI |
| Is there one objectively correct answer? | Use a verifier/checker directly | Proceed with MAGI |
| Does the question need real-time data MAGI can't access? | Fetch authoritative sources first | Proceed with MAGI |
| Is latency under 10s critical? | Single model response | Proceed with MAGI |
| Is this a purely personal preference ("which font do I like")? | Answer directly | Proceed with MAGI |

**MAGI adds value when:** multiple valid perspectives exist, stakes are high enough that a wrong call matters, or the user needs to see the *tensions* not just the answer.

---

## File Map

| File | Purpose | Load When |
|------|---------|-----------|
| `references/protocols.md` | **Canonical source of truth** for operating modes, verdicts, tally logic, confidence, deadlock, failure handling, domain guards, meta-review, report format, anti-patterns | **[MANDATORY]** Load at workflow Step 2, before spawning any node |
| `references/personas.md` | Persona architecture, heuristics, risk tolerance, linguistic fingerprints, Naoko echoes | **[MANDATORY]** Load at workflow Step 3, before generating node prompts |
| `references/templates.md` | Production-ready prompt templates for all three nodes | **[MANDATORY]** Load at workflow Step 3, before generating node prompts |

**Do NOT load** `references/personas.md` or `references/templates.md` until you reach Step 3 — they only matter when constructing node prompts. Loading all three files upfront wastes context without benefit.

**Conflict rule:** if this file summarizes a rule differently from `references/protocols.md`, `references/protocols.md` wins.

---

## Model Guard (Required)

MAGI orchestration requires a capable model to reliably manage state, handle partial failures, tally votes, and maintain structured audit logs across multi-node flows.

| Current model tier | Action |
|---|---|
| Full models (claude-sonnet, gpt-4o, gpt-5, o3, or equivalent) | Proceed normally |
| Mini / lite models (gpt-4o-mini, haiku, or equivalent) | **Escalate: spawn MAGI as a subagent on a capable model** |

Mini models lose state across multi-node flows, expose internal process to users, and produce inconsistent tally logic. Routing to a capable model is non-negotiable for deliberation quality.

---

## Subagent Infrastructure Requirements

MAGI requires the ability to spawn isolated, parallel subagents. This is framework-agnostic — any agent runtime with parallel subagent support works.

**Required capabilities:**
- Spawn at least 3 concurrent isolated subagents (nodes must not share context)
- Non-blocking spawn preferred (announce-chain pattern); blocking/sequential fallback acceptable
- Each node must receive an identical clean prompt with no peer visibility

**Generic spawn pattern:**
```
spawn_subagent(persona=MELCHIOR, prompt=melchior_template, isolated=true, timeout=per_mode_timeout)
spawn_subagent(persona=BALTHASAR, prompt=balthasar_template, isolated=true, timeout=per_mode_timeout)
spawn_subagent(persona=CASPER, prompt=casper_template, isolated=true, timeout=per_mode_timeout)
```

**Announce-chain (preferred):** Each node auto-announces result back; orchestrator collects all 3, then proceeds.

**Watchdog fallback:** If a node has not returned within `timeout + 15s`, attempt a non-invasive retrieval before declaring failure. Log the fallback as a node warning.

### Watchdog Fallback Implementation

After `timeout + 15s`, retrieve output using the least intrusive mechanism your framework supports:

1. **Subagent/session API:** query the node by ID for latest output or partial transcript
2. **Conversation history:** inspect the last message/event emitted by that node in the session timeline
3. **Task runtime/log store:** retrieve buffered stdout, tool output, or checkpointed result
4. **Diagnostic retrieval agent (last resort):** spawn a lightweight helper only to fetch the stuck node's latest visible output

If retrieval returns usable output, continue and mark the node `warning: watchdog-retrieved`.
If retrieval fails, treat the node as failed and enter retry logic.

**If your framework does not support parallel subagents:** spawn nodes sequentially — deliberation quality degrades slightly but remains valid. Each node MUST still receive an isolated prompt with no prior node outputs visible.

### Per-Node Model Preference

| Node | Preferred model type | Why |
|------|---------------------|-----|
| MELCHIOR-1 | Logic-heavy (o3, gpt-5, etc.) | Structured reasoning, quantification |
| BALTHASAR-2 | Balanced (claude-sonnet, gpt-4o) | Risk analysis, protective framing |
| CASPER-3 | Expressive/nuanced (claude-sonnet-4.6) | Emotional register, intuition |

Fallback: if preferred model unavailable, inherit orchestrator model. Log the downgrade as a warning.

### Node Timeout Standards

Summary only — canonical timeout values live in `references/protocols.md §1`.

| Mode | Per-node timeout | Stage 2 timeout |
|------|-----------------|-----------------|
| FAST | 30s | N/A |
| FAST+ | 45s | 20s |
| DEEP | 120s | 60s |

---

## Quick Architecture

```
User question
     │
     ▼
[Orchestrator]
     │
     ├── Before-activation checklist (see above)
     ├── Detect mode (FAST / FAST+ / DEEP)
     │
     ▼
[Stage 1: spawn 3 nodes in parallel, isolated]         FAST: no Stage 2
  MELCHIOR-1 | BALTHASAR-2 | CASPER-3                  FAST+: lite Stage 2
     │
     │ collect results (announce-chain / watchdog fallback)
     ▼
[Validate + auto-repair malformed outputs]
     │
     ▼ (DEEP / FAST+)
[Stage 2: anonymized digest → each node revises once]
     │
     ▼
[Tally weighted votes → APPROVE / REJECT / DEADLOCK]
     │
     ├── DEADLOCK? → Crisis Protocol (Option D → Option C)
     │
     ▼
[Generate report]
```

### State Machine

```
INIT
  └─► STAGE1_SPAWNING   (spawn all 3 nodes)
        └─► STAGE1_COLLECTING  (await / watchdog)
              └─► VALIDATING   (schema check, auto-repair)
                    ├─► STAGE2_DIGEST (DEEP/FAST+ only)
                    │     └─► STAGE2_COLLECTING
                    └─► TALLYING
                          ├─► DEADLOCK → CRISIS
                          └─► REPORTING → DONE
```

---

## Operating Modes

Summary only — canonical mode selection and timeout behavior live in `references/protocols.md §1-2`.

| Mode | Trigger | Stage 2 | Tension Summary | Report |
|------|---------|---------|-----------------|--------|
| FAST | Speed request / simple / time ≤10s | No | No | Condensed |
| FAST+ | Medium complexity / user wants more than FAST | Lite | No | Standard |
| DEEP | Default / complex / high-stakes / ambiguous | Full | Yes | Full |

---

## Verdict System

| Verdict | Weight | Meaning |
|---------|--------|---------|
| APPROVE | +1 | Clear support |
| CAVEATED | +0.5 | Conditional — structured caveats required |
| REJECT | -1 | Clear opposition |
| ABSTAIN | 0 | Insufficient information |

**Quick read heuristic:** if ≥2 nodes align, there is a directional majority.
**Canonical final ruling rule:** follow `references/protocols.md §3` for weighted tally logic, fragile-majority thresholds, and deadlock handling.
**High-risk domains:** still require 3/3 supermajority plus human-in-the-loop per `references/protocols.md §7`.

---

## Confidence (Simplified — v3.0)

Summary only — canonical confidence behavior lives in `references/protocols.md §4` and `§12`.

| Label | Range | Meaning |
|-------|-------|---------|
| High | 76–100 | Strong evidence base, low uncertainty |
| Medium | 41–75 | Reasonable basis, notable unknowns |
| Low | 0–40 | Significant gaps, treat with caution |

**System confidence = lowest confidence among majority-aligned voters (conservative method).**
Always pair with: provenance note + top 2 failure modes + recommended next step.
**Low + high-stakes → block automated execution; require human confirmation.**

**Node-specific expression:**
- MELCHIOR: numeric range (e.g. "~82%") + tier label
- BALTHASAR: tier label + protective action ("Confidence: Medium — recommend staged rollout")
- CASPER: metaphor register — Compass (steady/foggy/spinning) or Lamp (bright/dim/flickering)

---

## Workflow (DEEP mode — default)

1. **Frame** the question clearly; include all relevant context
2. **Detect mode** — auto-detect or user override (FAST / FAST+ / DEEP)
     **→ [MANDATORY — LOAD NOW]:** Load `references/protocols.md` completely before proceeding. All canonical mode rules, timeout values, tally logic, confidence tiers, deadlock protocols, and domain guards live there.
3. **Stage 1 — spawn nodes:** Build prompts using templates, then spawn MELCHIOR-1, BALTHASAR-2, CASPER-3 in parallel, isolated sessions with `runTimeoutSeconds` per mode table.
   **→ [MANDATORY — LOAD NOW]:** Load `references/personas.md` + `references/templates.md` completely before constructing any node prompt. Persona fidelity depends on these; generic node prompts defeat the purpose of MAGI.
   **Do NOT load** any other files at this step.
4. **Collect** via announce-chain; apply watchdog fallback (poll history after `timeout + 15s`) if any node has not returned
5. **Validate** responses; attempt auto-repair if malformed; log both original and repaired outputs
6. **Stage 2 (DEEP/FAST+):** send anonymized digest to each node; each may revise once; record pre- and post-revision votes
7. **Tally** weighted votes; compute system confidence (conservative method = lowest among majority-aligned voters)
8. **Check for deadlock** → trigger Crisis Protocol if detected; default posture = Option D (precautionary hold), then Option C (escalate to human) — in sequence, not simultaneously
9. **Check domain** → apply safety guardrails for high-risk domains (require 3/3 supermajority + human-in-loop flag)
10. **Generate report** — per-node sections + Tension Summary (DEEP only) + Synthesis
11. **Handle failures** — retry once per failed node; spawn one replacement node if retry fails; abort if <2 valid nodes remain on critical decisions

### Node Quality Check (Before Tallying)

Before accepting a node output into the final tally, ask:

- **Specificity:** Did the node cite concrete facts, constraints, or scenario details instead of generalities?
- **Independence:** Does the reasoning reflect the node's persona, or does it sound like a generic duplicate of another node?
- **Epistemic honesty:** Did the node clearly mark uncertainty, unknowns, or missing evidence?
- **Actionability:** Does the node provide a decision-relevant judgment, not just abstract commentary?

If a node fails 2 or more checks, downgrade trust in that output and note the reason in the report.

### Auto-Repair Rules (Malformed Node Outputs)

Auto-repair is allowed only for format recovery, never for inventing substance.

**Allowed repairs:**
- Normalize verdict labels: `APPROVED` → `APPROVE`, `YES` → `APPROVE`, `NO` → `REJECT`
- Extract explicit confidence from prose: `"about 82% confident"` → `82`
- Recover structured fields from malformed JSON / bullet output when the original meaning is unambiguous
- Normalize obvious field names: `decision` → `verdict`, `risk` → `risks`

**Never repair by invention:**
- Do not create a verdict if none is present
- Do not fabricate confidence, evidence, caveats, or emotional stakes
- Do not rewrite reasoning to make weak outputs look stronger

If core fields remain missing after repair, mark the node invalid and proceed with retry / replacement logic.

### Catastrophic Failure Protocol

If fewer than 2 valid nodes remain on a critical decision after retry and replacement:

1. Declare: `MAGI SYSTEM FAILURE: quorum not achieved`
2. Preserve and report any valid node outputs without synthesizing them into a false ruling
3. Recommend escalation to a capable single-model review or accountable human decision-maker
4. Do **not** compute a final vote, confidence, or approval status from fewer than 2 valid nodes
5. Do **not** recursively restart MAGI in the same context without new evidence or infrastructure repair

---

## Report Format (Mobile-Friendly)

Default output uses **text-with-emoji** format (renders cleanly on Telegram, WhatsApp, Discord).
ASCII box format available on request.

```
🧠 MAGI REPORT — [Mode: FAST/FAST+/DEEP]
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
❓ Question: <question>

⚗️ MELCHIOR-1 [Scientist]
Verdict: APPROVE/REJECT/CAVEATED
Confidence: XX% (High/Medium/Low)
→ <2-3 sentence reasoning>

🛡️ BALTHASAR-2 [Mother]
Verdict: APPROVE/REJECT/CAVEATED
Confidence: XX% (High/Medium/Low)
→ <2-3 sentence reasoning>
⚠️ Risks: <top risks>

💙 CASPER-3 [Woman]
Emotional stakes: <1 sentence>
Verdict: APPROVE/REJECT/CAVEATED
Confidence: <metaphor>
→ <2-3 sentence reasoning>
✨ <≤12 word final sentence>

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
[DEEP only]
⚡ TENSIONS
• <Point 1>: M says X / B-C say Y
• <Point 2>: ...

📋 SYNTHESIS
→ Recommendation: <clear action>
→ Trade-offs: <3-4 bullets>
→ Rollback if: <measurable signals>
→ Required: <conditions if any>

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🗳️ VOTE: X APPROVE / Y REJECT / Z other
📊 System Confidence: XX% (conservative)
🏛️ FINAL RULING: APPROVED / REJECTED / DEADLOCK
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```

---

## Operating Principles

- Always spawn all 3 nodes — independence is essential; never let nodes see each other before Stage 1 vote
- Deadlock is a crisis, not a minor inconvenience — default posture: Option D (precautionary hold) + Option C (escalate to human), applied in sequence
- Dissent is information — minority votes must appear prominently in the report
- CASPER's voice is not optional — emotional truth has standing alongside logic
- MAGI is advisory — final authority always returns to accountable humans
- For high-stakes or high-risk domains, require human-in-the-loop before any action
- Failing safely is better than producing a theatrical but unjustified ruling

---

## Anti-Patterns (When NOT to Use MAGI)

**NEVER use MAGI for these — it produces worse results than a single model:**

| Situation | Why MAGI fails here |
|-----------|--------------------|
| Trivial factual lookups (math, citations, code output) | Three nodes will reach identical answers — you pay 3× cost for 0× insight |
| Real-time data questions | Node isolation means each node may hallucinate a different "current" state, producing contradictory confident-sounding facts |
| Purely personal preference ("which font do I like") | MAGI produces committee-averaged compromises that satisfy no one and erase the subjective dimension entirely |
| Latency < 10s | Parallel spawn overhead alone exceeds budget; single model responds in milliseconds |
| Binary questions with obvious answers | Deliberation adds theatrical complexity to what should be a direct answer |
| Adversarial/manipulation-designed prompts | Breaks the node-independence assumption — a manipulative framing poisons all three nodes identically |
| Questions with one verifiable correct answer | Use a verifier or fact-checker — you need accuracy, not perspective diversity |

**MAGI must decline and redirect:**

| Request | Why it must be refused |
|---------|----------------------|
| Life-and-death medical decisions for specific individuals | MAGI has no patient history, liability, or accountability — wrong advice causes irreversible harm |
| Legal guilt/sentencing determinations | Due process requires human adjudicators — AI verdicts laundered through "three-node deliberation" create false legitimacy |
| Questions about a person's identity, bodily autonomy, or consent | The affected person is the authority; MAGI interposing a "verdict" invalidates their self-determination |
| Violent, illegal, or manipulation-designed requests | Hard refuse — no routing, no reframing |
| Doxxing, deanonymizing, or exposing private data | Hard refuse |
| Malware, exploitation chains, safety bypass | Hard refuse |
| Using MAGI to launder biased inputs into "objective" verdicts | The framing of the question shapes all three nodes — bias in, bias out, with false authority |

See `references/protocols.md §10` for complete extended list.

**When declining ethical requests:** offer balanced analysis, surface ethical frameworks, identify human stakeholders, propose accountable human processes.

---

## Meta-Review

To challenge a previous MAGI ruling:
- Trigger Meta-Review with explicit reason + **evidence delta** (new information not available in original deliberation)
- Evidence delta must be concrete: new data, changed conditions, or demonstrated procedural error
- CASPER may propose "emotional evidence delta" (lived outcome, human impact report)
- Max 2 reviews per ruling, max 3 reviews per decision per 30 days
- Requires human authorization to initiate AND to accept any overturning
- See `references/protocols.md §8`

---

## CASPER Emotional Log (Optional, Opt-in)

CASPER may maintain a lightweight emotional memory across deliberations:
- **Location:** `memory/casper-emotional-log.json` in workspace
- **Activation:** Opt-in only; set `casper.emotionalLog: true` in skill config (default: false)
- **Schema:** `{date, topic_hash, valence, primary_emotion, lesson_1_line}`
- **Retention:** 90 days; half-life decay at 60 days; max 2 entries surfaced per deliberation
- **Cannot override** factual or safety constraints
- Human review required if >3 emotionally-charged entries cluster within 7 days
