# Agent coordination log

Purpose: preserve implementation handoffs and blockers across independent agent sessions. This is a coordination record, not evidence that an unmerged feature is shipped. The authoritative current product scope remains README.md and ROADMAP.md.

## 2026-12-10 — TR-001: Technical reliability (save import and Pixi lifecycle)

**Initial status (superseded by publication update below): REPORTED LOCALLY / NOT PUBLISHED / NOT INDEPENDENTLY VERIFIED**

- Source: user-provided Copilot work report, 2026-12-10 (summary only; no private paths or raw session transcript).
- Owner: implementation agent in its existing local worktree.
- Local branch reported: `taiduc1302-technical-reliability`.
- Reported scope: JSON save import with size/schema validation, rejection of future versions, replacement confirmation and atomic backup of previous progress; Pixi cleanup on startup or asset-loading failure; persistence/UI/lifecycle tests and README updates.
- Reported checks: full Vitest suite 44 passing; final focused tests 16 passing; TypeScript and production build passing; changed-file Prettier passing. Repository-wide format check reports violations in 11 untouched files. The full aggregate check must not be labeled PASS.
- Reported delivery state: changes uncommitted. Earlier write-approval and pnpm PATH blockers were followed by reported implementation and test execution. Exact final command output, final diff, browser evidence, commit SHA and PR not supplied.
- Coordinator GitHub observation: main HEAD `283694cfb9de9b4c54dded5d00337bbd575be0c1`; remote branches at inspection were main and chore/ci-dependency-review. No technical-reliability branch or PR was visible. README on main still says import is absent. PR #2 (CI and dependency review) was open. No code changes independently reviewed or tests independently run by coordinator.
- Historical baseline: docs/qa/verification-0.2.md reports 39/39 tests and formatting PASS in September. Do not treat that historical result as verification of current local work or assume the 11 formatting violations existed on current main without comparing the same tool version and base revision.

### Required next handoff
1. Preserve the existing worktree; inspect status, base/HEAD and diff. Do not reset, clean, force-push or overwrite parallel agents' changes.
2. Review import validation, migrations, backup atomicity, revision/concurrent-tab safeguards, cancellation/failure and UI state; verify Pixi partial initialization, asset-loading failure and late cleanup. Add narrowly scoped tests for missing cases.
3. Run all checks against the final revision using the project's locked dependencies. Record exact commands/results and distinguish baseline formatting debt from new defects; keep unrelated formatting outside this feature unless separately coordinated.
4. Smoke-test the built app in a real browser, with synthetic saves only: export/import round-trip, cancel replacement, malformed/future/oversized import, backup recovery and reload, normal scene behavior and cleanup as feasible. Record unavailable checks explicitly.
5. Update the existing QA documentation or add a scoped QA record with test evidence, limitations, branch/base and changed files. Commit the scoped changes, push the existing branch, open/update a PR against main and provide commit SHA/PR URL. Do not merge until reviewed; coordinate with CI PR #2 without editing its scope.
6. Coordinator reviews the published diff and evidence, then updates this register. Do not redo local implementation in parallel.

### 2026-12-10 — TR-001 publication and coordinator review

**Current status: PUBLISHED / STATIC REVIEW: CHANGES REQUIRED / NOT MERGED**

