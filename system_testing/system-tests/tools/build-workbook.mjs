// Builds the system test-case workbook from test-cases/test-cases.json.
// Usage: npm run cases:build

import path from "node:path";
import { fileURLToPath } from "node:url";
import { addTableSheet, caseColumns, loadCatalog, newWorkbook } from "./workbook.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const output = path.resolve(here, "..", "test-cases", "CRP_System_Test_Cases.xlsx");

const catalog = loadCatalog();
const workbook = newWorkbook();

addTableSheet(workbook, "Test Cases", caseColumns, catalog.testCases);

const modules = [...new Set(catalog.testCases.map((tc) => tc.module))];
addTableSheet(
  workbook,
  "Coverage",
  [
    { header: "Module", key: "module", width: 20 },
    { header: "Total", key: "total", width: 10 },
    { header: "Automated", key: "automated", width: 12 },
    { header: "Planned", key: "planned", width: 10 },
  ],
  modules.map((module) => {
    const cases = catalog.testCases.filter((tc) => tc.module === module);
    return {
      module,
      total: cases.length,
      automated: cases.filter((tc) => tc.automation === "Automated").length,
      planned: cases.filter((tc) => tc.automation !== "Automated").length,
    };
  }),
);

addTableSheet(
  workbook,
  "About",
  [
    { header: "Field", key: "field", width: 22 },
    { header: "Value", key: "value", width: 70 },
  ],
  [
    { field: "Project", value: catalog.project },
    { field: "Test level", value: catalog.level },
    { field: "Catalog version", value: catalog.version },
    { field: "Generated", value: new Date().toISOString() },
    { field: "Source", value: "system-tests/test-cases/test-cases.json" },
  ],
);

await workbook.xlsx.writeFile(output);
console.log(`Wrote ${catalog.testCases.length} test cases to ${path.relative(process.cwd(), output)}`);
