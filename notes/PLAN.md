# Build plan

## Purpose

Help Ontario family lawyers who bill Legal Aid Ontario (LAO) certificates to see billing
risks before they submit an account, justify additional hours, and keep on top of LAO
deadlines. It is a review tool, not a chatbot or a general legal assistant.

## Shape

- A static site with two entry pages: the marketing page (`/`) and the workspace
  (`/workspace/`). No server, no account, no onboarding.
- All extraction, analysis and storage happen in the browser. A Content Security Policy in
  the production build limits every request to the site's own origin.
- Few runtime dependencies: React, pdf.js (PDF text), fflate (zip for DOCX and XLSX) and two
  self-hosted typefaces.

## Modules

| Module | Folder | Responsibility |
| --- | --- | --- |
| UI components | `src/components`, `src/styles` | Shared controls and visual tokens |
| Marketing | `src/marketing` | Public page and scroll reveals |
| Workspace | `src/workspace` | Navigation and the seven work areas |
| Document processing | `src/documents` | PDF, DOCX, CSV and XLSX extraction into entries |
| Rules engine | `src/rules` | Rules database, sources, user edits, search |
| Log analysis | `src/analysis` | Checks, flags, suggestions, decisions |
| Request generation | `src/requests` | Additional-hours drafts, gaps, approval |
| Case management | `src/cases` | Case records and links |
| Deadlines | `src/deadlines` | Date arithmetic, official deadlines, calendar export |
| Persistence | `src/persistence` | IndexedDB storage, backup, deletion |
| Exports | `src/exports` | CSV, XLSX and DOCX writers |

## Principles that shape the code

1. **No invented rules.** Every built-in rule cites an official LAO document, a section and
   page, a short quotation, and the date it was checked. `npm run verify:rules` downloads the
   official documents and confirms each quotation is still there.
2. **Three kinds of flag.** Confirmed rule conflict, potential compliance concern, and
   documentation suggestion. A flag can only be "confirmed" when the entry itself shows the
   conflict and the rule behind it is verified.
3. **No invented facts.** Suggested wording keeps the lawyer's words and adds visible
   fill-in blanks for anything the tool cannot know.
4. **The original is never changed.** The uploaded file is stored as received with its
   SHA-256 fingerprint; edits are made to a separate working copy.
5. **The lawyer decides.** Suggestions can be accepted, declined, edited or overridden, and an
   hours request cannot be exported until every section is reviewed and approved.

## Stages

1. Plan and scaffold
2. Visual foundation
3. Marketing site
4. Persistence, cases and dashboard
5. Document processing
6. Rules database (before log review, because the checks cite it)
7. Log review
8. Additional hours requests
9. Deadlines
10. Testing and documentation

Each stage is tested, committed and pushed on its own. `notes/STAGES.md` records what was
implemented, what works and what is incomplete.
