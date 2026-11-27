<img src="assets/logo.svg" width="72" alt="">

# Parma Lab Project Finder

A browser app for the Parma lab's running project log (the Word file of projects and their bullet-point updates). It runs as a claude.ai artifact, so nobody installs anything.

## What it does

- **Search** every project by name or any word in its log: a person, vendor, part number or test stand. Matches are highlighted. Filter by status, person or recent activity.
- **Status**: every project is shown as **In progress**, **Completed** or **Cancelled**. Cancelling a project requires a reason, which is shown on the project, in the list and in the copied status list. Until someone sets a status, the app shows Claude's suggestion from the log.
- **Completion dates**: marking a project Completed asks for the date it was finished (today by default), and the date can be changed later. In-progress projects can have an optional target completion date; past dates are flagged as overdue. Dates show in the list, the grouped overview and the copied status list, and the list can be sorted by completion date.
- **List all projects** grouped by status, with the last update date and the next step, what it's waiting on, or why it was cancelled. "Copy list" gives a plain-text status report.
- **Add updates** to any project from the app, with a date. Status changes are logged as updates too.
- **Claude summaries**: Claude writes each project's status, next step, who it's waiting on, people and topics, and refreshes them in the background when updates are added or a new file is uploaded. **Ask Claude** answers questions about all projects or one project.
- **Upload a new version** of the Word file. You see which projects changed before anything is replaced. Old versions are kept and can be restored. Updates and statuses added in the app are kept across uploads.
- **Download Word file**: exports the log, including updates added in the app, in the same layout, so it can be uploaded again later. Updates that already appear in the file are not shown twice.

## Word file layout

Each project is a **bold top-level bullet** (or a heading). Its updates are bullets underneath it; deeper bullets are details. Dates written as `m/d/yy` are picked up as entry dates. A project titled `NEXT` with a single `Next` bullet is treated as a template placeholder and skipped.

## Files

- `project-finder.html` – the whole app. It is the artifact's page content (the artifact host adds the `<html>`/`<head>` wrapper).
- `tests/smoke.js` – headless-browser test that uses invented sample projects only.
- `assets/logo.svg` – the app logo: a round-bottom flask that doubles as a magnifying glass. It is also inlined in the page header and used as the favicon.
- `assets/thumbnail.png` – the artifact's gallery card picture. Publish it alongside the page as `thumb.png`.

## Where the data lives

Project data is **not** stored in this repository. It lives in the artifact's shared database on claude.ai:

| Collection | Contents | Who can write |
| --- | --- | --- |
| `library/current` | The current Word file, parsed into projects | Editors |
| `versions`, `versionIndex` | Earlier uploads (last 15 kept) | Editors |
| `status` | Status set by a person, with the completion or target date and the cancellation reason | Contributors and up |
| `updates` | Updates added in the app | Contributors and up |
| `briefs` | Claude's summary per project | Contributors and up |

Opened outside claude.ai (for example from a local copy), the app still reads a Word file you choose and lets you try everything, but nothing is saved.

## Publishing changes

The live app is a claude.ai artifact. After editing `project-finder.html`, republish it to the same artifact so the link and its data stay the same. The artifact declares these capabilities: `db` (with the access rules above), `user` (profile names), `sample` (Claude) and `downloads` (Word export).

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

The `playwright` version in `package.json` must match the Chromium build installed on the machine.
