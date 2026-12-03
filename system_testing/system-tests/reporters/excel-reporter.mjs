// Playwright reporter that produces the Excel execution report.
//
// Each test title must start with its catalog ID (e.g. "SYS-AUTH-003 ...").
// Workbook sheets:
//   Summary     – totals and run metadata
//   Results     – one row per catalog test case (worst status across projects)
//   Executions  – one row per test x project, with duration and error
//
// Catalog cases with no matching executed test are reported as "Not run".
//
// Why this reporter does NOT import exceljs:
//   exceljs → unzipper → … → is-generator-function → generator-function@2.x.
//   generator-function exposes a "module-sync" export (require.mjs, an ES
//   module that imports './index.js'). Inside Playwright's module loader that
//   require-of-ESM fails with ERR_VM_MODULE_LINK_FAILURE
//   ("request for './index.js' is not in cache") and the reporter cannot load.
//   So this reporter only collects results (plain JS + JSON), writes them to
//   reports/excel/execution-data-<timestamp>.json, and builds the .xlsx in a
//   separate, clean Node process (tools/results-workbook.mjs), where exceljs
//   loads normally. The same data file can rebuild the workbook later with
//   `npm run report:excel`.

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const CATALOG_FILE = path.resolve(here, "..", "test-cases", "test-cases.json");
const WORKBOOK_TOOL = path.resolve(here, "..", "tools", "results-workbook.mjs");

const ID_PATTERN = /^(SYS-[A-Z]+-\d{3})\b/;
const STATUS_LABEL = {
  passed: "Passed",
  failed: "Failed",
  timedOut: "Timed out",
  skipped: "Skipped",
  interrupted: "Not run", // run was stopped before this test finished
};
const SEVERITY = ["Passed", "Flaky", "Skipped", "Not run", "Timed out", "Failed"];

const stripAnsi = (text = "") => text.replace(/\u001b\[[0-9;]*m/g, "");

export default class ExcelReporter {
  constructor(options = {}) {
    // Relative paths resolve from system-tests/, whatever the current directory.
    this.outputDir = path.resolve(here, "..", options.outputDir || "./reports/excel");
    this.executions = [];
  }

  onBegin(config) {
    this.rootDir = config.rootDir;
    this.startedAt = new Date();
  }

  onTestEnd(test, result) {
    const title = test.title;
    const match = title.match(ID_PATTERN);
    // Skipped and interrupted results are never retried, so record them as final.
    const isFinalAttempt =
      ["passed", "skipped", "interrupted"].includes(result.status) ||
      result.retry >= test.retries;
    if (!isFinalAttempt) return;

    const status =
      result.status === "passed" && result.retry > 0
        ? "Flaky"
        : STATUS_LABEL[result.status] || result.status;

    this.executions.push({
      id: match ? match[1] : "(unmapped)",
      title,
      project: test.parent.project()?.name || "",
      file: path.relative(this.rootDir || process.cwd(), test.location.file).replaceAll("\\", "/"),
      status,
      retries: result.retry,
      durationSec: Number((result.duration / 1000).toFixed(2)),
      error: stripAnsi(result.error?.message || "").slice(0, 1000),
    });
  }

  async onEnd(result) {
    const catalog = JSON.parse(fs.readFileSync(CATALOG_FILE, "utf8"));
    const finishedAt = new Date();

    const resultRows = catalog.testCases.map((tc) => {
      const runs = this.executions.filter((e) => e.id === tc.id);
      const status = runs.length
        ? runs.map((r) => r.status).sort((a, b) => SEVERITY.indexOf(b) - SEVERITY.indexOf(a))[0]
        : "Not run";
      return {
        id: tc.id,
        module: tc.module,
        requirement: tc.requirement,
        requirementSource: tc.requirementSource,
        title: tc.title,
        expectedResult: tc.expectedResult,
        priority: tc.priority,
        automation: tc.automation,
        status,
        projects: runs.map((r) => `${r.project}: ${r.status}`).join("\n"),
        actualResult: runs.find((r) => r.error)?.error || (status === "Passed" ? "As expected" : ""),
      };
    });

    const count = (status) => resultRows.filter((r) => r.status === status).length;
    const executed = resultRows.filter((r) => r.status !== "Not run").length;

    const summary = [
      { metric: "Project", value: catalog.project },
      { metric: "Test level", value: catalog.level },
      { metric: "Catalog version", value: catalog.version },
      { metric: "Overall run status", value: result.status },
      { metric: "Started", value: this.startedAt?.toISOString() },
      { metric: "Finished", value: finishedAt.toISOString() },
      { metric: "Duration (s)", value: Number((result.duration / 1000).toFixed(1)) },
      { metric: "Environment", value: `${os.platform()} ${os.release()}, Node ${process.version}` },
      { metric: "Test executions (test × project)", value: this.executions.length },
      { metric: "Catalog test cases", value: resultRows.length },
      { metric: "Executed", value: executed },
      { metric: "Passed", value: count("Passed") },
      { metric: "Failed", value: count("Failed") + count("Timed out") },
      { metric: "Flaky", value: count("Flaky") },
      { metric: "Skipped", value: count("Skipped") },
      { metric: "Not run (planned, manual or interrupted)", value: count("Not run") },
      {
        metric: "Pass rate (of executed)",
        value: executed ? `${((count("Passed") / executed) * 100).toFixed(1)}%` : "n/a",
      },
    ];

    fs.mkdirSync(this.outputDir, { recursive: true });
    const stamp = finishedAt.toISOString().replace(/[:.]/g, "-").slice(0, 19);
    const dataFile = path.join(this.outputDir, `execution-data-${stamp}.json`);
    const xlsxFile = path.join(this.outputDir, `CRP_System_Test_Results_${stamp}.xlsx`);
    fs.writeFileSync(
      dataFile,
      JSON.stringify({ summary, resultRows, executions: this.executions }, null, 2),
    );

    // Build the workbook outside Playwright's loader. NODE_OPTIONS is cleared
    // so no loader hooks are inherited by the child process.
    const env = { ...process.env };
    delete env.NODE_OPTIONS;
    const child = spawnSync(process.execPath, [WORKBOOK_TOOL, dataFile, xlsxFile], {
      env,
      encoding: "utf8",
    });
    if (child.status === 0) {
      console.log(`[system-tests] Excel report: ${xlsxFile}`);
    } else {
      console.error(
        `[system-tests] Excel report could not be built (results kept in ${dataFile}).\n` +
          `${(child.stderr || child.error?.message || "").trim()}\n` +
          "Rebuild later with: npm run report:excel",
      );
    }
  }

  printsToStdio() {
    return false;
  }
}
