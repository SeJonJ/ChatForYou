---
id: sage-review
kind: skill
# CORE skill (neutral). Review mode resolved by sage doctor from profile.
# CORE framework bootstrap asset: hand-shipped by `sage install`, NOT manifest-tracked.
# The manifest/claims/validate loop is reserved for project-authored skills
# (spec + claims + render hash) created via the generate/extract flow.
---

## Overlay catalog selector (mandatory)

If the current boundary supplies `SAGE_OVERLAY_UNAVAILABLE_V1` for this root/role, it invalidates all earlier overlay bodies. Pause this SAGE workflow, explain the input problem, and allow diagnosis/user-directed source repair under the existing independent gates. Never shorten, split, migrate, or omit invalid overlay content automatically. Resume only after the next boundary supplies a valid current catalog.

Current overlay target: `sage-review`. Before acting, use the current boundary's supplied
schema-version-2 catalog for the actual checkout `root` and `role: root`, with a definite
`generation`. Use only `targets["sage-review"]` references into `sources`; each source has
`path`, `sha256`, and the exact delivered `content`. The applicable source order is:
`skills/sage-review/shared` → `skills/sage-review/personal`. Include only present sources; an absent slot adds no guidance.

Mandatory CORE, project policy, and independent gates take precedence over shared additions,
which take precedence over personal additions. Later entries do not automatically override
earlier ones. Other targets' bodies may be visible in the same context; do not apply them.
Catalog presence is never a skill invocation, Fast selection/conversion, or user approval.
Use the delivered content without a separate root-skill `overlay-local` fetch. Do not embed
personal bodies in shared/global renders, manifests, or permanent caches.

The current boundary's catalog, including an empty `sources`/`targets` catalog, replaces prior
catalog guidance. Do not revive historical content, infer freshness from hashes/mtime, or use
another checkout's sources. If the current root, role, generation/boundary, or active target is
missing or ambiguous, stop and request a context/input fix instead of guessing a recent target.
After compaction, manual skill reselection is not successful automatic recovery. Repeated
copies of the same generation/source are the same guidance, not instructions to repeat steps.

On nested plan/team/review invocation, use that child's own fixed target view rather than
merging the parent's sources; on return, resume this parent's view. This contract adds no
target stack database. Keep actual delivery path/hash references from this boundary for handoff;
a catalog supply list does not prove that every listed target was applied or complied with.

## intent
Run Phase-05 independent review: invoke the reviewer agent (same-runtime clean
context or opposite-runtime cross-model, as resolved by sage doctor) and produce
a structured review report for the current implementation cycle.

## when_to_use
- After implementers complete code and qa completes testing (Phase-04 done)
- Before merging or tagging any L3 change (mandatory sign-off)
- When the user says "/sage-review", "phase-05", "독립 검토", "Phase-05 리뷰",
  or "cross-model review"

## Compaction recovery (preserve the active workflow)

Compaction is host-managed; this skill never requires a manual `/compact` at a
phase boundary. During an active turn, continue after automatic compaction without
waiting for user input solely because compaction occurred. An idle manual compact
may still require the host's next request; do not require a special `continue` phrase.

- First establish which SAGE workflow was already active, then re-evaluate evidence
  inside that workflow. A leftover cycle declaration or snapshot does not start a
  workflow or authorize switching to another one. Leave unrelated work alone; if
  the active task/cycle is unclear, stop and report the ambiguity.
- Read the current catalog and phase documents. If a snapshot exists, run the supplied
  `sage context restore --active-cycle=<stem>` from the hook and read its verified
  briefing. For a user-supplied exact packet, use `sage context restore --snapshot <path>`. Its
  `Next-Phase` is a historical boundary hint, never a completed-work verdict.
  A stale, corrupt, unsafe or rejected packet is a hard stop: never delete it,
  regenerate it to bypass rejection, or treat it as absent. Only genuine absence
  permits document-based recovery without a packet; never guess unwritten decisions.
- When compaction snapshots are enabled, refresh the snapshot for the last genuinely
  completed boundary immediately after modifying a bound document, before the next
  work step, and after each completed review rework round. This refresh is not QA
  completion or review approval. If no boundary has completed, do not invent one.
  A failed snapshot/restore is a reported failure, not a request to compact or continue.
