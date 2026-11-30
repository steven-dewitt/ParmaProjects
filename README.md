<img src="assets/logo.svg" width="72" alt="">

# Parma Lab Project Finder

A browser app for the Parma lab's running project log (the Word file of projects and their bullet-point updates). It runs as a claude.ai artifact, so nobody installs anything.

The app is **single-user**: everything you save is kept in your own private space. Anyone else who opens the link gets an empty app of their own and cannot see your file, statuses or updates.

## What it does

- **Search** every project by name or any word in its log: a person, vendor, part number or test stand. Matches are highlighted. Filter by status, person or recent activity.
- **Status**: every project is shown as **In progress**, **Completed** or **Cancelled**. Cancelling a project requires a reason, which is shown on the project, in the list and in the printout. Until you set a status, the app shows Claude's suggestion from the log.
- **Completion dates**: marking a project Completed asks for the date it was finished (today by default), and the date can be changed later. In-progress projects can have an optional target completion date; past dates are flagged as overdue. The list can be sorted by completion date.
- **List all projects** grouped by status, with dates and the next step, what it's waiting on, or why it was cancelled. "Copy list" gives a plain-text status report.
- **Print list**: makes a landscape PDF of every project (or only those matching your search and filters), grouped by status, with completion and target dates, overdue flags, cancellation reasons, next steps and, optionally, Claude's summaries and each project's full log. Pages are numbered. Open the PDF and print it. (Browsers don't allow printing directly from inside a claude.ai page, so the app makes a file instead.)
- **Add updates** to any project, with a date. Status and date changes are logged as updates too.
- **Claude summaries**: Claude writes each project's status, next step, who it's waiting on, people and topics, and refreshes them in the background when updates are added or a new file is uploaded. **Ask Claude** answers questions about all projects or one project.
- **Upload a new version** of the Word file. You see which projects changed before the file is replaced. Updates, statuses and dates added in the app are kept across uploads.
- **Download Word file**: exports the log, including updates added in the app, in the same layout, so it can be uploaded again later.

## Word file layout

Each project is a **bold top-level bullet** (or a heading). Its updates are bullets underneath it; deeper bullets are details. Dates written as `m/d/yy` are picked up as entry dates. A project titled `NEXT` with a single `Next` bullet is treated as a template placeholder and skipped.

## Files

- `project-finder.html` – the whole app. It is the artifact's page content (the artifact host adds the `<html>`/`<head>` wrapper).
- `tests/smoke.js` – headless-browser test that uses invented sample projects only.
- `assets/logo.svg` – the app logo: a round-bottom flask that doubles as a magnifying glass. It is also inlined in the page header and used as the favicon.
- `assets/thumbnail.png` – the artifact's gallery card picture. Publish it alongside the page as `thumb.png`.

## Where the data lives

Project data is **not** stored in this repository. It lives in the artifact's database on claude.ai, under each person's private path `data/users/<their id>/`:

| Document | Contents |
| --- | --- |
| `library` | The current Word file, parsed into projects |
| `statuses` | Status per project, with completion or target date and cancellation reason |
| `briefs` | Claude's summary per project |
| `workspace/updates/*` | Updates added in the app, one document each |

Opened outside claude.ai (for example from a local copy), the app still reads a Word file you choose and lets you try everything, but nothing is saved.

## Publishing changes

The live app is a claude.ai artifact. After editing `project-finder.html`, republish it to the same artifact so the link and its data stay the same. The artifact declares these capabilities: `db` (default rules, which keep `data/users/<id>/` private to each person), `user` (to know whose data to load), `sample` (Claude) and `downloads` (Word and PDF files). The PDF libraries (jsPDF and jsPDF-AutoTable) are loaded from jsDelivr only when someone prints.

## Testing

```bash
npm install
```

```bash
npm test
```

To also check that a real project file parses (nothing is saved or printed except counts):

```bash
npm test -- path/to/Projects.docx
```

The `playwright` version in `package.json` must match the Chromium build installed on the machine. The PDF checks use `pdftotext` (from poppler) when it is installed.
