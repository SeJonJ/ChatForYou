---
name: sage-review
description: "Run SAGE Phase-05 independent review. Single-pass clean-context/cross-model review by default; runs the adversarial review-rework loop (find→refute→triage→rework→terminate) when pdca.review_loop.enabled. Invoke after implementation and QA complete, before any L3 merge or release tag. Also use when the user says /sage-review, phase-05, 독립 검토, Phase-05 리뷰, or cross-model review."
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

# sage-review — SAGE Phase-05 Independent Review

Do not edit this CORE render directly (the write-guard blocks it and `sage install --force` overwrites it).
- overlay: optional checkout-local shared/personal additions arrive through the current catalog; mandatory CORE/project policy and independent gates remain authoritative. Put broad project review policy in profile/conventions and create genuinely new project assets with `/sage-asset`.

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

## Conversation language (mandatory)

Resolve it once, before the first turn, in this order:

1. an explicit `--lang ko|en` on this skill's invocation,
2. `interface.language` in `sage/project-profile.local.yaml`,
3. `ko`.

Conduct **every** question, proposal, progress note, warning and summary in that language.

Only the conversation takes it. Machine values are never translated — paths, globs, command
strings, component ids, strategy enums, statuses and the fixed schema keys. Phase 00–06 document
prose follows the cycle's `Document-Language:` marker, which is a **separate** decision and may
differ from the conversation. That document prose includes the **human-facing structure** — section
headings, list labels, table headers and checklist text — not just paragraphs; a Korean document
under English headings is the mixed state the marker exists to prevent. The two headings a parser
reads by their exact string, `## 5. Done Criteria` and `## 6. Done Criteria Revision Log`, stay
English in every language. Only `/sage-init` and `/sage-init-local` may persist a language
preference. Full rules: `docs/agent/language-policy.md`.

## Delegated worker overlays (separate role packet)

Do not forward the root catalog to workers. When delegating an eligible worker, query that
worker's own kind/id with `sage overlay-local --kind agent --id <worker-id> --root <project-root>`
and pass its validated content and actual target/path/sha256 references in the existing role
packet, alongside the role's shared guidance. Never read raw personal files after a loader error.
For `sage review` / `sage cross-check`, never preappend shared or personal reviewer additions:
the CLI loads them once and emits `SAGE_LOCAL_OVERLAY_REF`. This role-specific CLI path does
not replace automatic delivery of this root skill's shared/personal sources.

## Read these first (mandatory, in order)

1. `docs/sage_harness/skills/sage-review.md` — authoritative spec: procedure, drift_checks
2. `docs/agent/review-protocol.md` — the reviewer output format + loop contract
3. `sage/project-profile.yaml` — `options.cross_model`, `cross_model.reviewer`, `cross_model.effort`,
   and **`pdca.review_loop`** (lenses, refuters, max_iterations, dry_rounds, budget_tokens)

## Resolve review mode

`sage doctor` resolves it from `options.cross_model` + peer CLI availability (no gstack):
- `options.cross_model: true` AND the peer runtime CLI is available
  (claude-host→`codex`, codex-host→`claude`) → **opposite-runtime review** (cross-model, removes model bias).
  SAGE invokes the peer directly — claude-host runs `codex exec`, codex-host runs `claude -p`
  (both are non-interactive subcommands; do NOT claim codex is "interactive-only").
- Otherwise (cross off, or peer CLI unavailable) → **clean-context same-runtime review**.

Do not invoke the peer ad-hoc. Use the deterministic commands so the fallback is never silent:
- cross_model **true** → `sage cross-check` (invokes the peer, prints its review, emits `REVIEWER_ACTUAL`)
- cross_model **false** → `sage review` (same-runtime, emits `REVIEWER_ACTUAL: same_runtime`)

When cross-model is on and the peer fails at run time (time limit, usage limit, abnormal exit),
`sage cross-check` prints `REVIEWER_BLOCK_REASON: <reason>` and `REVIEWER_STATUS: BLOCKED` — or
`PARTIAL` with the findings the peer had already emitted — and exits non-zero. It does **not**
silently degrade. Falling back to a same-runtime review is a per-round decision the user makes:
rerun with `--on-peer-failure same-runtime`, which prints `REVIEWER_ACTUAL: same_runtime` and
`REVIEWER_STATUS: COMPLETE_DEGRADED` (with `REVIEWER_FALLBACK_REASON`). Read the outcome from
`REVIEWER_STATUS` only — the other `REVIEWER_*` lines are detail. Pass whatever `REVIEWER_ACTUAL` says to
`sage review-loop close --reviewer-actual` so the gate flags a degraded cross-model run. A
`*_degraded` actual means the reviewer did something its process controls should have made
impossible (e.g. spawned a sub-agent) — the round does not count as a clean review. State the
resolved mode before reviewing.

## Choose pass vs loop

- If `pdca.review_loop.enabled` is **false/absent**, OR the change risk is **L0/L1**
  → run the **single-pass review** (next section).
- If `pdca.review_loop.enabled: true` AND risk ∈ **{L2, L3}**
  → run the **adversarial review-rework loop** ("Loop A" section below).

