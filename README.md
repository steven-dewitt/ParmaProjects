<img src="assets/logo.svg" width="72" alt="">

# Parma Lab Project Finder

A browser app for the Parma lab's running project log (the Word file of projects and their bullet-point updates). It runs as a claude.ai artifact, so nobody installs anything.

All data stays **on your computer**: the Word file you upload, project statuses, dates and updates are saved in your browser's storage (IndexedDB) after every change. Nothing is stored online. Each browser keeps its own copy, so use **Backup** to move projects to another computer or browser.

## What it does

- **Search** every project by name or any word in its log: a person, vendor, part number or test stand. Matches are highlighted. Filter by status or recent activity.
- **Status**: every project is shown as **In progress**, **Completed** or **Cancelled**. Cancelling a project requires a reason, which is shown on the project, in the list and in the printout. Projects without a status count as In progress.
- **Completion dates**: marking a project Completed asks for the date it was finished (today by default), and the date can be changed later. In-progress projects can have an optional target completion date; past dates are flagged as overdue. The list can be sorted by completion date.
- **Status lines in the Word file**: lines such as `Status set to Completed (completed 2/23/26).` or `Status set to Cancelled. Reason: ...` set the project's status when the file is uploaded (the upload preview lists them first). A status set in the app later than the line's date is kept. The app's Word export writes these lines, so an exported file round-trips.
- **List all projects** grouped by status, with dates and each open project's latest entry or each cancelled project's reason. "Copy list" gives a plain-text status report.
- **Print list**: makes a landscape PDF of every project (or only those matching your search and filters), grouped by status, with completion and target dates, overdue flags, cancellation reasons, each open project's latest entry and, optionally, each project's full log. Pages are numbered. Open the PDF and print it. (Browsers don't allow printing directly from inside a claude.ai page, so the app makes a file instead.)
- **Add updates** to any project, with a date. Status and date changes are logged as updates too.
- **Upload a new version** of the Word file. You see which projects changed, and which statuses the file sets, before the file is replaced. Updates, statuses and dates added in the app are kept.
- **Download Word file**: exports the log, including updates added in the app, in the same layout.
- **Backup**: saves everything to a `.json` file in your files, and restores from one. The app reminds you when there are changes and no backup for a week. Browser storage is lost if the browser's site data is cleared, so keep a backup.
- **Ask Claude** (only when the page is open in Claude): answers questions about the log. The text is sent to Claude to answer; nothing is saved online.

## Word file layout

Each project is a **bold top-level bullet** (or a heading). Its updates are bullets underneath it; deeper bullets are details. Dates written as `m/d/yy` are picked up as entry dates. A project titled `NEXT` with a single `Next` bullet is treated as a template placeholder and skipped.

## Files

- `project-finder.html` – the whole app. It is the artifact's page content (the artifact host adds the `<html>`/`<head>` wrapper).
- `tests/smoke.js` – headless-browser test that uses invented sample projects only.
- `assets/logo.svg` – the app logo: a round-bottom flask that doubles as a magnifying glass. It is also inlined in the page header and used as the favicon.
- `assets/thumbnail.png` – the artifact's gallery card picture. Publish it alongside the page as `thumb.png`.

## Where the data lives

Project data is **not** stored in this repository or online. It lives in the browser on your computer, in an IndexedDB database named `parma-project-finder` with these entries:

| Entry | Contents |
| --- | --- |
| `library` | The current Word file, parsed into projects |
| `statuses` | Status per project, with completion or target date and cancellation reason |
| `updates` | Updates added in the app |
| `meta` | When data last changed and when the last backup file was saved |

Two open tabs of the app stay in step. If the browser won't keep data (some private windows), the app says so and asks you to save a backup file.

## Publishing changes

The live app is a claude.ai artifact. After editing `project-finder.html`, republish it to the same artifact so the link and its data stay the same. The artifact declares two capabilities: `sample` (Ask Claude) and `downloads` (Word, PDF and backup files). It declares no database. The PDF libraries (jsPDF and jsPDF-AutoTable) are loaded from jsDelivr only when someone prints.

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
