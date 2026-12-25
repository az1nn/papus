# CAVEMAN HANDOFF v1 — Papus SPEC-MD-001

APP: Papus Universal Reader Web PWA
WORKSTREAM: Offline Markdown Source/Preview, implementation M1–M5
STATE: Functional candidate in ready-for-review PR #6; hardening checkpoint requires new exact-head CI and owner review
MODE: WATCH (CI and domain owner review), after RESUME hardening and VERIFY-FIRST
CANONICAL SOURCE: az1nn/papus, SPEC-MD-001 and ADR-MD-001..005

BASE: master 85865d4a1c946de636805aa23fb510b968054220 (when branch opened)
BRANCH: feat/spec-md-001-m1-m5-editor
PR: https://github.com/az1nn/papus/pull/6
SPEC: specs/002-markdown-offline-editor/{spec,plan,tasks}.md
VERIFIED CODE SHA: ba2bcff474726b44bf8bd6ab1dd7ac1e67439a30
NOTE: This handoff is a documentary change. Recheck exact PR HEAD after this handoff commit before claiming final CI success.

DONE:
- M0 #5 merged. M0.5 explicit separate authorization 2026-11-01 for M1–M5 in one PR, not for merge.
- M1 canonical UTF-8/BOM LF/CRLF preservation, Source adapter, snapshot-safe writes, concurrent-write lock, undo/redo.
- M2 sandboxed Preview, source maps and revision-validated corrections. Subsequent optimization: authenticated incremental render of safe text spans, full render for structural edits.
- M3 GFM, local Mermaid, KaTeX/MathML, syntax highlight, YAML with defensive rendering and negative tests.
- M4 desktop pane split, mobile tabs, IME handling, 320px browser tests.
- M5 read-only on-demand diff, three-browser E2E, expanded import/security/file mock tests, initial JS budget and 1 MiB performance benchmark.
- No native Android editor or application backend.

VERIFY:
- At ba2bcff4: frontend 41371747360 SUCCESS; Android 41371747372 SUCCESS; Spec Kit 41371747288 SUCCESS; actionlint 41371747301 SUCCESS; browser matrix 41371747424 SUCCESS.
- Browser performance (1,000,000 chars, reference Ubuntu Chromium): Source p95 45.6 ms (<100), Preview p95 344.5 ms (<500).
- Markdown route initial JS 252.0 KiB gzip (<300).
- No merge, master not modified.

GATES:
- SECURITY_OWNER review of iframe CSP/bridge, incremental render channel, Mermaid SVG handling, dependency/license status.
- DATA_OWNER review of File System Access permission/overwrite races beyond mocks.
- PLATFORM_OWNER review of real Android-browser PWA accessibility, touch and IME; Android debug build passed, not native editor parity.
- QUALITY_OWNER final CA01–CA12/CA-D01..D05 evidence mapping and exact-head repeat CI.
- Conditional maintainer merge authorization recorded 2026-11-10, contingent on ALL gates. Owner roles are not assigned to individuals and none may be inferred.

BLOCKERS: Unassigned owner approvals and merge authorization; security/license review and targeted device/API checks NOT VERIFIED.

INVARIANTS: REAL STATE > HANDOFF > MEMORY > CHAT; no automatic merge, backend, remote inference, autosave, unapproved Android editor, force push, or false PASS.

NEXT: Compare current PR head to this verified SHA; inspect active jobs/reviews, close any technical failures, obtain owner signoff, seek explicit merge approval only after gates are green.

VERIFY-FIRST: Check live GitHub state and all exact-head checks. Do not treat this handoff as proof of checks on a later commit.

## 2026-12-25 — hardening delta (same PR #6)
- Reconciled predecessor `ce84b7d86fe9f8a13ba34e842af36b152af573bb`, master `85865d4a1c946de636805aa23fb510b968054220`, no formal reviews. Prior CI was green only for predecessor.
- GAP-01: generated npm lockfile v3 from the exact root and two workspace manifests; clean npm ci succeeded (Node 24.24.0 / npm 11.21.3 locally). Three npm-based Actions workflows now use npm ci; filtered Android/browser workflows include lockfile and workspace manifest changes. No dependency manifest range changes.
- GAP-02: Chromium reference benchmark now tests exactly 1,048,576 ASCII UTF-8 bytes, simple and mixed technical fixtures (GFM/table/task/code/math, no Mermaid in the measured workload), same-length tail replacements to stay within Preview guardrail, 5 warmups and 30 measured samples per fixture, nearest-rank p95, rendered tail verification, 100/500 ms limits unchanged. Measures steady-state plain-text edits, not full structural reparse/initial render/device performance.
- Local verification of the staged code: clean npm ci PASS; 37/37 unit tests PASS; TypeScript/Vite production build PASS; route JS 252.8 KiB gzip (<=300); governance self-tests/validation PASS; Playwright discovery PASS. Browser execution NOT VERIFIED: local Chromium executable missing, Playwright browser download returned HTTP 403. Actions must run both new workloads and full browser matrix against this checkpoint. Android build not run locally.
- New SECURITY/QUALITY blocker: npm audit on the resolved lockfile reports 18 affected package entries (2 critical, 5 high, 5 moderate, 6 low); npm audit --omit=dev reports 11 (5 high, 6 low, 0 critical). Critical entries vitest/tinypool are in the dev graph; high production entries pdfjs-dist, zod (nested @ag-ui/core), @ag-ui/core, @openuidev/react-headless and @openuidev/react-ui include propagation through dependency chains, not necessarily independent vulnerabilities or reachable exploits. Prior unlocked graph cannot be reconstructed for comparison. No automatic force fix or major dependency upgrade; review advisory applicability, safe version remedies and licenses with SECURITY_OWNER/QUALITY_OWNER. Review the reader/PDF and Intelligent UI domain impact before changing those dependencies. CI-09/CI-10 remain pending; no acceptance checkboxes advanced.
- NEXT: verify new exact PR HEAD, CI and both 1 MiB benchmarks; scope remediation of the audit findings with affected owners; complete native picker/device and independent security review; merge only once all applicable gates pass with recorded approvals.