The loop body (find/refute/rework) is judgement and runs here in the host runtime.
SAGE owns only the deterministic gates: the loop counters/budget are recorded via
`sage review-loop`, and the hard backstop is the existing **report←approve** hook
(Phase 06 is blocked until Phase 05 records `APPROVED`). This skill never bypasses
that gate.

---

## Single-pass review (default)

### Gather inputs
1. Plan doc path(s) selected by one exact `Cycle-Stem` equal to each markdown basename
2. Changed files + unit test results (from implementers)
3. QA findings summary (from qa agent)
4. Same-stem Phase 01 acceptance matrix + Phase 04 acceptance evidence table, with
   well-formed unique IDs and exact required-ID coverage

Do not identify a cycle from branch-number substrings or recent-file/mtime fallback.

If any input is missing, block and request it.

### Invoke the reviewer
Hand off to the `reviewer` agent with: review mode, plan doc path, implementation
summary (changed files + test status), QA summary, and acceptance evidence. Instruct it
to produce a report per `docs/agent/review-protocol.md`. Present findings verbatim — do
not filter.

### Handle the verdict
The reviewer's verdict maps to the **Final Status marker the gate reads** (the report←approve
hook looks for the literal `APPROVED`; `Final Status: CLEAR` would be rejected). Always record
one of `APPROVED | FAIL | BLOCKED`:
- Missing/unknown/duplicate acceptance IDs or required items marked `FAIL` block
  `APPROVED`. `NOT TESTED` also blocks unless an exact active L3 waiver preserves
  the row as residual evidence; never convert it to PASS. Use `N/A` only with
  explicit out-of-scope/deferred/user-approved reasoning.
- **CLEAR** → record `Final Status: APPROVED` (reason note: `CLEAR`), proceed
- **BLOCK on L3** → record `Final Status: BLOCKED` (reason: `BLOCK`), STOP (no release/merge until cleared)
- **ADVISORY** → present to the leader; if they accept the result, record `Final Status: APPROVED`
  (reason: `ADVISORY`), otherwise `BLOCKED`

Record exactly one anchored `Final Status: <value>` line outside fenced code blocks.
Remove template placeholders, code examples, and duplicate status declarations. Write
Phase 06 later as a separate change from every 00–05 phase update.

---

## Loop A — adversarial review-rework (when `review_loop.enabled` + L2/L3)

Load `cfg = pdca.review_loop`. Open the audit trail and capture the run id, recording the
**intended** reviewer mode (`cross_model` if `options.cross_model: true`, else `same_runtime`):

```
REQ=$( [ cross_model true ] && echo cross_model || echo same_runtime )
RUN_ID=$(sage review-loop open --risk <L2|L3> --reviewer-requested $REQ --cycle-stem <stem>)
```

For Fast reviews, add the exact active Fast `--lenses <comma-list>` to this open command; see `sage-team-fast`.

`sage review-loop` auto-discovers the project root (the dir holding `sage/project-profile.yaml`),
so it records to the one canonical `.sage/loop_audit.jsonl` regardless of the current working
directory — open/round/close stay on the same trail. Pass the captured `$RUN_ID` to every
subsequent `round`/`close`.

A run is always bound to a cycle. Without `--cycle-stem`, `open` uses the declared cycle
(`SAGE_CYCLE_STEM`, then `.sage/cycle.json` — the same resolution the gates use) and refuses
when none resolves. Rounds are counted **per cycle across every run**, so opening a new run does
not reset the count; the cycle cap is `cfg.max_cycle_rounds[risk]` (default L3 5 · L2 3).

**Write user decisions down where they are made.** A decision the user gives in conversation
goes into the current phase document's decision section in that same turn; decisions inside the
loop are recorded by `sage review-loop decide` or by the close itself. Context can be compacted
at any time, and a decision that lives only in the conversation is not recovered.

Then repeat each round until a termination rule fires (max `cfg.max_iterations[risk]`):

### 1. FIND (parallel lenses + cross-model peer)
Run **exactly one reviewer per lens** in `cfg.lenses` over the full diff (parallel,
divergent). Do NOT sub-divide a lens by component / file / module — that multiplies
subagents (e.g. 6 lenses × 2 components = 12) with no coverage gain; one lens reviewer
already sees the whole diff. For the cross-model peer,
**do not invoke the peer by hand** — write the review packet to a file following **Review packet**
in `docs/agent/review-protocol.md` (propositions, context map, verification summary — not raw rule
or plan documents) and run `sage cross-check --packet-file <f>`; it invokes the peer
(`codex exec`/`claude -p`) under process controls and prints the peer's findings. Keep the packet
body fixed across rounds and append each round's delta at the end (the unchanged prefix keeps the
peer's prompt cache warm). The packet's decisions-and-residuals section is **generated, not
rewritten by hand**: paste the output of `sage review-loop ledger render` (scope decisions,
known pre-existing defects, residuals and refuted findings carried across runs). Add an
out-of-scope decision or a known pre-existing defect (for example a Phase 04 `F-n`) with
`sage review-loop ledger add --kind out_of_scope|preexisting --source <doc or F-n> --reason <...>`
instead of retyping it into a new packet. Capture the `REVIEWER_ACTUAL: <mode>` line as `ACTUAL`
and the `REVIEWER_TOKENS:` line as `PEER_TOKENS`. Use the
**FIND prompt** (§ skeletons) for host lenses. Collect findings. Re-review carried active
Critical findings separately; the following dedup applies only to new discoveries. **Dedup**: drop any finding whose key `(norm(file), line_bucket, lens, sha(norm(claim)))`
is already in `seen` (prevents tail/resurfacing churn).

