import assert from "node:assert/strict";
import test from "node:test";
import {
  classifyModule,
  collapseBlankLines,
  extractSpreadsheetId,
  extractTicketHeadline,
  formatForWhatsApp,
  formatLocalDateIso,
  isEditableBugStatus,
  isOpenStatus,
  isTicketNewToday,
  normalizeMarket,
  normalizeRequestType,
  normalizeStatus,
  parseSheetDate,
  parseSheetValues,
  statusMatches,
  statusToSheetCellValue,
  tokenizeRichText,
} from "./bug-sheets";

const FAKE_SHEET_ID = "FAKE_SHEET_ID_1234567890_TEST";

test("extractSpreadsheetId handles full Google Sheets URL and raw ID", () => {
  assert.equal(
    extractSpreadsheetId(
      `https://docs.google.com/spreadsheets/d/${FAKE_SHEET_ID}/edit?gid=0#gid=0`
    ),
    FAKE_SHEET_ID
  );
  assert.equal(
    extractSpreadsheetId(`  ${FAKE_SHEET_ID}  `),
    FAKE_SHEET_ID
  );
});

test("parseSheetDate parses DD/MM/YYYY, MM/DD/YYYY fallback, and rejects invalid calendar dates", () => {
  const parsed = parseSheetDate("21/12/2026 08:56:00");
  assert.equal(parsed.dateIso, "2026-12-21");
  assert.equal(parsed.monthKey, "2026-12");
  assert.ok(parsed.dateMs > 0);

  const octFirst = parseSheetDate("01/10/2026 10:19:24");
  assert.equal(octFirst.dateIso, "2026-10-01");
  assert.equal(octFirst.monthKey, "2026-10");

  const mdyFallback = parseSheetDate("12/25/2026 09:00:00");
  assert.equal(mdyFallback.dateIso, "2026-12-25");
  assert.equal(mdyFallback.monthKey, "2026-12");

  const invalidFeb = parseSheetDate("31/02/2026 09:00:00");
  assert.deepEqual(invalidFeb, { dateIso: "", monthKey: "", dateMs: 0 });
});

test("normalizeMarket fixes Phillipines typo and maps codes", () => {
  assert.deepEqual(normalizeMarket("Phillipines"), { name: "Philippines", code: "PH" });
  assert.deepEqual(normalizeMarket("Indonesia"), { name: "Indonesia", code: "ID" });
  assert.deepEqual(normalizeMarket("Vietnam"), { name: "Vietnam", code: "VN" });
});

test("normalizeStatus, isOpenStatus, and statusMatches share consistent open rules", () => {
  assert.equal(normalizeStatus(""), "Empty");
  assert.equal(normalizeStatus("To-Do"), "To-Do");
  assert.equal(normalizeStatus("In - Progress"), "In - Progress");
  assert.equal(normalizeStatus("Need Clarity"), "Need Clarity");
  assert.equal(normalizeStatus("Not A Bug"), "Not A Bug");
  assert.equal(normalizeStatus("Done"), "Done");

  assert.equal(isOpenStatus("Empty"), true);
  assert.equal(isOpenStatus("To-Do"), true);
  assert.equal(isOpenStatus("Not A Bug"), false);
  assert.equal(isOpenStatus("Done"), false);

  assert.equal(statusMatches("Empty", "open"), true);
  assert.equal(statusMatches("Not A Bug", "open"), false);
  assert.equal(statusMatches("Not A Bug", "not_done"), true);
  assert.equal(statusMatches("Done", "not_done"), false);
  assert.equal(statusMatches("Done", "all"), true);
});

test("normalizeRequestType maps casing and variants to Bug or Feature", () => {
  assert.equal(normalizeRequestType(""), "Bug");
  assert.equal(normalizeRequestType("bug"), "Bug");
  assert.equal(normalizeRequestType("Feature Request"), "Feature");
  assert.equal(normalizeRequestType(" feature "), "Feature");
});

test("parseSheetValues locks GSheet row numbers and handles swapped descriptions", () => {
  const rows = [
    [
      "Time Stamp",
      "Email address",
      "Type Of Request",
      "Critical Level",
      "Category",
      "Description",
      "Supporting Image/Video",
      "CC Email",
      "Location",
      "Task Progress",
      "Assigned Date",
      "Assigned To",
      "Deadline",
      "Resolved Date",
      "Remarks",
    ],
    [
      "18/12/2026 11:16:22",
      "reporter1@example.com",
      "Feature Request",
      "Moderate",
      "kol from B.AI not reflect",
      "Campaign Demo_Brand not reflected from B.AI",
      "https://example.com/file?id=abc123, https://example.com/file?id=def456",
      "",
      "Indonesia",
      "",
      "",
      "",
      "",
      "",
      "",
    ],
    [
      "09/11/2026 11:43:55",
      "reporter2@example.com",
      "bug",
      "High",
      "Names already inputted in BAI not reflected in IAI, only 4 KOLs shown",
      "reporter2@example.com",
      "https://example.com/file?id=xyz789",
      "",
      "Indonesia",
      "To-Do",
      "",
      "",
      "",
      "",
      "Will check",
    ],
  ];

  const tickets = parseSheetValues(rows);
  assert.equal(tickets.length, 2);
  assert.equal(tickets[0].rowNumber, 2);
  assert.equal(tickets[0].requestType, "Feature");
  assert.equal(tickets[0].status, "Empty");
  assert.equal(tickets[0].module, "BAI to IAI Sync");
  assert.equal(tickets[0].headline, "Campaign Demo_Brand not reflected from B.AI");
  assert.equal(tickets[0].mediaLinks.length, 2);

  assert.equal(tickets[1].rowNumber, 3);
  assert.equal(tickets[1].requestType, "Bug");
  assert.equal(tickets[1].status, "To-Do");
  assert.equal(tickets[1].descriptionSwapped, true);
  assert.ok(tickets[1].displayText.includes("Names already inputted in BAI"));
  assert.ok(tickets[1].headline.includes("Names already inputted in BAI"));

  const waStatus = formatForWhatsApp(tickets, "Indonesia Open", "status");
  assert.ok(waStatus.includes("- #2 [ID] [Feature]"));
  assert.ok(waStatus.includes("Vendor: Will check"));
  assert.ok(!waStatus.includes("`"), "WhatsApp export should not contain raw backticks");

  const waModule = formatForWhatsApp(tickets, "By Category", "module");
  assert.ok(waModule.includes("*BAI to IAI Sync (2)*"));
  assert.ok(!waModule.includes("(Empty)"), "Empty status should be omitted on WA lines");
  assert.ok(waModule.includes("(To-Do)"));

  const waFlat = formatForWhatsApp(tickets, "Flat List", "flat");
  assert.ok(waFlat.includes("- #2 [ID] [Feature] | "));
  assert.ok(!waFlat.includes("(Empty)"));
  assert.ok(waFlat.includes("- #3 [ID] (To-Do)"));

  const waSingle = formatForWhatsApp([tickets[0]], "", "flat");
  assert.ok(waSingle.startsWith("- #2 [ID] [Feature] | "));
  assert.ok(!waSingle.includes("(Empty)"));
  assert.ok(!waSingle.includes("ticket)"), "Single ticket WA copy should omit header count");
  assert.ok(!waSingle.includes("tickets)"), "Single ticket WA copy should omit header count");
});

