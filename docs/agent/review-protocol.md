# Review protocol

L3 changes require an independent review before they are considered done.

1. The current cycle must have exactly one Phase 01, 04, and 05 document whose
   basename and single `Cycle-Stem` declaration outside fenced code blocks are identical. Ticket substrings,
   unrelated branch numbers, and recent-file/mtime fallback are not review identity.
2. An independent reviewer assesses the change. The reviewer runtime is
   resolved by `sage doctor`:
   - same-runtime clean-context via `sage review --packet-file <packet> --host <active_host>`
     (recommended local opt-out or policy off), or
   - opposite-runtime review (cross_model on + reachable). If
     `cross_model.reviewer.model` is configured, `sage cross-check` passes it explicitly
     to the peer CLI; otherwise the peer CLI default remains in effect.
   The peer runtime is whichever installed host is not the one currently executing —
   resolved from the process environment, never from a shared `both` state. A pinned
   `runtime.active_host` that disagrees with the running process is reported and ignored, so a
   host can never review its own work; when the running host cannot be determined, the profile
   value is the fallback. The same-runtime command must match the running host and must emit
   process/host/model/mode/status evidence. By default, a missing CLI, timeout,
   nonzero exit, or unparseable output leaves the review incomplete: BLOCKED, or
   PARTIAL when findings were preserved. A human may explicitly choose
   `sage cross-check --packet-file <packet> --on-peer-failure same-runtime` for
   this invocation. Unless policy is `required`, only `timeout`, `usage_limit`,
   `exit_nonzero`, and `startup_failed` permit a fallback; a missing CLI,
   rejected control flags, or unparseable output do not. Each invocation attempts
   the peer first, then at most one fresh host process with timeout
   `max(1, timeout // 2)` seconds. No per-round retry counter is enforced.
   A successful fallback is COMPLETE_DEGRADED with actual mode same_runtime
   (same_runtime_degraded if controls were violated). A failed fallback ends with
   PARTIAL if the fallback preserved partial findings, otherwise BLOCKED; any
   peer partial findings were printed separately before the fallback ran.
   An intentional same-runtime selection is not degraded
   merely because it uses the same runtime. The CLI records fallback evidence;
   it does not validate a separate human-approval record.
3. The review outcome is recorded in a review/plan document.

## Personal overlay observations in Phase 05

Keep a small table with target, relative source path, observed SHA-256, and delivery
(`host`, `worker`, or `reviewer packet`). Use actual `overlay-local` responses and
`SAGE_LOCAL_OVERLAY_REF` lines emitted by the review CLI. Only delivered guidance counts;
other files scanned for validation are not active. Deduplicate the same path/hash, but
record both hashes if the file changed between calls. Never rescan current files to invent
past usage. Record `none` only when absence of personal usage was confirmed; if references were
lost, record `UNRECORDED`. Do not put personal bodies, secrets, or user absolute paths in
shared Phase 05 documents. This is an agent-authored observation, not a new gate, approval
receipt, immutable snapshot, or complete replay record.

Never preappend shared or personal reviewer additions to a headless review packet:
the CLI is their sole loader, even when a host delegates the reviewer.
The headless CLI validates personal inputs before peer execution. If a personal reviewer
exists, it appends same-target shared additions followed by personal additions once each.
The host's personal `skills/sage-review.md` is not reviewer persona text. Each fallback
starts from the original packet; existing mode/status/fallback policy stays unchanged.

## Acceptance evidence gate

Review is not only a code-quality check. It must verify whether explicit user
requirements were converted into evidence:

1. Read the exact same-`Cycle-Stem` Phase 01 acceptance matrix outside fenced code blocks.
2. Read the exact same-`Cycle-Stem` Phase 04 acceptance evidence table outside fenced code blocks.
3. Require every matrix/evidence ID to be well formed and unique, reject Phase 04
   IDs not declared by Phase 01, and require evidence for every required Phase 01 ID.
4. Treat required items marked `FAIL` or `NOT TESTED` as blocking findings. An exact,
   active L3 waiver may defer only `NOT TESTED`; keep it unresolved in the review and
   record its reason, scope, remaining evidence, confirmer, and waiver ID. Never rewrite it as PASS.
5. Allow `N/A` only with an explicit out-of-scope/deferred/user-approved reason.
6. Do not record `Final Status: APPROVED` while required acceptance evidence is
   missing or unresolved.