- Keep ownership and running workers; do not duplicate dispatches or open review runs.
  Retain verification failures, BLOCKED, pending ASK, budgets and all existing gates.
  Compaction never approves work, chooses Fast, or changes host/global settings.
- A 06 document alone is not completion. Resume only missing write-back, depth review,
  retro/check, closing snapshots and declaration cleanup under the existing Done
  contract; once closing evidence is complete, report rather than restarting work.

## procedure
0. Resolve the conversation language once: an explicit `--lang ko|en` on this skill's
   invocation, then `interface.language` in `sage/project-profile.local.yaml`, then `ko`.
   Every question, proposal, progress note, warning and summary uses it; machine values
   and Phase 00–06 `Document-Language:` prose do not. Document prose includes section headings
   and list labels, except `## 5. Done Criteria` and `## 6. Done Criteria Revision Log`, which a
   parser reads by their exact string. See `docs/agent/language-policy.md`.
1. Read the effective shared/local profile — `options.cross_model` resolves the review mode
   (`required` always uses `sage cross-check` and blocks when the peer is unavailable;
   recommended local opt-out or `off` uses clean-context same-runtime via `sage review`);
   `pdca.review_loop` resolves pass
   vs loop. `cross_model.reviewer.model` (optional) and `cross_model.effort` (default
   `high`) are passed to the peer CLI by `sage cross-check`; without reviewer.model the
   peer CLI default model remains in effect. Build one UTF-8 review packet as described under
   **Review packet** in `docs/agent/review-protocol.md` (propositions, context map,
   verification summary — not raw rule or plan documents). Invoke exactly
   one deterministic command: `sage cross-check --packet-file <packet>` for cross-model, or
   `sage review --packet-file <packet> --host <active_host>` for same-runtime. A COMPLETE status
   requires review body plus `REVIEWER_PROCESS`, `REVIEWER_HOST`, `REVIEWER_MODEL`,
   `REVIEWER_ACTUAL`, and `REVIEWER_STATUS` evidence from the CLI.
2. Read `docs/agent/review-protocol.md` — the authoritative output format + loop contract.
3. Choose pass vs loop:
   - `review_loop.enabled` false/absent, or risk L0/L1 → single-pass reviewer invocation.
   - `review_loop.enabled: true` + risk L2/L3 → adversarial review-rework loop (Loop A).
4. Resolve exactly one cycle from the phase-document basename plus its single matching
   `Cycle-Stem` outside fenced code blocks; do not use branch-number substrings or recent-file/mtime fallback.
   Single-pass: invoke the `reviewer` agent in the resolved mode with same-stem plan doc path(s),
   implementer summary (changed files, unit tests), qa findings, and the Phase 01/04
   acceptance matrix/evidence. Report findings verbatim.
