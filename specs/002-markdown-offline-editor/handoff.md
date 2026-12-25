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

## 2026-12-25 — security and performance remediation (same PR #6)
- Reconciled exact predecessor 795c0ede4800c8f017fb72b9241fa9c7e8f6cb2c: Spec Kit, lint, Android PASS, Vercel success; frontend and Chromium matrix FAIL on the technical 1 MiB preview (reference p95 1875.8 ms; retry 1540.3 ms), plain 269.8 ms PASS, Firefox/WebKit jobs PASS. No formal approvals.
- Preserve 100/500 ms budgets and both fixtures. In-place Text.replaceData on one validated Text node (cross-node delta rejected to full reparse), skip unnecessary offset writes for same-length edit, enforce maximum code units and Unicode boundaries even on incremental path. No trust-boundary relaxation.
- Security candidate: exact Vitest 4.1.12 (removes Tinypool), PDF.js 6.2.108 (loading-task lifecycle migration, XFA disabled), scoped override of @ag-ui/core 1.0.8 under @openuidev/react-headless 0.18.12 (outside upstream 0.0.x range; deliberate compatibility risk, requires affected UI/SECURITY/QUALITY owner review and remove when upstream supports patched core). Zod resolves to 4.6.7. Local adapter event identifiers and SSE fixture tested without networking. No automatic force upgrade, no inference/remote transport enabled.
- npm audit on final resolved graph: 0 critical / 0 high / 4 moderate / 7 low package entries. Production-only: 0 critical / 0 high / 0 moderate / 7 low. Audit-level=high exits 0, enforced as an explicit frontend CI step. Remaining low/moderate and license/independent security review not waived.
- Root reader CSS remotely imported Google Fonts; browser trace demonstrated application startup failed when the external CSS preload failed. Removed remote import; existing system font fallback maintained (typography may vary). Added no external requests assertion in reader smoke and PDF extraction/canvas smoke.
- Local candidate evidence (Node 24, npm 11, Chromium 158): 39 unit tests PASS, TypeScript/Vite build PASS, 252.9 KiB gzip route PASS, npm ci dry-run PASS, governance checks PASS, 4 reader smoke tests PASS (PDF, OpenUI, offline shell), 5 focused Markdown browser tests PASS (offline, Mermaid, negative security, incremental and cap). Intermediate build with preview fix before AG-UI override: plain p95 source 36.8 / preview 328.5 ms; technical source 46.8 / preview 286.9 ms, both PASS. Final local benchmark repeat in progress at checkpoint; official reference CI required on published HEAD. Local testing not a substitute for GitHub runner matrix or actual Android device.
- CI-09 evidence mapping (NOT APPROVED): CA01/02/03/04 and D01/D04 core/preview unit + browser tests; CA05/06/07/12 and D02 local save mocks/unit/diff/error, real picker permission/revocation/TOCTOU pending DATA_OWNER; CA08 rich renderer unit/E2E, offline broad rich device coverage pending; CA09 320px browser evidence, actual Android PWA touch/IME/focus/accessibility pending PLATFORM_OWNER; CA10/D03 negative tests and isolation plus dependency audit, independent bridge/Mermaid/SVG/threat review and licenses pending SECURITY_OWNER; CA11 local-only frontend/build, egress tests; D05 final exact-head CI and QUALITY_OWNER signoff not yet present.
- CI-10: owner roster and reviews remain outstanding, specifically review the AG-UI major override, PDF.js API migration, bridge, and runtime font change. Conditional maintainer merge authorization remains subject to all gates. Do not mark all 13 tasks complete, bypass gates, or merge until accepted.
- NEXT: watch exact-head CI, confirm unchanged benchmark budgets, complete named owners' review and real-device/picker evidence. No new workstream or merge.