7. Record exactly one anchored `Final Status: APPROVED | FAIL | BLOCKED` declaration
   outside fenced code blocks. Replace template placeholders; duplicate declarations,
   code examples, and free-text substrings are invalid.

How a change is matched to its review document is a project policy
(`profile.risk.l3_review_strategy`). Strategy candidates are preserved under
`sage_harness/hooks/strategies/`; until one is selected, L3 changes are
blocked (safe default — the gate cannot confirm a review it cannot locate).

## Review packet

The packet is what an independent reviewer process (`sage cross-check` / `sage review`) sees.
It runs in an empty scratch directory with process controls, and `sage` prepends a fixed
reviewer contract (exploration budget, output contract, repository root). The reviewer judges
from the packet first and reads the repository only for what a specific claim needs, so the
packet decides both the depth and the cost of the review. Aim for roughly 60K tokens or less.

Include:
- **Review contract summary** — the verdict vocabulary and severity definitions. Not the raw
  rule, profile, or skill documents: the reviewer re-reading them found nothing and cost the
  most.
- **Propositions** — Phase 01 requirements and Phase 02 invariants rewritten as true/false
  statements the reviewer must judge (e.g. "the set marked recoverable is the same set that is
  reset"). Not the raw plan documents.
- **Verification summary** — what Phase 03/04 already ran and the results, so the reviewer
  does not re-run tests or builds.

  Include each command, exit code, short observed output, check/acceptance-ID scope, and
  skipped or unavailable evidence. Link retained source results rather than copying entire
  logs. Unknown execution counts/scopes stay unknown. Exit 0 or a project-wide build is not
  proof of every acceptance ID. Use NOT TESTED for an ID missing its required evidence;
  keep raw NO_EVIDENCE/UNKNOWN in evidence/notes, not as new acceptance statuses.
- **Diff hunks plus the full body of every changed function.**
- **Context map** — one hop out from the change: callers, callees, and the models / DTOs /
  storage signatures they touch, as `file:line`. Defects that live outside the diff (a caller
  that reads a different snapshot, a replica read mixed with a primary decision) are found
  through this map.

Across rounds of one cycle keep the packet body unchanged and append the round delta at the end
(fixed prefix keeps the prompt cache warm). When host refuters dispute a peer-only P0/P1, the
dispute and its evidence go into the next round's delta.

- **Decisions and residuals** — generated by `sage review-loop ledger render`, never retyped.
  It carries scope decisions and known pre-existing defects (added with `sage review-loop ledger
  add`), residual findings, refuted findings with their reasons, and recorded decisions across
  every run of the cycle. A decision that was retyped by hand into a new run's packet is how an
  "out of scope" ruling disappeared and came back as a P0.

## Adversarial review-rework loop (Loop A)

When `profile.pdca.review_loop.enabled` is true and the change is L2/L3, Phase 05 runs
as an adversarial loop instead of a single pass. The `sage-review` skill drives it; this
section is the contract it follows.

Per round (up to `review_loop.max_iterations[risk]` per run, and `review_loop.max_cycle_rounds[risk]`
across every run of the cycle — default L3 5 · L2 3):

1. **FIND** — exactly one reviewer per `review_loop.lenses` over the full diff (parallel,
   divergent; do not sub-divide a lens by component/file) plus an opposite-runtime peer
   when cross-model is resolved. Findings are deduped by `(file, line-bucket, lens,
   claim-hash)` so resurfaced items don't churn.
2. **REFUTE** — exactly `review_loop.refuters` refuters run for the round; each judges ALL
   fresh findings in one batched pass (not one refuter per finding — that fanned out to
   refuters×findings subagents and re-read each file per finding). A finding is dropped only
   when refuting votes `> refuters/2` (strict majority, tallied per finding); a tie survives,
   so with `refuters: 2` one refuter cannot drop a finding alone. Refuters bias to "refuted when
   uncertain", so weak findings drop; a wrongly-dropped real issue is caught by the human
   BLOCKED path. A P0/P1 raised only by the cross-model peer is not dropped by host refuters
   alone — the dispute goes into the next round's packet for the peer to re-check.
3. **TRIAGE** — surviving findings are classified `within_design` vs `architecture_change`.
   An `architecture_change` at L3 stops the loop and escalates to a human (never auto-reworked).
4. **TERMINATION** (`sage review-loop next`, fixed priority): architecture escalation →
   BLOCKED(BLOCKED_ARCH); token budget hit → BLOCKED(BUDGET_TOK); run iteration cap hit →
   APPROVED(CONVERGED) if no survivors, else BLOCKED(BUDGET_ITER); cycle round cap hit →
   APPROVED(CONVERGED) if no survivors, else **ASK(CYCLE_CAP)**; no survivors →
   APPROVED(CONVERGED); otherwise continue. `dry_rounds` consecutive empty rounds remain a valid
   APPROVED(DRY) close. At `ASK` no round may be recorded until the user decides: continue
   (`decide --cycle continue --extend N`, recorded in the audit), approve the residual
   (user-authorized early completion, also allowed at BUDGET_ITER) or stop (BLOCKED(CYCLE_CAP)).
   Each round's findings are recorded as a sidecar (`round --findings-file`, schema
   `sage.review-round/1`, kept under `.sage/review-rounds/`); the audit stores its sha256, the
   derived counts and receipt, and the working-tree delta since the previous round. Pass
   `--lens-receipts` for the configured lenses actually completed; missing coverage cannot
   establish policy-2 confirmation.
   **Blocking convergence** (`converge_on: blocking`, opt-in, read from the run's open
   snapshot): Critical P2 is never auto-fixed. New blocking CLI runs pin internal policy 2:
   continue P0/P1 and other automatic-rework blockers without a Critical user-response gate.
   After a complete round with those blockers zero and only Critical pending, perform one
   complete confirmation round. New P0/P1/other blockers return to rework; new Critical joins
   the final list without restarting confirmation. Dedup is only for new discovery: explicitly
   carry/review every active Critical's five-field origin in `critical_review`; missing/empty/
   counts-only coverage cannot delete it. `critical_inventory.active` and this round's `terminal`
   transitions preserve history; refutation/reclassification require evidenced strict majorities.
   Partial lenses, timeout, unexplored or pending refutation are not confirmation. Preserve Fast
   minimums and caps. Before confirmation, cap/budget exits report a partial inventory and
   unverified areas; BLOCKED BUDGET_ITER/CYCLE_CAP remains possible, without automatic extension.
   Only then **ASK(CRITICAL_P2)** with the final snapshot, origin, claim/category/location/impact/
   fix scope, first/follow-up review and terminal history. Keep the run open and not APPROVED.
   Record actual per-item answers using `decide --finding <id>
   --claim <claimprefix>@<finalroundhashprefix> --fix|--accept` (displayed 12@12; round prefix
   minimum 12). Partial answers keep remaining items at ASK and prohibit another round/approval.
   `fix` needs independent closure verification; `accept` applies only to the same origin/claim/
   impact and preserves user words/decision round across runs. Changed impact needs new judgment.
   Only carried Critical in policy-2 blocking without all-P2 severity blocking may use
   `status: fixed`: exact origin/claim/impact and recorded user fix authority, plus `critical_review.resolution`
   with nonempty actual-change `change` and `verification` votes (`refuter`, unique; `verdict:
   verified|unverified|uncertain`; nonempty `reason`). Verified votes must be a strict majority
   of max(configured refuters, received unique verifiers), with that item's `refute_pending: false`. Preserve
   terminal `fixed`, resolution/evidence and original decision; repaired is not `refuted` and
   REFUTE votes do not stand in for verification. Incidental-repair claims without exact fix
   authority remain active for final user judgment. General/legacy behavior is unchanged; generic
   counts conservatively retain fixed until v2 validation. Audit-only close consumers recheck
   the common verdict on the prefix immediately before close; an APPROVED label/hash chain
   alone cannot bypass blockers.
   Legacy version-absent runs keep immediate ASK/plain claim prefixes (8+); never rewrite audits.
   No new public option/command. `all` and all-P2 blocking retain existing behavior. Compaction
   resumes the common `loop_verdict`, without duplicate runs or invented authority.
   "Converged" becomes: blocking findings
   (P0/P1 and other severity_block survivors + undecided or fix-decided critical P2) = 0, no pending refutation,
   no unexplored lens, and a sidecar receipt. With survivors left that is
   APPROVED(**CONVERGED_RESIDUAL**), recorded as reduced assurance `REDUCED_BY_POLICY`; Phase 05
   and 06 carry the same four markers as an early completion, with that value. A loop bound to a
   Fast run keeps going until the Fast minimum rounds even when it converged earlier.
