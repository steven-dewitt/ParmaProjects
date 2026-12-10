// Smoke test for project-finder.html, run in headless Chromium with Playwright.
// Uses invented sample projects only, so no real project data is needed or committed.
//   npm install && npm test
//   npm test -- path/to/real.docx   (optional: also parse a real file, nothing is saved)
const { chromium } = require("playwright");
const fs = require("fs");
const os = require("os");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const JSZIP = require.resolve("jszip/dist/jszip.min.js");
const realDocx = process.argv[2];

const SAMPLE = [
  { id: "x", title: "Wind test stand wiring", hl: true, entries: [{ l: 0, t: "Ordered connectors 1/5/26" }, { l: 1, t: "Detail under the first entry" }], app: [] },
  { id: "x", title: "Office printer", hl: false, entries: [{ l: 0, t: "Waiting on IT to approve 2/1/26" }, { l: 0, t: "Clips & brackets <ordered>" }], app: [] },
  { id: "x", title: "Learning series", hl: true, entries: [{ l: 0, t: "Started planning 3/3/26" }], app: [] },
];

let failures = 0;
const check = (ok, msg) => { console.log(`${ok ? "PASS" : "FAIL"}  ${msg}`); if (!ok) failures++; };

(async () => {
  const src = fs.readFileSync(path.join(ROOT, "project-finder.html"), "utf8");
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "pf-"));
  // The artifact host wraps the page in this skeleton; reproduce it for the test.
  fs.writeFileSync(path.join(tmp, "index.html"), '<!doctype html><html><head><meta charset=utf8><meta name=viewport content="width=device-width,initial-scale=1,viewport-fit=cover"><style>[hidden]{display:none!important}body{margin:0}</style></head><body>' + src + "</body></html>");

  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.route(/cdnjs\.cloudflare\.com.*jszip/, (r) => r.fulfill({ path: JSZIP, contentType: "application/javascript" }));
  await page.route(/fonts\.g/, (r) => r.abort());
  await page.route(/cdn\.jsdelivr\.net\/npm\/jspdf@/, (r) => r.fulfill({ path: path.join(ROOT, "node_modules/jspdf/dist/jspdf.umd.min.js"), contentType: "application/javascript" }));
  await page.route(/cdn\.jsdelivr\.net\/npm\/jspdf-autotable@/, (r) => r.fulfill({ path: path.join(ROOT, "node_modules/jspdf-autotable/dist/jspdf.plugin.autotable.min.js"), contentType: "application/javascript" }));
  await page.goto("file://" + path.join(tmp, "index.html"));

  // 1. Word export -> parse round trip.
  const b64 = await page.evaluate(async (sample) => {
    const blob = await buildDocx(sample);
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let s = ""; for (const b of bytes) s += String.fromCharCode(b);
    return btoa(s);
  }, SAMPLE);
  const docx = path.join(tmp, "Sample.docx");
  fs.writeFileSync(docx, Buffer.from(b64, "base64"));
  const parsed = await page.evaluate(async (b) => parseDocx(Uint8Array.from(atob(b), (c) => c.charCodeAt(0)).buffer), b64);
  check(parsed.length === 3, "export/parse keeps 3 projects");
  check(parsed[0].title === "Wind test stand wiring" && parsed[0].hl === true, "title and highlight survive");
  check(parsed[0].entries[1].l === 1, "indent level survives");
  check(parsed[1].entries[1].t === "Clips & brackets <ordered>", "special characters survive");

  // 2. Open the file in the app (local mode, no Claude runtime).
  await page.setInputFiles("#fileInput", docx);
  await page.waitForSelector("#drawerFoot button");
  await page.click("#btnPublish");
  await page.waitForFunction(() => document.getElementById("count").textContent.includes("projects"));
  check((await page.textContent("#count")).includes("3 projects"), "list shows 3 projects");

  // 3. Add an update to a project.
  await page.click("#list .item >> nth=1");
  await page.fill("#updText", "Printer installed and tested");
  await page.fill("#updDate", "2026-11-20");
  await page.click("text=Add update");
  await page.waitForSelector(".log li.app");
  check((await page.textContent(".log")).includes("Printer installed and tested"), "added update shows in the log");
  check((await page.textContent(".dmeta")).includes("11/20/26"), "latest update date uses the new entry");

  // 4. Mark it Completed, with a completion date.
  await page.click(".seg button.k-complete");
  await page.waitForSelector("#completeDate");
  check(await page.inputValue("#completeDate") !== "", "completion date defaults to today");
  await page.fill("#completeDate", "2026-11-21");
  await page.click("text=Mark as completed");
  await page.waitForTimeout(100);
  check(await page.getAttribute(".seg button.k-complete", "aria-checked") === "true", "Completed status is set");
  check((await page.textContent(".dmeta")).includes("Completed 11/21/26"), "completion date shows on the project");
  check((await page.textContent(".log")).includes("Status set to Completed (completed 11/21/26)."), "status change is logged with its date");
  // Change the completion date afterwards.
  await page.fill("#complDate", "2026-11-22");
  await page.click("text=Change date");
  await page.waitForTimeout(100);
  check((await page.textContent(".dmeta")).includes("Completed 11/22/26"), "completion date can be changed later");

  // 4b. A target completion date on an in-progress project; past dates show as overdue.
  await page.click("#list .item >> nth=0");
  await page.click(".seg button.k-progress");
  await page.waitForTimeout(100);
  await page.fill("#complDate", "2026-01-15");
  await page.click("text=Save date");
  await page.waitForTimeout(100);
  check((await page.textContent(".dmeta")).includes("Overdue, due 1/15/26"), "past target date shows as overdue");
  check((await page.textContent("#list .item >> nth=0")).includes("Overdue"), "overdue shows in the project list");
  await page.click("text=Clear date");
  await page.waitForTimeout(100);
  check(!(await page.textContent(".dmeta")).includes("Due"), "target date can be cleared");
  await page.fill("#complDate", "2099-03-01");
  await page.click("text=Save date");
  await page.waitForTimeout(100);
  check((await page.textContent(".dmeta")).includes("Due 3/1/99"), "future target date shows as due");

  // 5. Cancel another project: a reason is required.
  await page.click("#list .item >> nth=2");
  await page.click(".seg button.k-cancelled");
  await page.click("text=Mark as cancelled");
  check(await page.isVisible("text=Enter the reason"), "cancel without a reason is refused");
  await page.fill("#cancelReason", "Not enough people signed up.");
  await page.click("text=Mark as cancelled");
  await page.waitForSelector(".reason");
  check((await page.textContent(".reason")).includes("Not enough people signed up."), "cancellation reason is shown");

  // 6. Overview lists every project grouped by status, with the reason.
  await page.click("#showAll");
  const groups = await page.$$eval(".group h3", (hs) => hs.map((h) => h.textContent));
  check(groups.join("|") === "In progress1|Completed1|Cancelled1", "overview groups: " + groups.join(", "));
  check((await page.textContent(".group.k-cancelled")).includes("Not enough people signed up."), "cancelled group shows the reason");
  check((await page.textContent(".group.k-complete")).includes("Completed 11/22/26"), "completed group shows the completion date");
  const copied = await page.evaluate(() => statusListText(results().list));
  check(/Office printer \(last update [\d/]+\) - Completed 11\/22\/26/.test(copied) && copied.includes("Due 3/1/99"), "copied list includes completion and target dates");
  await page.selectOption("#fSort", "due");
  check((await page.textContent("#list .item >> nth=0")).includes("Office printer"), "sort by completion date puts earliest date first");
  await page.selectOption("#fSort", "doc");
  await page.click('#statusChips button:has-text("Cancelled")');
  check((await page.textContent("#count")).includes("1 of 3"), "status filter works");

  // 6b. Print the whole list as a PDF (with full logs), and read its text back.
  await page.click('#statusChips button:has-text("All")');
  await page.click("#btnPrint");
  await page.check("#print-logs");
  const [dl] = await Promise.all([page.waitForEvent("download"), page.click("#btnMakePdf")]);
  const pdfPath = path.join(tmp, "list.pdf");
  await dl.saveAs(pdfPath);
  const head = fs.readFileSync(pdfPath).subarray(0, 5).toString();
  check(head === "%PDF-", "print makes a PDF (" + dl.suggestedFilename() + ")");
  let pdfTextOut = "";
  try { pdfTextOut = require("child_process").execFileSync("pdftotext", ["-layout", pdfPath, "-"]).toString(); } catch { console.log("INFO  pdftotext not installed; skipping PDF text checks"); }
  if (pdfTextOut) {
    check(/In progress \(1\)[\s\S]*Completed \(1\)[\s\S]*Cancelled \(1\)/.test(pdfTextOut), "PDF groups projects by status");
    check(pdfTextOut.includes("Not enough people signed up."), "PDF shows the cancellation reason");
    check(pdfTextOut.includes("11/22/26") && pdfTextOut.includes("3/1/99"), "PDF shows completion and target dates");
    check(pdfTextOut.includes("Project logs") && pdfTextOut.includes("Printer installed and tested"), "PDF includes full logs when asked");
    check(pdfTextOut.includes("Clips & brackets <ordered>"), "PDF keeps special characters");
    check(/Page 1 of \d/.test(pdfTextOut), "PDF pages are numbered");
  }

  // 7. Search matches word starts only.
  await page.click('#statusChips button:has-text("All")');
  await page.fill("#q", "IT");
  await page.waitForTimeout(250);
  check((await page.textContent("#count")).includes("1 of 3"), "search 'IT' finds one project, not every 'it' inside words");

  // 8. Exported Word file includes the app update.
  const again = await page.evaluate(async () => { const blob = await buildDocx(S.projects); return (await parseDocx(await blob.arrayBuffer())).find((p) => p.title === "Office printer").entries.map((e) => e.t); });
  check(again.some((t) => t === "Printer installed and tested 11/20/26"), "export includes app updates with their date");

  // 9. Phone width has no sideways scroll.
  await page.setViewportSize({ width: 390, height: 844 });
  check(await page.evaluate(() => document.documentElement.scrollWidth) <= 390, "no horizontal scroll at phone width");
  await page.screenshot({ path: path.join(tmp, "phone.png") });

  // 10. Everything is kept in this browser: reload and check.
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.reload();
  await page.waitForSelector("#list .item");
  check((await page.textContent("#count")).includes("3 projects"), "projects are still there after reloading the page");
  check((await page.textContent("#statusChips")).replace(/\s/g, "").includes("Completed1Cancelled1"), "statuses are still there after reloading");

  // 11. Backup file: save, clear the browser's data, restore.
  await page.click("#btnBackup");
  const [bk] = await Promise.all([page.waitForEvent("download"), page.click("#btnSaveBackup")]);
  const bkPath = path.join(tmp, "backup.json");
  await bk.saveAs(bkPath);
  const bkData = JSON.parse(fs.readFileSync(bkPath, "utf8"));
  check(bkData.library.projects.length === 3 && Object.keys(bkData.statuses).length === 3 && bkData.updates.length === 8, "backup file has the projects, 3 statuses and 8 updates");
  await page.evaluate(() => store.clear());
  await page.reload();
  await page.waitForSelector("text=Start with your project file");
  await page.click("text=Restore from a backup file");
  await page.setInputFiles("#restoreInput", bkPath);
  await page.click("#btnRestore");
  await page.waitForSelector("#list .item");
  check((await page.textContent("#count")).includes("3 projects") && (await page.textContent("#detail")).includes("Not enough people signed up."), "restoring the backup brings everything back");
  await page.reload();
  await page.waitForSelector("#list .item");
  check((await page.textContent("#count")).includes("3 projects"), "restored data is kept after reloading");

  // 12. Status lines in an uploaded Word file set the status (export, clear statuses, upload the export).
  const exported = await page.evaluate(async () => {
    const blob = await buildDocx(S.projects); const bytes = new Uint8Array(await blob.arrayBuffer());
    let s = ""; for (const b of bytes) s += String.fromCharCode(b); return btoa(s);
  });
  const expPath = path.join(tmp, "Exported.docx");
  fs.writeFileSync(expPath, Buffer.from(exported, "base64"));
  await page.evaluate(async () => { S.statuses = {}; await persist("statuses"); renderAll(); });
  await page.setInputFiles("#fileInput", expPath);
  await page.waitForSelector("#btnPublish");
  check((await page.textContent("#drawerBody")).includes("Statuses set from the file (3)"), "upload preview lists the statuses found in the file");
  await page.click("#btnPublish");
  await page.waitForTimeout(150);
  const groups2 = await page.$$eval(".group h3", (hs) => hs.map((h) => h.textContent));
  check(groups2.join("|") === "In progress1|Completed1|Cancelled1", "statuses from the file: " + groups2.join(", "));
  const ov = await page.textContent("#detail");
  check(ov.includes("Completed 11/22/26") && ov.includes("Due 3/1/99") && ov.includes("Not enough people signed up."), "dates and reasons from the file are applied");

  if (realDocx) {
    const buf = fs.readFileSync(realDocx).toString("base64");
    const res = await page.evaluate(async (b) => { const ps = await parseDocx(Uint8Array.from(atob(b), (c) => c.charCodeAt(0)).buffer); return { n: ps.length, e: ps.reduce((a, p) => a + p.entries.length, 0) }; }, buf);
    console.log(`INFO  ${path.basename(realDocx)}: ${res.n} projects, ${res.e} entries`);
  }

  check(errors.length === 0, "no page errors" + (errors.length ? ": " + errors.join("; ") : ""));
  console.log(`\nScreenshots in ${tmp}`);
  await browser.close();
  process.exit(failures ? 1 : 0);
})();