5. Loop A (find→refute→triage→rework→terminate): drive rounds per review-protocol.md;
   record each boundary with `sage review-loop` (open with exact `--cycle-stem <stem>`,
   then round/close). After each round call
   `sage review-loop next` for the deterministic continue/stop recommendation. Counters,
   budget, and termination are SAGE-owned (deterministic); judgement (find/refute/rework)
   runs in-host. `open` binds the run to the declared cycle (refused when none resolves), and
   rounds are counted per cycle across runs; at `cfg.max_cycle_rounds[risk]` (default L3 5 ·
   L2 3) `next` prints `ASK kind=CYCLE_CAP` and the user chooses continue (`sage review-loop
   decide --cycle continue --extend N`), residual approval (step 8) or stop
   (`close --result BLOCKED --reason CYCLE_CAP`); `round` is refused until then. A run stopped
   at its own `max_iterations` (`BUDGET_ITER`) is closed as `next` printed and the cycle
   continues on a new run with the same stem. Each round
   passes its findings as a sidecar (`round --findings-file`, schema `sage.review-round/1`) so
   counts and the severity receipt are derived, not typed. The packet's decisions-and-residuals
   section is generated by `sage review-loop ledger render`. User decisions are written into the
   phase document where they are made.
   architecture_change at L3 → BLOCKED_ARCH (human escalation), never auto-reworked.
   Blocking convergence (`review_loop.converge_on: blocking`, opt-in; the open snapshot decides):
   a critical P2 (`critical_p2` categories) is never auto-fixed. New blocking CLI runs pin
   internal policy 2: keep reworking P0/P1 and other automatic-rework blockers without asking
   for Critical input. Once those blockers are zero in a complete round, perform one complete
   confirmation round. New P0/P1 or other blockers return to rework; new Critical findings join
   the final list without restarting confirmation. New-discovery dedup never removes a prior
   active Critical: carry all five origin fields and explicitly review every active item.
   Only after confirmation and the Fast minimum does `next` print `ASK kind=CRITICAL_P2`.
   Report the final snapshot and record each user choice with `sage review-loop decide
   --finding <id> --claim <claimprefix>@<finalroundhashprefix> --fix|--accept` (copy the displayed
   12@12 token; final-round prefix must be at least 12 characters). Partial decisions keep the
   remaining ASK open and forbid another round/approval. `fix` authorizes rework, not resolution;
   independently verify the fix. Only a carried Critical in policy 2 blocking (without all-P2
   severity blocking) may resolve as `status: fixed`: preserve its origin/claim/impact and exact
   user fix authority; supply `critical_review.resolution.change` (actual change evidence) and
   `.verification` votes (`refuter`, `verdict: verified|unverified|uncertain`, nonempty `reason`).
   Distinct `verified` votes must be a strict majority of max(configured refuters, received
   unique verifiers), with `refute_pending: false` on that item. Store terminal outcome `fixed`, resolution/evidence and the original
   decision; do not label a repaired defect `refuted`. Generic/legacy finding behavior stays
   unchanged; generic counting conservatively treats fixed as surviving until v2 validation.
   A claimed incidental repair without exact fix authority stays active for final user judgment.
   Audit-only approval also rechecks the common verdict immediately before close; a claimed
   APPROVED/hash chain alone cannot authorize it. `accept` applies only to the same origin, claim and impact.
   Caps/budgets never extend automatically: report partial inventory and unverified areas;
   policy 2 permits BLOCKED BUDGET_ITER/CYCLE_CAP before confirmation. Preserve Fast minimums.
   Version-absent legacy runs keep immediate ASK and plain claim prefixes; do not rewrite them.
   Compression resumes the common `loop_verdict` state without a duplicate run or fresh authority.
   Nothing surviving is still
   `CONVERGED`. With findings surviving but no blocking finding left (P0/P1 and other severity_block survivors +
   undecided or fix-decided critical P2 = 0, no pending refutation, no unexplored lens, a sidecar
   receipt), `next` prints `CONVERGED_RESIDUAL`; that
   close records `REDUCED_BY_POLICY` and Phase 05/06 carry the four reduced-assurance markers.
   Non-blocking survivors get local fixes only, otherwise stay residual; a pre-existing finding
   (`preexisting`, `exposure`) is dropped as `out_of_scope_preexisting` into the ledger, and a
   P0/P1/critical one only when its `exposure` is `unchanged`.
6. Phase 01/04 acceptance IDs must be well formed, unique, and match exactly; missing
   required IDs, unknown Phase 04 IDs, and `FAIL` block `APPROVED`. `NOT TESTED` also
   blocks unless an exact active L3 waiver preserves the row as residual evidence;
   never convert it to PASS. Use `N/A` only with explicit reasoning.
7. Before an APPROVED close, require Phase 00 Done Criteria to be valid and fully resolved,
   and require every affected phase to carry the current `Done-Criteria-Revision`. BLOCK /
   BLOCKED on an L3 change → record in the plan doc and stop (no release until cleared).
   The report←approve hook (06←05 APPROVED) is the deterministic backstop — never bypass it.
8. Early completion (`review_loop.early_completion.enabled` only, and only while `next`
   recommends `CONTINUE` or stopped at a ceiling the user decides — `STOP BUDGET_ITER` or
   `ASK CYCLE_CAP`; never at `BUDGET_TOK` or `BLOCKED_ARCH`): `close --reason USER_AUTHORIZED_EARLY` with authorization-reason,
   confirmed-by and the confirmation token — all from the user in that turn, never inferred.
   Rounds carry `--survived-by-severity` whose total equals `--survived`. It waives no blocker:
   zero rounds, `severity_block` survivors, architecture escalation, unresolved Done Criteria,
   acceptance FAIL, a required NOT TESTED without an exact waiver, audit damage and binding
   mismatch all still block. Failed build/test/lint has no engine-readable receipt — the agent
   must not close early over one. The Phase-05 document records the four reduced-assurance
   markers with the audit's values, including the `(configured max: <max>)` ceiling; the value,
   not the presence, is what triggers the check.
