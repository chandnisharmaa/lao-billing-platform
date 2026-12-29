# Stage reports

What was implemented at each stage, what works, and what is incomplete.

## Stage 1: Plan and scaffold

- **Implemented:** project configuration, module layout, content security policy, build plan.
- **Sources:** all six official LAO sources named in the brief were reachable on 2026-12-29 and
  were read before any rule was encoded. The Tariff and Billing Handbook is dated July 27, 2026,
  the Disbursements Handbook April 2026 (file dated July 2026), and the Legal Aid Services Rules
  are consolidated to March 31, 2025.
- **Incomplete:** no user-facing features yet.

## Stage 2: Visual foundation

- **Implemented:** colour, type and spacing tokens; self-hosted Public Sans and Source Serif 4;
  buttons, form fields, notices, inline confirmation, flag markers and fill-in blanks; the shared
  domain types; calendar arithmetic and LAO billing periods.
- **Works:** seven date tests pass, including LAO's own published deadline example.
- **Incomplete:** workspace-specific table and form styles arrive with the workspace.

## Stage 3: Marketing site

- **Implemented:** hero, the problem, log review preview, additional hours, deadlines, privacy and
  final call to action, with staggered scroll reveals that respect reduced motion.
- **Works:** the preview entries can be selected, and the deadline section calculates real dates
  from any issue date. Checked at 1360 and 390 pixels wide.
- **Incomplete:** the preview flags are held as fixed text until the analysis exists; a test then
  ties them to the real checks.

## Stage 4: Local storage, cases and dashboard

- **Implemented:** IndexedDB storage with ordered writes, failure reporting and syncing between
  tabs; workspace navigation; case records with validation; the dashboard tables; deletion that
  asks whether linked records go too.
- **Works:** a case added in the browser survives a reload; storage and case tests pass; no
  horizontal overflow at 390 pixels.
- **Incomplete:** logs, requests, deadlines and rules appear in the navigation as their stages land.
