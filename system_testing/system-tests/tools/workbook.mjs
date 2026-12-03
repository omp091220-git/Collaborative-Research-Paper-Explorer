// Shared helpers for the system-test Excel workbooks (exceljs).

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ExcelJS from "exceljs";

const here = path.dirname(fileURLToPath(import.meta.url));
export const CATALOG_FILE = path.resolve(here, "..", "test-cases", "test-cases.json");

export const loadCatalog = () => JSON.parse(fs.readFileSync(CATALOG_FILE, "utf8"));

const HEADER_FILL = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1F3A5F" } };
const STATUS_FILLS = {
  Passed: "FFC6EFCE",
  Failed: "FFFFC7CE",
  "Timed out": "FFFFC7CE",
  Skipped: "FFFFEB9C",
  "Not run": "FFEDEDED",
  Flaky: "FFFFEB9C",
};

export function newWorkbook() {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "CRP system-tests";
  workbook.created = new Date();
  return workbook;
}

/** Adds a sheet with a styled, frozen, filterable header row. */
export function addTableSheet(workbook, name, columns, rows) {
  const sheet = workbook.addWorksheet(name, {
    views: [{ state: "frozen", ySplit: 1 }],
  });
  sheet.columns = columns;
  sheet.addRows(rows);

  const header = sheet.getRow(1);
  header.font = { bold: true, color: { argb: "FFFFFFFF" } };
  header.fill = HEADER_FILL;
  header.alignment = { vertical: "middle", wrapText: true };
  header.height = 22;

  sheet.eachRow((row, index) => {
    if (index === 1) return;
    row.alignment = { vertical: "top", wrapText: true };
  });
  sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: columns.length } };
  return sheet;
}

export function colorStatusColumn(sheet, columnKey) {
  const column = sheet.getColumn(columnKey);
  column.eachCell((cell, rowNumber) => {
    if (rowNumber === 1) return;
    const argb = STATUS_FILLS[cell.value];
    if (argb) cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb } };
  });
}

export const caseColumns = [
  { header: "Test Case ID", key: "id", width: 14 },
  { header: "Module", key: "module", width: 16 },
  { header: "Requirement", key: "requirement", width: 16 },
  { header: "Requirement Source", key: "requirementSource", width: 22 },
  { header: "Title", key: "title", width: 44 },
  { header: "Preconditions", key: "preconditions", width: 28 },
  { header: "Test Steps", key: "steps", width: 46 },
  { header: "Test Data", key: "testData", width: 24 },
  { header: "Expected Result", key: "expectedResult", width: 44 },
  { header: "Priority", key: "priority", width: 10 },
  { header: "Automation", key: "automation", width: 12 },
  { header: "Spec File", key: "spec", width: 32 },
];
