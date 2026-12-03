// Builds the Excel execution report from a data file written by
// reporters/excel-reporter.mjs. Runs in a plain Node process (not inside
// Playwright), so exceljs and its dependencies load normally.
//
// Usage:
//   node tools/results-workbook.mjs <execution-data.json> [output.xlsx]
//   npm run report:excel            (rebuilds from the newest data file)

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { addTableSheet, colorStatusColumn, newWorkbook } from "./workbook.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_DIR = path.resolve(here, "..", "reports", "excel");

function newestDataFile(dir) {
  if (!fs.existsSync(dir)) return null;
  const files = fs
    .readdirSync(dir)
    .filter((name) => /^execution-data-.*\.json$/.test(name))
    .sort();
  return files.length ? path.join(dir, files.at(-1)) : null;
}

export async function writeResultsWorkbook({ summary, resultRows, executions }, outFile) {
  const workbook = newWorkbook();

  addTableSheet(
    workbook,
    "Summary",
    [
      { header: "Metric", key: "metric", width: 34 },
      { header: "Value", key: "value", width: 48 },
    ],
    summary,
  );

  const results = addTableSheet(
    workbook,
    "Results",
    [
      { header: "Test Case ID", key: "id", width: 14 },
      { header: "Module", key: "module", width: 16 },
      { header: "Requirement", key: "requirement", width: 16 },
      { header: "Requirement Source", key: "requirementSource", width: 22 },
      { header: "Title", key: "title", width: 44 },
      { header: "Expected Result", key: "expectedResult", width: 40 },
      { header: "Priority", key: "priority", width: 10 },
      { header: "Automation", key: "automation", width: 12 },
      { header: "Status", key: "status", width: 11 },
      { header: "Per Project", key: "projects", width: 28 },
      { header: "Actual Result / Error", key: "actualResult", width: 60 },
    ],
    resultRows,
  );
  colorStatusColumn(results, "status");

  const runs = addTableSheet(
    workbook,
    "Executions",
    [
      { header: "Test Case ID", key: "id", width: 14 },
      { header: "Test Title", key: "title", width: 56 },
      { header: "Project", key: "project", width: 18 },
      { header: "Spec File", key: "file", width: 34 },
      { header: "Status", key: "status", width: 11 },
      { header: "Retry", key: "retries", width: 7 },
      { header: "Duration (s)", key: "durationSec", width: 12 },
      { header: "Error", key: "error", width: 60 },
    ],
    executions,
  );
  colorStatusColumn(runs, "status");

  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  await workbook.xlsx.writeFile(outFile);
  return outFile;
}

const isCli = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isCli) {
  const dataFile = process.argv[2] ? path.resolve(process.argv[2]) : newestDataFile(DEFAULT_DIR);
  if (!dataFile || !fs.existsSync(dataFile)) {
    console.error("No execution data found. Run the system tests first (npm test).");
    process.exit(1);
  }
  const outFile = process.argv[3]
    ? path.resolve(process.argv[3])
    : dataFile.replace(/execution-data-(.*)\.json$/, "CRP_System_Test_Results_$1.xlsx");
  const data = JSON.parse(fs.readFileSync(dataFile, "utf8"));
  await writeResultsWorkbook(data, outFile);
  console.log(`Wrote ${path.relative(process.cwd(), outFile)}`);
}
