# Tenths

Billing review for Ontario family lawyers who work on Legal Aid Ontario (LAO) certificates.

It checks work logs against published LAO rules before an account is submitted, helps draft
requests for additional hours, and tracks each certificate's deadlines. Everything runs in the
browser. There is no server, account or tracking.

Tenths is an independent tool. It is not affiliated with, endorsed by, or operated by Legal Aid
Ontario. It does not give legal advice, submit anything to LAO, or decide what LAO will pay.

## Run it

You need [Node.js](https://nodejs.org) 20.19 or newer.

```bash
npm install
```

```bash
npm run dev
```

Open the address it prints. The marketing page is at `/` and the workspace at `/workspace/`.
To see it with data, choose **Load demonstration data** on the empty dashboard.

### Build and host

```bash
npm run build
```

```bash
npm run preview
```

The build writes static files to `dist/`. Any static host can serve them, in a subfolder too.
Use HTTPS (or `localhost`), because browsers switch off file fingerprints and copying to the
clipboard on plain HTTP. The security policy that blocks outside requests is part of the built
pages, not the development server.

### GitHub Pages

The `docs/` folder holds a built copy of the site for GitHub Pages. In the repository's
**Settings > Pages**, choose **Deploy from a branch**, then this branch and the `/docs` folder.
Pages does not build the site itself, so after changing the code, rebuild that copy and push it:

```bash
npm run build:pages
```

Do not edit files in `docs/` by hand. Each build replaces the whole folder. Everything in it is
public once Pages is on, even if the repository is private.

### Test

```bash
npm test
```

```bash
npm run test:e2e
```

The first command runs the unit tests. The second builds the site and drives it in Chromium. If
Playwright has no browser yet, run `npx playwright install chromium` once.

### Re-check the LAO rules

```bash
npm run verify:rules
```

This downloads LAO's published documents and confirms that every quotation in the rules database
is still there, on the page cited. Run it when LAO updates a handbook. It is the only part of the
project that contacts another server, and the product itself never runs it. Behind a corporate
proxy, set `NODE_USE_ENV_PROXY=1` first.

## What it does

| Area | What you can do |
| --- | --- |
| Dashboard | See cases, logs waiting, possible issues, requests, deadlines and recent activity |
| Review Work Log | Upload PDF, DOCX, CSV or XLSX, check what was read, review flags, edit, export |
| Additional Hours Requests | Answer questions, get a structured draft with gaps marked, approve it, export |
| Cases | Keep certificate details, hours, and linked logs, requests and deadlines |
| Billing Deadlines | Calculate LAO dates for each certificate, add your own, get reminders |
| LAO Billing Rules | Search 101 rules with sources, and edit, add, turn off or re-verify them |
| Settings | Back up, restore, delete, set preferences, and read the tool's limits |

### How flags are classed

- **Confirmed rule conflict:** the entry itself shows a conflict with a rule whose status is
  verified. If you mark that rule for review, its flags drop to a potential concern.
- **Potential compliance concern:** it may conflict, but the answer depends on something the log
  does not show.
- **Documentation suggestion:** no rule is engaged, and more detail would help.

Suggested wording keeps your words and adds blanks such as `[fill in: which counsel or party]`.
It never supplies a fact. The uploaded file is stored as received and is never changed.

## Limitations

**Reading documents**

- Scanned PDFs and photos cannot be read. There is no text recognition (OCR).
- Older `.doc` and `.xls` files must be saved as `.docx` or `.xlsx` first.
- Limits are 25 MB, 400 PDF pages and 5,000 entries a file. Unusual layouts can be misread, so a
  check screen shows everything before it is saved.

**Checks and rules**

- Checks match wording and arithmetic, in English only. They can miss problems and can flag work
  that is fine.
- Rules were read on December 29, 2026, in the Legal Aid Services Rules (consolidated to March 31,
  2025), the Tariff and Billing Handbook (July 27, 2026), the Disbursements Handbook (April 2026)
  and LAO's web pages. LAO can change them at any time.
- Nine rules are marked for manual review because LAO's own documents disagree or look dated. The
  reason is shown on each one.
- Tariff tables cover certificates issued on or after October 16, 2023. Older certificates need
  LAO's point-in-time Rules.
- The rules read here do not say what happens when a deadline falls on a weekend or holiday. Dates
  are shown as calculated.
- Hours requests are drafts, not LAO's own forms.

**Privacy**

- Saved data is not encrypted by this tool. Anyone who can use the browser profile may be able to
  read it, and browser extensions may see the page.
- Clearing site data, or closing a private window, deletes everything. Keep backups. Backup files
  are not encrypted either.
- Reminders appear only while the workspace is open. A calendar file can be downloaded for
  reminders elsewhere.

**Tested in** Chromium only. Firefox and Safari have not been tested.

## How it is built

React and TypeScript with Vite, pdf.js for PDF text, fflate for Office files, and self-hosted
Public Sans and Source Serif 4.

| Folder | Holds |
| --- | --- |
| `src/marketing` | The public page and its scroll reveals |
| `src/workspace` | Navigation and the workspace screens |
| `src/components`, `src/styles` | Shared interface parts and design tokens |
| `src/documents` | Reading PDF, DOCX, CSV and XLSX into entries |
| `src/rules` | The rules database, sources, search and edits |
| `src/analysis` | The checks, suggestions and review decisions |
| `src/requests` | Drafting, gap marking and approval of hours requests |
| `src/cases`, `src/deadlines` | Case records, date arithmetic, LAO deadlines, calendar file |
| `src/persistence` | Local storage, backup and deletion |
| `src/exports` | Word, Excel and CSV writers |
| `tests` | Unit tests, browser tests, and documents made by other software |

The product name is set in `src/config/brand.ts` and in the two HTML files.
[notes/PLAN.md](notes/PLAN.md) explains the design, and [notes/STAGES.md](notes/STAGES.md) records
what each stage delivered.