- [PR #3](https://github.com/taiduc1302/little-hearth-companion/pull/3) verified open and mergeable in GitHub, targeting main. Head `d9aecf69f730fd53a10487e41ab1d06d844daa85`, base `283694cfb9de9b4c54dded5d00337bbd575be0c1`; 9 changed files, +414/-9.
- [Published QA report](https://github.com/taiduc1302/little-hearth-companion/blob/d9aecf69f730fd53a10487e41ab1d06d844daa85/docs/qa/technical-stability.md): agent reports 46 passing tests, typecheck/build/changed-file formatting PASS; Edge WebView2 production smoke tests for export/import, cancellation, invalid/oversized/future files, backup recovery, reload and rendered scene. Native file chooser, actual quota exhaustion and real second-tab race not exercised. Full format check fails on 11 exact files which the agent reports also fail at base. No independent test execution by coordinator.
- Coordinator inspected the complete PR diff and relevant source context. [Review comment](https://github.com/taiduc1302/little-hearth-companion/pull/3#issuecomment-7593565986) records five findings: P1 stale-import consent/revision guard; P1 unsafe external revision exhaustion; P1 no recovery import UI when load fails with both copies invalid; P2 invalid current not quarantined when backup valid; P2 missing deferred-asset/unmount and actual lifecycle coverage. These are static findings requiring reproductions/fixes, not executed test results.
- Codex automated review failed due to usage limits (PR comments); no completed automated review to rely on. Avoid repeated retries. No combined CI statuses returned for this head.
- Next: implementation agent fixes in existing PR #3, adds regressions, updates QA evidence, reruns final checks and pushes. Coordinator re-reviews new head. Do not merge the current revision. Visual work may continue independently; do not rewrite the reliability branch or merge either feature prematurely.
- Formatting debt remains a separate workstream; no unrelated mass formatting in active PRs.

## 2026-12-10 — VG-001: Visual game loop (contextual guidance and pet feedback)

**Initial status (superseded by publication update below): REPORTED LOCALLY / NOT PUBLISHED / NOT INDEPENDENTLY VERIFIED**

- Source: second user-provided Copilot work report, 2026-12-10 (summary only).
- Local branch reported: `taiduc1302-visual-game-loop`. Owner: existing visual-game-loop implementation agent.
- Reported scope: optional contextual next-step hint with no deadlines; visually distinct pet reactions to care actions; adjusted hint priority in quiet garden; gameplay-sequence tests and README updates. No intended changes to economy, persistence, import/export or Pixi lifecycle.
- Reported checks: 42 Vitest tests passing; TypeScript, production build and changed-file formatting passing. Full repository formatting fails in 11 untouched files. Build warnings include chunk size and Zod comments. Full aggregate check is not PASS.
- Reported delivery: uncommitted local edits. No real-browser desktop/mobile visual run or reduced-motion verification. Earlier write approval and missing pnpm/dependencies were reported as overcome before implementation/testing.
- Coordinator observation: main still at `283694cfb9de9b4c54dded5d00337bbd575be0c1`; remote branches main, chore/ci-dependency-review and docs/agent-coordination only; no VG-001 or TR-001 remote branch/PR; PR #2 remains open. Exact source diff and test output were not independently inspected.

### Required next handoff
1. Preserve current local work; inspect git status, base/head and complete diff. Keep scope restricted to optional hints and care feedback; do not add economy, storage, scheduling or unrelated roadmap features.
2. Review correctness of hint priorities, progression, dismissal/optional behavior as designed, and distinct reactions. Check rapid repeated care actions, rerenders, unmount and reduced-motion behavior; coordinate lifecycle changes with TR-001 rather than duplicating them.
3. Run production preview and record real desktop/mobile-sized browser evidence (e.g. 1280×800, 390×844 and 320×800), keyboard use, reduced motion, no clipping/overflow, repeated interactions, normal reload, and console errors. Use synthetic/local test data only. Clearly mark checks not possible in the available environment.
4. Run final typecheck, Vitest, build, changed-file format and whole-repository format check; record exact commands, counts and exit codes. Identify pre-existing warnings/formatting issues against the actual base without reformatting unrelated files.
5. Add a scoped QA record under docs/qa with changed files, test/visual evidence, limits and remaining work. Commit and push existing branch; open/update a PR to main. Return PR URL and commit SHA. Do not merge independently.

### 2026-12-10 — VG-001 publication and coordinator review

**Current status: PUBLISHED / STATIC REVIEW: FOCUSED CHANGES REQUIRED / NOT MERGED**

- [PR #4](https://github.com/taiduc1302/little-hearth-companion/pull/4) verified open and mergeable in GitHub, targeting main; head `0941858d8ea02712b775ff735c14436e4f1fda8a`, base `283694cfb9de9b4c54dded5d00337bbd575be0c1`, 8 changed files.
- [Published QA report](https://github.com/taiduc1302/little-hearth-companion/blob/0941858d8ea02712b775ff735c14436e4f1fda8a/docs/qa/verification-visual-game-loop.md) reports 42 passing tests, typecheck/build/changed-file formatting PASS, production browser care/story/workshop and reload exercises, no repeat reward farming, Enter/Escape checks, in-game reduced-motion setting persistence, and no horizontal overflow at 513×771. Exact 1280×800, 390×844, 320×800, OS reduced-motion emulation, console access, exportable screenshots and real-device/assistive-technology checks were unavailable. No independent test execution by coordinator.
- [Coordinator review](https://github.com/taiduc1302/little-hearth-companion/pull/4#issuecomment-7593910681): P2 feed particles retain sinusoidal positional motion under reduced-motion; P2 nudge feed button checks stale stored fullness instead of decayed displayed fullness (relevant to valid imported/legacy states); integration risk from PR #3 unscoped UI test querying the newly duplicated feed button. Reproduce and fix in scoped tests; no economy/lifecycle redesign. Browser gaps remain explicitly NOT RUN if tooling cannot support them.
- Formatting lists: 11 unchanged violations reported in each branch, not identical; eight common paths are src/main.tsx, src/Workshop.tsx, tests/setup.ts, tests/workshop.test.ts, package.json, tsconfig.json, vite.config.ts and index.html. Recompute on integrated revision; don't assume eight failures are guaranteed. Separate format cleanup after integration. Existing bundle/dependency warnings remain.
- Codex review failed due to usage limits; no completed automated review. PR #3 remains open at reviewed head d9aecf6 with P1 fixes pending; PR #2 remains open.
- Next: visual agent makes focused fixes and updates PR #4; technical agent owns PR #3 fixes. Coordinator re-reviews both before integration. Then resolve shared App/Scene/test/README changes and run joint regression/browser acceptance. No independent merge or new roadmap features before this gate.

## Cross-workstream coordination

- TR-001 and VG-001 both report touching App.tsx, Scene.tsx, App.test.tsx and README.md (exact diffs pending). Parallel changes may overlap semantically even if Git merges cleanly.
- Both report 11 untouched formatting failures. Compare exact paths, base SHA, tool version and commands; treat as shared, unverified formatting debt until reproduced. Assign a single separate cleanup workstream only after scoping it; do not mass-format active feature branches.
- Proposed integration order, subject to actual PR review: publish both independently, review TR-001 first for save integrity/lifecycle, then integrate VG-001 with updated main (or a dedicated integration branch) while retaining both features. Keep PR #2 CI changes separate and evaluate independently. No unreviewed merge.
- Combined acceptance: rerun the full suite on the integrated revision, including import/export/backup/conflict regressions, Pixi initialization/cleanup, guidance and pet reactions, reduced-motion and browser smoke checks. Do not add reported separate test counts together or label combined behavior verified until actually tested.
- Roadmap: user observation and autonomous pet responses to the furnished place are subsequent work, not proof that the current feature is complete. Do not broaden VG-001 before publishing and review.

## 2026-12-10 — Owner feedback and new workstreams

**Status: PLANNED / USER REQUESTED / NOT IMPLEMENTED**

The owner reviewed the visual version and considers character interaction and animation too basic. The owner also explicitly requests English and Vietnamese language switching in addition to Russian. Current roadmap and concept already favor living corners, expressive short clips, learned behavior and localization. The following issues are durable specifications; proposed scope/implementation sequence is a coordinator decision, not additional owner-approved product mechanics.

| Workstream | Issue | Initial scope |
|---|---|---|
| CHAR-001 | [#5 Character interaction](https://github.com/taiduc1302/little-hearth-companion/issues/5) | Distinct character poses/clips, direct click/touch/stroke, contextual object interaction, existing cozy mechanics, accessible alternatives |
| I18N-001 | [#6 Localization](https://github.com/taiduc1302/little-hearth-companion/issues/6) | Full RU/EN/VI interface and dynamic feedback, language selector, local preference independent of save, typed catalogs and verification |

**Execution and ownership:** Visual agent can plan CHAR-001 and prototype asset/animation architecture separately; a separate agent can inventory strings and draft translation catalogs for I18N-001. Both implementation branches must start from the reviewed integrated baseline after #3/#4 (or explicitly coordinated equivalent integration base). Avoid introducing broad conflicting edits into current #3/#4. CHAR-001 and I18N-001 overlap Scene/App/domain; integrate one first or use explicit path ownership and a designated integrator. Keep existing save/economy stable. Proposed defaults: retain Russian before selection, store locale outside game saves, use original/lightweight assets, no new heavy engine. No implementation, independent visual tests or native-speaker review yet. Future player research and real-device acceptance remain open.

## Handoff convention

Every workstream reports: scope, branch, base/head SHA, changed files, commands and exit results, actual browser/device evidence (or not run), open blockers, commit/PR link, next action. Distinguish reported, independently verified, and merged states. Use the existing scoped QA documents for detailed verification; this register links to them rather than duplicating logs. Avoid personal data, credentials and machine-specific paths in this public repository.
