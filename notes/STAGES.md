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

## Stage 5: Document processing

- **Implemented:** readers for PDF, DOCX, CSV/text and XLSX; column detection from headings or
  contents; date, time, duration and amount parsing; a check screen for ambiguous dates, missing
  years, blank dates and rows set aside; the original document view with its fingerprint.
- **Works:** ten ground-truth entries extracted with every field correct from eight files made by
  Word, Excel, LibreOffice, ReportLab and plain CSV writers. In a separate stress run, 120
  randomly generated PDF layouts (2,306 entries) were also read without an error. Scans, locked,
  damaged, empty, oversized and unsupported files each explain what to do. A downloaded original
  is byte-for-byte the file that was uploaded.
- **Incomplete:** scanned PDFs are not read (no text recognition). PDFs with unusual layouts, such
  as rotated text or tables nested in tables, may need the CSV or Excel export instead.

## Stage 6: Rules database

Built ahead of log review because every check cites it.

- **Implemented:** 101 rules in eleven topics, each with an explanation, source link, section and
  page, short quotation, scope, status and the date it was checked; search and filters; editing,
  adding, turning off, re-verifying and restoring rules; a "due for another look" reminder; and
  `npm run verify:rules`, which re-checks every quotation against LAO's live documents.
- **Works:** all 171 quotations were found on the cited pages on 2026-12-29. The checker was shown
  to fail on a wrong quotation and on a wrong page.
- **Needs manual review:** nine rules, because LAO's own documents disagree or look dated. They are
  the law clerk rate (one cent apart), the annual limit exemption process, payment times, court
  day entry, section 54 assessments, the 50 km travel threshold, family assessment hours,
  specialist report fees and title search fees.

## Stage 7: Work log review

- **Implemented:** 51 checks covering vague and thin descriptions, missing information, tenths,
  times that disagree or overlap, the daily limit, lunch and waiting time, possible duplicates
  within and between logs, voicemail, administrative work, account preparation, travel, staff
  instruction, certificate dates, billing deadlines, authorized hours and disbursements. Each flag
  shows the original entry, issue, reason, suggestion, LAO reference and confidence. Suggestions
  can be accepted, rejected or overridden with a reason; entries can be edited, noted, left out or
  restored. Exports to Word, Excel and CSV, plus a separate review record.
- **Works:** LAO's own published sample docket raises no flags. Eighteen well-documented entries
  raise none either. A "confirmed" flag needs a verified rule and an entry that shows the conflict
  by itself. Accepted wording contains only the lawyer's words, joining words and visible blanks.
  Exports were opened with python-docx, openpyxl and LibreOffice. 2,000 entries are reviewed in
  about a third of a second.
- **Incomplete:** the checks read wording by pattern, in English only. They can miss a problem or
  raise one that isn't there, which is why each flag states its confidence and can be overridden.

## Stage 8: Additional hours requests

- **Implemented:** three routes (added authorization, discretionary increase, case management
  budget) with the LAO rules behind each; saved answers on the certificate, hours, complexity,
  unforeseen developments, completed and remaining work and reasons; figures and court attendances
  copied from a reviewed log; a sectioned draft that can be edited; advice when answers don't fit
  LAO's requirements; approval by a named lawyer; Word, text and print export.
- **Works:** tests confirm that every word in a draft is the lawyer's own, a fixed set of joining
  words, or arithmetic. Missing answers become blanks. Export refuses to run until every section is
  read, no blank remains and the draft is approved, and any later change withdraws the approval.
- **Incomplete:** the draft is not LAO's own form. LAO takes discretion requests on its Request for
  Discretion form, so the text has to be copied into it.

## Stage 9: Deadlines, settings and demonstration data

- **Implemented:** LAO deadlines calculated from each certificate's own dates (billing, extension
  request, termination, acknowledgement, travel); deadlines that start from events such as an
  account being settled; manual deadlines; reminders; an overview of cases needing attention;
  a calendar file for outside reminders; settings with storage details, backup and restore,
  preferences, deletion controls and an account of the tool's limits; three demonstration cases.
- **Works:** results match LAO's published example. Every LAO deadline starts unconfirmed, cites
  its rule, and disappears if that rule is turned off. A backup restores every record and original
  file exactly, and a damaged or foreign file is refused or cleaned field by field.