5. **REWORK + re-validate** — exclude Critical without the user's exact recorded `fix`
   authorization. The remaining `within_design` survivors are reworked within the approved
   design; executed checks in `verify-changes.sh` and `sage validate` must PASS before
   the next round. Command or validation failure retains the existing retry rule. Under
   blocking convergence a non-blocking survivor is fixed only locally (no new state, lock,
   marker, protocol or background process) and otherwise stays residual; a blocking finding
   whose fix needs such a mechanism is `architecture_change`. A rework lists what it closes
   (`closes`) and the next round records whether each closed (`closure`). Pre-existing defects
   (`preexisting`, `exposure`) are dropped as `out_of_scope_preexisting` into the ledger unless
   this change touched them or changed their reach — a P0/P1/critical one stays when it did.
   If rework changes acceptance coverage, update Phase 03 and Phase 04 before
   the next review pass.

   For the runner's PASS requirement, apply `verification-protocol.md` **Runner outcomes
   and scope**: NO_EVIDENCE/exit 0 alone is not a command failure and does not itself trigger
   rework retries. It does not certify a required check. Preserve skipped scope
   and unresolved acceptance through the next review; the existing approval/waiver policy
   remains unchanged. This is evidence interpretation, not a new exit-code or gate policy.

Determinism boundary: the loop *body* (find/refute/rework) is judgement and runs in the
host runtime. SAGE owns the deterministic gates only — round counters, budget, termination,
and the append-only audit trail (`.sage/loop_audit.jsonl`, recorded via `sage review-loop`).
The hard backstop is unchanged: the report←approve hook blocks Phase 06 until Phase 05
records `APPROVED`. The loop never relaxes that gate; it adds audited find→refute→rework
rounds in front of it. Configuration values live only in `profile.pdca.review_loop`
(validated fail-closed by `sage doctor`/`sage validate`).