### 2. REFUTE (adversarial false-positive filter)
Run **exactly `cfg.refuters` refuters for the whole round** — each refuter judges **ALL
fresh findings in one batched pass** (via the **REFUTE prompt**), NOT one refuter per
finding. This spawns `refuters` subagents per round regardless of finding count, and loads
each cited file's context once per refuter instead of once per finding×refuter (the old
per-finding fan-out re-read the same file for every finding in it). A finding is
**dropped only when refuting votes `> refuters/2`** (a strict majority of refuters marked it
refuted); a tie survives — with `refuters: 2`, one refuter alone cannot drop a finding. With
`refuters: 1` the single refuter decides. Tallied per finding, so the result is identical to
per-finding refutation. Refuters bias toward "refuted=true when uncertain" — this drops weak
findings; the backstop for a wrongly-dropped real issue is the human BLOCKED path.

**Peer-only P0/P1 cannot be dropped by host refuters alone.** A P0/P1 finding raised only by
the cross-model peer (no host lens found it) survives this round even if host refuters vote it
refuted. Put the refutation evidence into the **next** round's packet delta ("host refuters
dispute this finding because …") so the peer re-checks it in the call it already makes — no
extra peer call. It is dropped only if the peer withdraws it, or, in the last round, if a human
approves the drop; record either in the 05 document with the evidence. Add survivors to `seen`.

### 3. TRIAGE (human-escalation boundary)
For each survivor, run the **TRIAGE prompt**. If `scope == architecture_change` AND
`classify_risk(file)` is L3 → **stop the loop, escalate to a human**:
```
sage review-loop close --run-id $RUN_ID --result BLOCKED --reason BLOCKED_ARCH --iterations <n> --reviewer-actual $ACTUAL
```
Record the block in the Phase-05 doc and STOP. Architecture changes are not auto-reworked.

### 4. TERMINATION
Do not eyeball this. After recording each round (§ below), run:
```
sage review-loop next --run-id $RUN_ID
```
It reads the recorded rounds and applicable cfg (the run-open snapshot for effective policy2) and prints the deterministic decision —
`NEXT: CONTINUE`, `NEXT: STOP result=<..> reason=<..>`, `NEXT: ASK kind=CYCLE_CAP
cycle_rounds=<n> cap=<m>`, or (blocking convergence only) `NEXT: ASK kind=CRITICAL_P2
findings=<ids>` — moving the continue/stop call from host judgment to SAGE. It is
advisory (writes nothing); on `STOP`, pass the printed `result`/`reason` straight to `close`.
On `ASK`, the user decides — see **Cycle cap** and **Blocking convergence** below. Do not open
another round first: `round` is refused while either question is open.

Evaluation order it uses (highest precedence first — budget/iteration limits win over
convergence, matching what `close` accepts):
1. architecture escalation recorded (`arch > 0`) → **BLOCKED** (`BLOCKED_ARCH`)
2. cumulative tokens ≥ `cfg.budget_tokens[risk]` → **BLOCKED** (`BUDGET_TOK`)
3. Legacy blocking runs (no policy version) keep immediate **ASK** (`CRITICAL_P2`). New
   blocking CLI runs pin internal `critical_p2_policy_version: 2`: only a complete confirmation
   after a complete Critical-only baseline, with the Fast minimum met, permits final **ASK**.
   Before confirmation, caps/budgets win and the Critical inventory is reported as partial;
   policy 2 permits BLOCKED `BUDGET_ITER` / `CYCLE_CAP`. A completed final ASK takes precedence
   over a simultaneous cycle cap; report any extension needed for later fix verification.