- **Incomplete:** reminders appear only while the workspace is open. LAO's rules read here do not
  say what happens when a deadline falls on a weekend or holiday, so dates are shown as calculated
  and should be treated as firm.

## Stage 10: Testing and documentation

- **Implemented:** 212 unit tests and 44 browser tests that run against the production build, and
  the README.
- **Covered:** uploads and extraction accuracy in eight formats; every kind of check, with
  well-documented entries that must not be flagged; request wording and the approval lock;
  deadlines; storage, backup and deletion; privacy boundaries (no outside request, and the browser
  refusing an attempted one); 320 to 1920 pixel screens; scroll reveals and reduced motion; an
  accessibility audit (axe, WCAG 2.2 AA) of every screen at two sizes; keyboard use; and error
  handling for bad files, blocked storage and full storage.
- **Found and fixed here:** marketing content flashed visible before its reveal; unfamiliar column
  headings were read as a stray row; and wording such as "left VM", "Emails (3)", "status review"
  and matters not reached was misread by the checks.
- **Not tested:** Firefox and Safari, which were not available; screen readers, beyond the
  automated audit; and real client dockets, which this work did not have.

## Stage 11: Owed

- **Implemented:** a new name (Owed, formerly Tenths), logo, typeface and colours; website copy
  rewritten in plain language; an explainer that turns tenths of an hour into minutes and dollars; a
  phone layout for the app with a tab bar, lists in place of wide tables and one entry at a time;
  installation to a home screen and offline use; privacy policy, terms, accessibility page and
  licence list; and a checklist with questions for a lawyer in `BEFORE_LAUNCH.md`.
- **Works:** 216 unit tests and 53 browser tests pass. They now also cover the explainer, the phone
  layout, offline use, the policy pages without scripts, and a check that the dollar rate matches the
  rules database. Backups made under the old name still restore.
- **Found and fixed here:** the offline copy was ignored on servers that send a `Vary` header, and
  hidden radio buttons widened the log review page on a phone.
- **Incomplete:** the policies give a contact email but no business name, and no lawyer has reviewed them. Owed is not in the App Store. It has not been tested on a real phone, in Safari or in Firefox.
  The old typeface package is still listed in `package.json` but is no longer used or shipped.

## Stage 12: Simpler pages

- **Implemented:** one main button, **Try Owed**, in the header, beside the headline and at the end;
  about half the words on the website, with one idea and one picture in each section; a shorter
  dashboard that no longer lists the same deadline twice.
- **Moved, not lost:** details cut from the website (scanned files, GitHub's visitor logs, licences)
  are still in the app, the privacy policy and the terms.

## Stage 13: Testing on real and made-up files

- **Real dockets:** 24 public filings, most of them cost claims by Ontario lawyers to the Ontario
  Energy Board, holding 3,662 entries whose dates and hours could be listed independently. The reader
  found 25% of them at first and 3,661 now. The filings name real people, so they are not kept here.
- **Made-up files:** 1,520 logs with 35,760 entries in CSV, Excel, Word and PDF, checked field by
  field. One entry was wrong. In the last set, which was made after the work was finished, 10,030 of
  10,038 were right, and the cause of the other eight was then fixed.
- **Hostile files:** about 420 damaged, oversized or malicious files. None crashes or hangs the app.
- **Also checked:** 12,069 certificates' deadlines against Python's calendar; 9,345 entries exported
  and read back; 1,500 random requests, none of which could be exported unapproved; 2,058 random
  clicks; a 5,000-entry log; and Firefox and WebKit.
- **Found and fixed here:** PDFs holding letters, forms or several dockets lost most entries; an entry
  could be taken for a page header and dropped; descriptions in two-line listings went to the next
  entry; damaged PDFs and huge files crashed; conference calls counted as court; long logs were slow.
- **Not tested:** dockets actually sent to LAO, Safari and real phones, and screen readers.

## Stage 14: Tenths Ontario

- **Implemented:** the product is called Tenths again, with "Ontario" beside it in the logo, page
  titles and installed app. Earlier stages keep the name Owed, which it had at the time.
- **Works:** saved work and backups made under either name still open, and copies of the site kept
  for offline use under the old name are cleared away.
- **Open:** a lawyers' time tracker called Tenths already exists. See `BEFORE_LAUNCH.md`.