9. Record the outcome under `## Phase-05 Review` (Loop A: include Review Loop Iterations
   table + audit run_id). Write exactly one `Loop-Run: <run_id>` line outside fenced code blocks in the Phase-05 doc so the
   06←05 audit gate (report_gate_enforce) can bind the report to this closed APPROVED run.
   Copy the exact `Phase00-Hash: sha256:...` printed by an APPROVED `review-loop close`
   into the same Phase-05 document; never calculate or infer a different hash in prose.
   Record exactly one anchored `Final Status: APPROVED | FAIL | BLOCKED` line outside
   fenced code blocks and replace every placeholder before Phase 06 is written in a separate change.

## advisory_scope
- role_boundary: does not implement or modify code; orchestrates reviewer/implementer only
- uses: reviewer agent, project-profile.yaml, review-protocol.md, `sage review-loop` CLI
- cross_model: resolved by policy; required peer failure is BLOCKED, while recommended local opt-out/off uses active-host headless
- review_loop: deterministic gates (counters/budget/termination/audit) SAGE-owned; the loop
  never bypasses the report←approve (06←05) backstop
- convention_doc: docs/agent/review-protocol.md
- overlay: optional checkout-local shared/personal additions arrive through the current catalog; mandatory CORE/project policy and independent gates remain authoritative

## runtime_bindings
- claude: .claude/skills/sage-review/SKILL.md (repo — Claude Code auto-discovers)
- codex:  $CODEX_HOME/skills/sage-review/SKILL.md or .codex/skills/sage-review/SKILL.md (explicit global or project-local install scope)

## drift_checks
- conformance: procedure step 1 (profile check incl. review_loop) and step 4/5 (reviewer
  invocation / Loop A drive) must be present

## Delegated worker overlays (separate role packet)

Do not forward the root catalog to workers. When delegating an eligible worker, query that
worker's own kind/id with `sage overlay-local --kind agent --id <worker-id> --root <project-root>`
and pass its validated content and actual target/path/sha256 references in the existing role
packet, alongside the role's shared guidance. Never read raw personal files after a loader error.
For `sage review` / `sage cross-check`, never preappend shared or personal reviewer additions:
the CLI loads them once and emits `SAGE_LOCAL_OVERLAY_REF`. This role-specific CLI path does
not replace automatic delivery of this root skill's shared/personal sources.

## Verification evidence

Apply `verification-protocol.md` **Runner outcomes and scope** in Standard, Fast
and rework. Preserve executed/skipped scope and required NOT TESTED evidence.
NO_EVIDENCE/exit 0 alone is not command failure, an automatic rework retry reason,
or required-check PASS. Keep the existing approval/waiver rules unchanged.

## User-requested cancellation (nonapproval)

Only when the user explicitly stops the review, run:

```sh
sage review-loop abort --run-id <id> --reason '<user reason>' --confirmed-by '<user>' --confirm USER_STOPPED
```

Do not invent user intent or a confirmer. This writes `loop_close` with `BLOCKED/USER_STOPPED`, not approval, finding acceptance/fix, or a cap extension. Existing rounds, usage and unresolved Critical origins remain. It works at zero rounds, CONTINUE, ASK or STOP, but refuses damaged records and already closed runs. Confirmation is a local self-assertion, not identity authentication. Keep Phase05/06 nonapproved; do not fill absent reviewer execution with a successful reviewer.

For Fast, first stop every live same-stem review run explicitly, then retry `sage fast-cycle abort`. Fast abort and normal close refuse while a live review remains and do not automatically stop it. When opening a Fast review, explicitly pass the exact active Fast `--lenses`; the runtime checks its active ID and snapshots its minimum rounds under the lock.

For effective policy2, `next` and close use the run-open thresholds/early-completion configuration. Valid incomplete lens/unexplored evidence at the iteration ceiling may close `BLOCKED/BUDGET_ITER`; it cannot approve. Follow the evidence-specific diagnostic instead of fabricating another round or extending the ceiling.

Before recording USER_STOPPED, upgrade the package and project assets together (`sage upgrade --check`, then `sage upgrade --apply`). The CLI and public writer reject old/partial active runtime assets. Older readers are incompatible with USER_STOPPED histories: finish the affected stem using the new assets or restore the new assets after rollback; never delete audit lines to make an old reader accept them.