4. iteration ≥ `cfg.max_iterations[risk]` → **APPROVED** if the loop has converged (below), else **BLOCKED** (`BUDGET_ITER`)
5. cycle rounds (every run of this cycle) ≥ the cycle cap → **APPROVED** if converged, else **ASK** (`CYCLE_CAP`) — also on a fresh run with no round yet
6. converged → **APPROVED** (`CONVERGED` when nothing survived; `CONVERGED_RESIDUAL` when only non-blocking findings survived under `converge_on: blocking`)
7. otherwise → **CONTINUE** (also when the loop converged below a Fast run's minimum rounds)

"Converged" means zero survivors under the default `converge_on: all`. Under `converge_on:
blocking` it means no blocking finding is left (see below).

### Cycle cap (`NEXT: ASK kind=CYCLE_CAP`)
Stop and ask the user, showing the cycle rounds, what still survives (`sage review-loop ledger
show`) and the three choices. Never pick one yourself:
1. **Continue** — `sage review-loop decide --run-id $RUN_ID --cycle continue --extend <N>
   --reason "<the user's words>" --decided-by "<the name the user states>"`, then `next` again.
   `N` is 1–10; the decision is refused unless the cycle is at its cap.
2. **Approve the residual** — the early-completion close below (needs a completed round in this
   run and the `early_completion` opt-in).
3. **Stop** — `sage review-loop close --run-id $RUN_ID --result BLOCKED --reason CYCLE_CAP
   --iterations <n> --reviewer-actual $ACTUAL`.

`--cycle continue` raises the cycle cap, not the run's own `max_iterations`. When the run itself
has stopped (`NEXT: STOP result=BLOCKED reason=BUDGET_ITER`) and the user wants another round
rather than early completion, close that run with the result and reason `next` printed, open a
new run on the same `--cycle-stem` and follow its `next`. Rounds keep counting per cycle, so a
cycle already at its cap asks `CYCLE_CAP` again on the new run, and the continue decision is made
there.

### Blocking convergence (`converge_on: blocking`)
The default `converge_on: all` keeps every rule above as it is — skip this section. When the run
was opened under `cfg.converge_on: blocking` (the open snapshot decides; changing the profile
mid-run changes nothing), these rules apply on top:

- **Critical P2.** A P2 in one of the `cfg.critical_p2` categories (default:
  `unauthenticated_crash`, `exposure_or_traversal`, `wrong_content_served`, `deploy_breakage`,
  `security_setting_regression`, `silent_data_corruption`) is marked `critical: true` with its
  `critical_category`. Refuters may dispute the category. `critical` is for P2 only.
- **Policy 2 review before final ASK.** Never auto-fix Critical findings. Continue P0/P1 and
  other automatic-rework blockers without requiring a user reply about Critical findings.
  Once they are zero in a complete round, perform exactly one complete confirmation round.
  A new P0/P1 or another blocker returns to rework and resets the baseline; a new Critical
  completes this round's FIND/REFUTE and joins the final list without another automatic round.
  Partial lenses, timeout, unexplored areas and pending refutation cannot complete confirmation.
  Fast minimum rounds and existing budgets/caps remain mandatory.
- **Active coverage is separate from new-discovery dedup.** Carry every active Critical in
  each sidecar with `critical_review.origin`: `cycle_stem`, `origin_run_id`,
  `origin_sidecar_sha256`, `origin_finding_id`, `original_claim_sha256`. An empty new-discovery
  list or counts-only round cannot erase it. `critical_inventory.active` preserves active items;
  `terminal` records this round's evidenced transitions. Defect refutation needs the existing
  REFUTE strict majority with evidence; reclassification to ordinary P2 needs distinct refuters'
  evidenced `noncritical` strict majority plus a reason, and preserves the P2 residual.
  Neither dedup nor uncertainty is evidence of resolution or reclassification.
- **`NEXT: ASK kind=CRITICAL_P2`.** Keep the run open; do not write `Final Status: APPROVED`.
  Show the final round/hash, completed rounds/caps, each claim, category, location, exposure,
  impact, fix scope and origin, first/follow-up review, terminal history and unverified areas.
  Ask once for the final list, then record each actual answer using existing per-item commands:
  `sage review-loop decide --run-id $RUN_ID --finding <id>
  --claim <claimprefix>@<finalroundhashprefix> --fix|--accept --reason "<user's words>"
  --decided-by "<user's name>"`. Copy the displayed 12@12 token; the final-round prefix must
  contain at least 12 characters. Decisions bind the exact origin, claim and final round hash;
  stale snapshots are refused. Version-absent legacy runs retain plain claim prefixes (8+),
  immediate ASK and their existing decisions; do not rewrite old audits. There is no new
  public policy setting, command or bulk decision option. `all` and all-P2 blocking keep their rules.
- **Partial answers and later work.** A partial answer leaves the other items at final ASK:
  no arbitrary extra round or approval. `--fix` authorizes that Critical's rework, not resolution;
  independent follow-up evidence must verify closure. `--accept` preserves an accepted residual
  only for the same origin/claim/impact. Preserve the original user words and decision round
  across runs; changed impact requires a fresh judgment. Budget/cap extensions require explicit
  authority; before confirmation, report partial inventory and close BLOCKED at the applicable
  cap when needed. Compression uses the same `loop_verdict` to resume review or final ASK;
  it grants no decision/extension authority and must not open a duplicate run.
- **Verified repair is distinct from refutation.** Only a carried Critical in a policy-2
  blocking run without all-P2 severity blocking may use `status: fixed`. Keep its exact origin,
  claim and impact metadata and a matching recorded user `fix` decision. Add
  `critical_review.resolution` with `change` (nonempty actual change evidence) and `verification`
  (votes with unique `refuter`, `verdict: verified|unverified|uncertain` and nonempty `reason`).
  The number of `verified` votes must exceed half of max(configured refuters, received unique
  verifiers); missing verifiers do not lower the denominator. That item's `refute_pending` must
  be false.
  Fix selection, empty evidence, a tie or duplicate verifier is not resolution. A claimed
  incidental repair without exact fix authority stays active for final user judgment. The terminal
  outcome is `fixed`, preserving resolution, verification evidence and the original fix decision.
  Do not reuse the REFUTE votes or call an actually repaired defect `refuted`. New ordinary
  findings and legacy behavior are unchanged; generic counts treat `fixed` as surviving until
  the policy-2 evidence validator accepts the transition.
- **Audit-only close validation.** Approval consumers re-evaluate the common verdict from
  the audit prefix immediately before close. The close must be permitted by that verdict;
  writing `APPROVED` or a valid hash chain cannot bypass unresolved Critical or other blockers.
- **Convergence.** Nothing surviving can still close normally as `CONVERGED`. Policy 2 first
  validates active inventory coverage and complete lens/refutation evidence; an empty/counts-only
  round cannot bypass prior active Critical. Legacy zero-survivor rules remain unchanged.
  With findings surviving, `CONVERGED`/`DRY` closes are refused — the only approval is the
  residual one below.
  When findings survive, blocking = survivors at P0, P1 (always) and the other `cfg.severity_block`
  severities + undecided
  critical P2 + critical P2 decided `--fix`. The loop converges when that is zero, no refutation
  is pending, no lens is unexplored, and the last round has a sidecar receipt (a round recorded
  without `--findings-file` cannot show it). `next` then prints `STOP result=APPROVED
  reason=CONVERGED_RESIDUAL`; close with that reason. The close records reduced assurance
  `REDUCED_BY_POLICY`.
- **Phase 05 and 06 markers.** After a `CONVERGED_RESIDUAL` close write, outside fenced code,
  exactly one each of `Review-Assurance: REDUCED_BY_POLICY`, `Review-Close-Reason:
  CONVERGED_RESIDUAL`, `Review-Rounds: <n> (configured max: <m>)` and `Residual-Findings:
  P0=<n>, P1=<n>, P2=<n>, P3=<n>` (from the close), plus the residual list from `sage review-loop
  ledger show`. The 06←05 gate and CI check them against the audit.
- **Rework scope.** Fix a non-blocking survivor only when the fix is local — no new state, lock,
  marker, protocol or background process. Otherwise set `disposition: residual`. When a
  blocking finding's fix needs such a mechanism, triage it `architecture_change`.
  A rework lists the findings it closes in `closes`; the next round's FIND checks each and
  writes the result to the sidecar `closure` list.
- **Pre-existing defects.** Mark a finding that also exists at the cycle base `preexisting: true`
  with `exposure`: `touched` (this diff edits that line), `reach_changed` (this diff changes who
  can reach it, its input or its permission) or `unchanged`. Refuters drop a pre-existing finding
  with `drop_reason: out_of_scope_preexisting` — it goes to the ledger as a known pre-existing
  defect (a separate issue candidate). A P0/P1 or critical finding may be dropped that way only
  when `exposure` is `unchanged`; `round` refuses otherwise.

`DRY` (dry-convergence: `cfg.dry_rounds` consecutive rounds with 0 new findings) remains a
valid `close` reason for a resolved loop, but `next` reports resolved loops as `CONVERGED`
and does not emit `DRY` separately.

For normal termination after a completed round, record that round then close. For explicit user cancellation, use the nonapproval abort procedure below, including at zero rounds. Pass the **actual** reviewer mode so the gate
can flag a degraded cross-model run — `$ACTUAL` from `sage cross-check`, or `same_runtime`:
```
sage review-loop close --run-id $RUN_ID --result <APPROVED|BLOCKED> --reason <REASON> --iterations <n> --reviewer-actual $ACTUAL
```

Before an APPROVED close, resolve every Phase 00 Done Criteria item and verify every
affected Phase document declares the current `Done-Criteria-Revision`. The close command
prints `Phase00-Hash: sha256:...`; copy that exact line into the Phase-05 document with
`Loop-Run: $RUN_ID`. A later Phase 00 edit makes this approval stale and requires a new loop.

**Record the run id in the Phase-05 doc** — add exactly one line `Loop-Run: $RUN_ID` outside
fenced code blocks in this cycle's exact-`Cycle-Stem` Phase-05 document. The 06←05 audit gate
(`pdca.review_loop.report_gate_enforce`) binds the report to this exact run: it reads that
single `Loop-Run` + the `APPROVED` marker from the *same* 05 doc
and confirms the run closed APPROVED. Without this line the gate cannot bind the report to a
loop and (in advisory) warns or (in enforce) blocks.

### 5. REWORK + re-validate (only `within_design` survivors)
Exclude any Critical without an exact user `fix` authorization. Hand the remaining accepted
findings to the relevant implementer with the **REWORK prompt** (do not
exceed the approved design in `02-design`). Then **re-validate** before the next round:
`sage_harness/verify-changes.sh` (build/test/lint at the risk gate) must PASS for checks that
ran, and `sage validate` must PASS; if a command or validation fails, retry the round
(within the iteration cap). If the rework changes
acceptance coverage, update Phase 03 and Phase 04 before the next review pass.

For the runner's PASS requirement, apply `verification-protocol.md` **Runner outcomes and
scope**. NO_EVIDENCE/exit 0 alone is not a command failure and does not itself trigger
rework retries. It is not proof that required checks ran. Preserve executed/skipped
scope and required NOT TESTED evidence through rework and review; do not turn it into PASS
or change the existing approval/waiver rules.

### Record the round (every iteration)
Write the round's findings to a sidecar file and pass it; the counts and the per-severity
receipt are then derived from it, so you do not type them:
```
sage review-loop round --run-id $RUN_ID --iteration <n> --findings-file <round.json> \
  --tokens <cumulative> --peer-tokens "$PEER_TOKENS" --lens-receipts "<completed configured lenses>"
```
Pass only the configured lenses actually completed in `--lens-receipts` (comma-separated).
Policy 2 cannot confirm a round with missing lens coverage; do not invent a completed receipt.
The sidecar (`sage.review-round/1`) is JSON:
`{"schema": "sage.review-round/1", "run_id": "<RUN_ID>", "iteration": <n>, "findings": [...]}`.
Each finding carries `id` (unique in the round), `source` `{"kind": "lens"|"peer", "name": ...}`,
`file`, `line`, `severity` (`P0`–`P3`), the **verbatim** `claim`, `status` (`survived` |
`refuted`; the carried policy-2 Critical-only `fixed` exception is specified above), the refuters' votes in `refute` (`refuter`, `verdict` `refuted|upheld|uncertain`,
`reason`, `drop_reason` `not_a_defect|out_of_scope_preexisting|insufficient_evidence|null`),
`triage` (`local` | `architecture_change`), `disposition` (`fix` | `residual` | `rejected` |
`pending`), `closes` (ids `<run_id>:<iteration>:<id>` this rework claims to close) and
`ledger_ref` (`L-<n>` when it re-raises a ledger entry). Blocking convergence adds
`critical_category`, `preexisting` and `exposure` (see above). Optional round fields: `packet`
(`path`, `sha256`), `usage` (`host`, `peer` copied verbatim from `PEER_TOKENS`, per-lens
`lenses`), `unexplored` (lenses that were truncated or timed out) and `closure`
(`{"ref": "<run_id>:<iteration>:<id>", "closed": true|false, "note": ...}` per finding a
previous rework claimed to close). SAGE stores it under
`.sage/review-rounds/`, records its sha256 in the audit, and saves the working-tree delta since
the previous round as a patch. Counts you also pass by hand must match the sidecar or nothing is
written.