When `profile.verification.acceptance.enabled` is true, the report gate warns for L2 and
blocks for L3/unknown if Phase 04 lacks evidence or has unresolved required statuses.
Only an explicit `sage acceptance-waiver` grant for the exact L3 cycle and required ID
can turn `NOT TESTED` into a residual warning. Use the declared Cycle-Stem, including Korean
names, and the required ID from Phase 01. In a Fast composite, use the embedded Phase 01
matrix. This gate reads recorded status and audit
markers; it does not infer product quality or user identity by itself.

## User-requested cancellation (nonapproval)

Only when the user explicitly stops the review, run:

```sh
sage review-loop abort --run-id <id> --reason '<user reason>' --confirmed-by '<user>' --confirm USER_STOPPED
```

Do not invent user intent or a confirmer. This writes `loop_close` with `BLOCKED/USER_STOPPED`, not approval, finding acceptance/fix, or a cap extension. Existing rounds, usage and unresolved Critical origins remain. It works at zero rounds, CONTINUE, ASK or STOP, but refuses damaged records and already closed runs. Confirmation is a local self-assertion, not identity authentication. Keep Phase05/06 nonapproved; do not fill absent reviewer execution with a successful reviewer.

For Fast, first stop every live same-stem review run explicitly, then retry `sage fast-cycle abort`. Fast abort and normal close refuse while a live review remains and do not automatically stop it. When opening a Fast review, explicitly pass the exact active Fast `--lenses`; the runtime checks its active ID and snapshots its minimum rounds under the lock.

For effective policy2, `next` and close use the run-open thresholds/early-completion configuration. Valid incomplete lens/unexplored evidence at the iteration ceiling may close `BLOCKED/BUDGET_ITER`; it cannot approve. Follow the evidence-specific diagnostic instead of fabricating another round or extending the ceiling.

Before recording USER_STOPPED, upgrade the package and project assets together (`sage upgrade --check`, then `sage upgrade --apply`). The CLI and public writer reject old/partial active runtime assets. Older readers are incompatible with USER_STOPPED histories: finish the affected stem using the new assets or restore the new assets after rollback; never delete audit lines to make an old reader accept them.