test("extractTicketHeadline strips greetings and falls back to rawCategory", () => {
  const multiline = extractTicketHeadline(
    "Hi Team,\n\nCampaign Demo_Autumn_2026 missed autobatch for 3 weeks.\n\nThank you!",
    "Payment Panel"
  );
  assert.equal(
    multiline,
    "Campaign Demo_Autumn_2026 missed autobatch for 3 weeks."
  );

  const inline = extractTicketHeadline(
    "Dear IAI Team, we found a bug where KOL data disappears from KOL Pool.",
    "KOL Pool"
  );
  assert.equal(
    inline,
    "we found a bug where KOL data disappears from KOL Pool."
  );

  const fallback = extractTicketHeadline("Hi Team,\n\nThank you", "Content Validation");
  assert.equal(fallback, "Content Validation");
});

test("classifyModule routes core bug patterns accurately", () => {
  assert.equal(
    classifyModule("Live Link", "Cannot upload YouTube Shorts live link"),
    "Content & Live Link Upload"
  );
  assert.equal(
    classifyModule("Auto batch process", "15 campaigns with blank PO entered auto batch"),
    "Payment, Batch Billing & Finance"
  );
  assert.equal(
    classifyModule("Contract Upload", "Failed to create directories when uploading MOU"),
    "Contract Upload & eContract"
  );
});

test("collapseBlankLines normalizes CRLF and collapses excessive blank lines", () => {
  assert.equal(
    collapseBlankLines("  Line 1\r\n\r\n\r\n\r\nLine 2\r\n  "),
    "Line 1\n\nLine 2"
  );
});

test("tokenizeRichText extracts emails, URLs, ticket refs, and handles safely", () => {
  const tokens = tokenizeRichText(
    "Email contact@example.com. Check (https://example.com/a_(b)). Follow up #1413 with @samplecreator. Ignore foo#123, foo@bar, and javascript:alert(1)."
  );

  const emails = tokens.filter((t) => t.type === "email").map((t) => t.value);
  assert.deepEqual(emails, ["contact@example.com"]);

  const urls = tokens.filter((t) => t.type === "url").map((t) => t.value);
  assert.deepEqual(urls, ["https://example.com/a_(b)"]);

  const tickets = tokens
    .filter((t) => t.type === "ticket")
    .map((t) => t.rowNumber);
  assert.deepEqual(tickets, [1413]);

  const handles = tokens.filter((t) => t.type === "handle").map((t) => t.value);
  assert.deepEqual(handles, ["@samplecreator"]);

  assert.ok(!tokens.some((t) => t.type === "url" && t.href.startsWith("javascript:")));
});

test("formatLocalDateIso and isTicketNewToday match only today's local date", () => {
  assert.equal(formatLocalDateIso(new Date(2026, 11, 23, 23, 59, 59)), "2026-12-23");
  assert.equal(formatLocalDateIso(new Date(2026, 0, 5, 0, 1, 0)), "2026-01-05");
  assert.equal(isTicketNewToday("2026-12-23", "2026-12-23"), true);
  assert.equal(isTicketNewToday("2026-12-22", "2026-12-23"), false);
  assert.equal(isTicketNewToday("2026-12-24", "2026-12-23"), false);
  assert.equal(isTicketNewToday("", "2026-12-23"), false);
});

test("isEditableBugStatus and statusToSheetCellValue validate allowlisted statuses and map Empty to blank cell", () => {
  assert.equal(isEditableBugStatus("Done"), true);
  assert.equal(isEditableBugStatus("Empty"), true);
  assert.equal(isEditableBugStatus("In - Progress"), true);
  assert.equal(isEditableBugStatus("Other"), false);
  assert.equal(isEditableBugStatus("=SUM(A1)"), false);

  assert.equal(statusToSheetCellValue("Empty"), "");
  assert.equal(statusToSheetCellValue("To-Do"), "To-Do");
  assert.equal(statusToSheetCellValue("Done"), "Done");
});