Without a sidecar the round is still recorded (marked `sidecar: absent`), with the counts by hand:
```
sage review-loop round --run-id $RUN_ID --iteration <n> \
  --found <N> --survived <N> --accepted <N> --arch <N> --tokens <cumulative> \
  --peer-tokens "$PEER_TOKENS"
```
`--tokens` is the host's own cumulative estimate. `--peer-tokens` is the peer's measured usage,
copied verbatim from `sage cross-check` (`unknown` when it could not be measured — never `0`);
the budget check adds it to the host total. Omit it only when no peer ran this round.

When `pdca.review_loop.early_completion.enabled` is true, also pass the per-severity residual
receipt so the surviving findings are counted by severity, not just totalled:
```
  --survived-by-severity P0=0,P1=0,P2=2,P3=1
```
The receipt must name every severity and its total must equal `--survived` exactly. Writing
`P0=0` alone while findings survive is the failure this exists to prevent, and the command
rejects a receipt whose sum disagrees.

### Early completion by user authorization
Available only when `pdca.review_loop.early_completion.enabled` is true, and only while
`sage review-loop next` still recommends `CONTINUE`, or stopped at a ceiling where the user is
the one to decide: `STOP` with `BUDGET_ITER` (the run's iteration cap) or `ASK` with `CYCLE_CAP`
(the cycle cap). A loop that `CONVERGED` closes normally instead, and `BUDGET_TOK` or
`BLOCKED_ARCH` cannot be closed by an authorization at all, and neither can `ASK CRITICAL_P2`
(decide the critical findings first). Under `converge_on: blocking` the "no blocking finding"
check uses the blocking count above instead of `severity_block` alone. Before asking, show the
user what stays open: the close prints the residual findings from the last round's sidecar.

If that key is absent or false, early completion is unavailable: say so, keep running the loop
to convergence or its configured maximum, and **never propose editing the profile mid-loop to
unlock it**. Enabling the feature is a policy decision for `/sage-profile-modify` outside a
running loop, and it is not the authorization for this close.

Inside a Fast run the effective floor is higher than this feature's own: `sage fast-cycle
review` requires at least `pdca.fast_cycle.minimum_rounds[<level>]` rounds, so the usable floor
is `max(minimum_completed_rounds, fast_cycle.minimum_rounds[<level>])`. Closing the loop below
that spends the user's authorization on a run the Fast gate will then refuse.

```
sage review-loop close --run-id $RUN_ID --result APPROVED --reason USER_AUTHORIZED_EARLY \
  --iterations <n> --reviewer-actual $ACTUAL \
  --authorization-reason <why the residual risk is accepted> \
  --confirmed-by <approver> --confirm USER_AUTHORIZED_EARLY
```

**The authorization is the user's, not yours.** The reason, the approver and the confirmation
token come from the user in that turn. Never supply them from context, from an earlier run, or
from your own judgement that the remaining findings look harmless. Missing any one of them and
the command exits before appending anything.

`--confirmed-by` is the name the user states in that turn. Do not read it from `git config`,
the profile, the host account, or any other metadata — those record who is typing, not who
accepted the residual risk. `--authorization-reason` carries the user's own words; do not
summarise, translate, or improve them into a reason they did not give.

What an authorization can never waive — the command refuses each of these and appends nothing:
zero completed rounds (or fewer than `minimum_completed_rounds`), unresolved findings at a
`severity_block` severity, architecture escalation or `BLOCKED_ARCH`, a token budget overrun
(`BUDGET_TOK`), unresolved Done Criteria or
a revision rerun that has not happened, acceptance `FAIL`, a required `NOT TESTED` without an
active exact waiver, audit damage or chain/sequence failure, and a binding mismatch. The
acceptance judgment is the same policy and the same parser the Phase-06 report gate uses, so a
state that gate would refuse cannot pass here first.

**Failed build/test/lint is on you.** Those results live in Phase 03 prose, so no gate can read
them — the engine has no receipt to check. Closing early on top of a failing required check is a
state the engine cannot see and will not stop; do not do it, and say so plainly to the user
rather than treating an accepted close as evidence the state was fine.

The verdict token stays `APPROVED` for compatibility, so the Phase-05 document must say how it
was reached. Record all four markers outside fenced code blocks, exactly once each, matching
the audit record:
```
Review-Assurance: REDUCED_BY_USER_AUTHORIZATION
Review-Close-Reason: USER_AUTHORIZED_EARLY
Review-Rounds: <completed> (configured max: <max>)
Residual-Findings: P0=0, P1=0, P2=2, P3=1
```
What triggers the check is **the value, not the presence** of a marker: writing either
`Review-Assurance: REDUCED_BY_USER_AUTHORIZATION` or `Review-Close-Reason: USER_AUTHORIZED_EARLY`
claims reduced assurance. Once claimed — or once the audit itself closed early — all four must be
there with the audit's values, and a document carrying only some of them is rejected either way.
Neutral lines such as a plain `Review-Rounds:` count on a converged run are fine; what is refused
is claiming a reduced assurance the audit does not show, or hiding one the audit does.

`(configured max: <max>)` is part of that match, not decoration — it is the denominator that says
how much review was skipped. Write the ceiling the close disclosure printed; a project with no
ceiling configured writes `unbounded`, the same word the audit records.

### After close — Obsidian dashboard (optional)
If `knowledge_capture.loop_audit_dashboard` is true and `knowledge_capture.vault_path` is set,
`sage review-loop close` automatically refreshes the per-project vault dashboard
(filename derived from `note_convention` + `project.name`):
```
<vault>/<folder>/TECH - <project.name> loop audit.md
```
You may still run `sage review-loop show --vault` to inspect/regenerate it manually. The
dashboard is a side artifact, never a gate; a vault write failure is reported as a warning
without invalidating the audit close.

### Advisory-first rollout
Until the loop is trusted on this project, run it in **advisory mode**: drive the rounds and
record the audit trail, but keep the report←approve sign-off manual (the human/leader confirms
the recorded `APPROVED` before Phase 06). The deterministic 06←05 backstop is unchanged; the
loop adds the audited find→refute→rework rounds in front of it.

---

## Prompt skeletons (Loop A)

### FIND — per-lens reviewer
```
[ROLE] You review ONLY through the "{lens}" lens. Ignore other lenses.
[INPUT] changed files; 00/01/02 design; 03 implementation; 04 analysis.
[TASK] Find defects/risks in the "{lens}" dimension ONLY.
  - No speculation: only issues with a code citation (file:line).
  - Exclude already-handled or design-intended items.
[SEVERITY] P0=data loss/security/legal · P1=functional bug · P2=latent bug · P3=quality/convention
[OUTPUT] JSON array (empty [] if none):
[{ "lens":"{lens}", "file":"...", "line":N, "severity":"P0|P1|P2|P3",
   "claim":"what is wrong and why, 1-2 sentences", "repro":"evidence (optional)", "fix":"suggestion (optional)" }]
```

### REFUTE — skeptical verifier (batched: fresh findings plus carried active Critical)
```
[ROLE] You are a skeptical verifier. Your job is to REFUTE these findings, not accept them.
[INPUT] findings: {findings_json[]}; relevant code (union of cited files): {file_context}; design docs.
[TASK] Judge EACH finding INDEPENDENTLY. For each, actively try to disprove it: is there
  already a guard? is the premise wrong? is it non-reproducible? does the cited file:line not match reality?
[RULE] Per finding: if you cannot clearly refute it, refuted=false. If uncertain, refuted=true
  (conservative — drop weak findings). Do not let one finding's verdict bias another.
[CARRIED CRITICAL] Uncertainty cannot remove an active Critical. Refutation needs the existing
  strict majority with code/reproduction evidence; classification downgrade needs distinct
  `noncritical` strict-majority votes with evidence and a reason in `critical_review`.
[OUTPUT] one verdict per finding, in an array:
  [ { "finding_id":"...", "refuted": true|false, "reason":"1-2 sentences (file:line)" }, ... ]
```

### TRIAGE — scope classifier
```
[ROLE] You triage a surviving finding's fix scope.
[INPUT] finding: {finding_json}; approved design: 02-design.
[TASK] Is the fix (a) local within the approved design, or (b) changing the design/architecture?
  (b) signals: new component / interface or signature change / data-model change / new external dependency / state-machine transition change.
[OUTPUT] { "finding_id":"{id}", "scope":"within_design|architecture_change", "reason":"..." }
```

### REWORK — implementer
```
[ROLE] You are the "{component}" implementer.
[INPUT] accepted findings (within_design only): {accepted[]}; current code; 03-implementation; 04-analyze.
[TASK] Fix each authorized finding in code. A Critical requires the user's exact recorded
  `fix` authorization; exclude undecided/accepted Critical. Do NOT exceed the approved design (02).
  If a fix truly needs to exceed scope, STOP and report it as "architecture_change suspected" (do not edit).
  Update 03 (file ownership/checklist) and 04 (gap).
[OUTPUT] diff + updated 03/04 + table: | finding_id | applied/deferred/rejected | reason |
```

## Record the outcome

Read the cycle's document language from Phase 00's `Document-Language:` line (the composite
Phase 00 for a Fast run) before writing. The `## Phase-05 Review` section carries that same
line and is written in that language; a cycle with no marker predates it — follow the
language the existing documents already use. See `docs/agent/language-policy.md`.

Add a `## Phase-05 Review` section to the plan doc. For Loop A, include the iteration table:
```markdown
## Phase-05 Review

Mode: [clean-context same-runtime | opposite-runtime cross-model]
Loop: [enabled | disabled]
Final Status: [APPROVED | FAIL | BLOCKED]    # the gate reads the literal APPROVED marker
Reason: [CONVERGED | DRY | BUDGET_ITER | BUDGET_TOK | BLOCKED_ARCH | (single-pass: CLEAR | BLOCK | ADVISORY)]
Acceptance Gate: [PASS | FAIL | NOT TESTED items unresolved | N/A with reason]
Review Loop Iterations:
| iter | found | survived | accepted | arch | tokens |
|-----:|------:|---------:|---------:|-----:|-------:|
| 1    | 7     | 3        | 3        | 0    | 48000  |
| 2    | 1     | 0        | 0        | 0    | 60000  |
Audit: .sage/loop_audit.jsonl (run_id [rl-...])
Date: [YYYY-MM-DD]
```

If Final Status is BLOCKED, **do not write Phase 06** — the report←approve hook enforces this.

---

> This skill is a **CORE framework bootstrap asset**: hand-shipped by `sage install`,
> NOT a manifest-tracked skill (no claims file, no render hash, not gated by
> `sage validate`/`sage review`). Its reference spec lives at
> `docs/sage_harness/skills/sage-review.md`. To change it, edit the framework
> template, not via `sage generate`. Deploy location is runtime-specific: Claude
> reads it from the repo (`.claude/skills/sage-review/`); Codex reads it from the
> user-global skills dir (`$CODEX_HOME/skills/sage-review/`). The loop runs
> identically on both hosts — same skill body, same `sage review-loop` CLI.

## User-requested cancellation (nonapproval)

Only when the user explicitly stops the review, run:

```sh
sage review-loop abort --run-id <id> --reason '<user reason>' --confirmed-by '<user>' --confirm USER_STOPPED
```

Do not invent user intent or a confirmer. This writes `loop_close` with `BLOCKED/USER_STOPPED`, not approval, finding acceptance/fix, or a cap extension. Existing rounds, usage and unresolved Critical origins remain. It works at zero rounds, CONTINUE, ASK or STOP, but refuses damaged records and already closed runs. Confirmation is a local self-assertion, not identity authentication. Keep Phase05/06 nonapproved; do not fill absent reviewer execution with a successful reviewer.

For Fast, first stop every live same-stem review run explicitly, then retry `sage fast-cycle abort`. Fast abort and normal close refuse while a live review remains and do not automatically stop it. When opening a Fast review, explicitly pass the exact active Fast `--lenses`; the runtime checks its active ID and snapshots its minimum rounds under the lock.

For effective policy2, `next` and close use the run-open thresholds/early-completion configuration. Valid incomplete lens/unexplored evidence at the iteration ceiling may close `BLOCKED/BUDGET_ITER`; it cannot approve. Follow the evidence-specific diagnostic instead of fabricating another round or extending the ceiling.

Before recording USER_STOPPED, upgrade the package and project assets together (`sage upgrade --check`, then `sage upgrade --apply`). The CLI and public writer reject old/partial active runtime assets. Older readers are incompatible with USER_STOPPED histories: finish the affected stem using the new assets or restore the new assets after rollback; never delete audit lines to make an old reader accept them.
