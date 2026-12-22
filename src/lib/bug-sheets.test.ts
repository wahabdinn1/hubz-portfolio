import assert from "node:assert/strict";
import test from "node:test";
import {
  classifyModule,
  extractSpreadsheetId,
  extractTicketHeadline,
  formatForWhatsApp,
  normalizeMarket,
  normalizeStatus,
  parseSheetDate,
  parseSheetValues,
} from "./bug-sheets";

test("extractSpreadsheetId handles full Google Sheets URL and raw ID", () => {
  assert.equal(
    extractSpreadsheetId(
      "https://docs.google.com/spreadsheets/d/1_Cx0SeeVp6uUp3xLpC8loLFRqG2t_4THtZ3C3rOMcqs/edit?gid=0#gid=0"
    ),
    "1_Cx0SeeVp6uUp3xLpC8loLFRqG2t_4THtZ3C3rOMcqs"
  );
  assert.equal(
    extractSpreadsheetId("  1_Cx0SeeVp6uUp3xLpC8loLFRqG2t_4THtZ3C3rOMcqs  "),
    "1_Cx0SeeVp6uUp3xLpC8loLFRqG2t_4THtZ3C3rOMcqs"
  );
});

test("parseSheetDate parses DD/MM/YYYY HH:MM:SS timestamps accurately", () => {
  const parsed = parseSheetDate("21/12/2026 08:56:00");
  assert.equal(parsed.dateIso, "2026-12-21");
  assert.equal(parsed.monthKey, "2026-12");
  assert.ok(parsed.dateMs > 0);

  const octFirst = parseSheetDate("01/10/2026 10:19:24");
  assert.equal(octFirst.dateIso, "2026-10-01");
  assert.equal(octFirst.monthKey, "2026-10");
});

test("normalizeMarket fixes Phillipines typo and maps codes", () => {
  assert.deepEqual(normalizeMarket("Phillipines"), { name: "Philippines", code: "PH" });
  assert.deepEqual(normalizeMarket("Indonesia"), { name: "Indonesia", code: "ID" });
  assert.deepEqual(normalizeMarket("Vietnam"), { name: "Vietnam", code: "VN" });
});

test("normalizeStatus maps empty and known Task Progress values", () => {
  assert.equal(normalizeStatus(""), "Empty");
  assert.equal(normalizeStatus("To-Do"), "To-Do");
  assert.equal(normalizeStatus("In - Progress"), "In - Progress");
  assert.equal(normalizeStatus("Need Clarity"), "Need Clarity");
  assert.equal(normalizeStatus("Not A Bug"), "Not A Bug");
  assert.equal(normalizeStatus("Done"), "Done");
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
      "dilla@wppmedia.com",
      "Bug",
      "Moderate",
      "kol from B.AI not reflect",
      "Campaign LLD_YSL not reflected from B.AI",
      "https://drive.google.com/open?id=abc123, https://drive.google.com/open?id=def456",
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
      "fadel@gmail.com",
      "Bug",
      "High",
      "Names already inputted in BAI not reflected in IAI, only 4 KOLs shown",
      "fadel@gmail.com",
      "https://drive.google.com/open?id=xyz789",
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
  assert.equal(tickets[0].status, "Empty");
  assert.equal(tickets[0].module, "BAI to IAI Sync");
  assert.equal(tickets[0].headline, "Campaign LLD_YSL not reflected from B.AI");
  assert.equal(tickets[0].mediaLinks.length, 2);

  assert.equal(tickets[1].rowNumber, 3);
  assert.equal(tickets[1].status, "To-Do");
  assert.equal(tickets[1].descriptionSwapped, true);
  assert.ok(tickets[1].displayText.includes("Names already inputted in BAI"));
  assert.ok(tickets[1].headline.includes("Names already inputted in BAI"));

  const wa = formatForWhatsApp(tickets, "Indonesia Open", "status");
  assert.ok(wa.includes("- #2 [ID]"));
  assert.ok(wa.includes("Vendor: Will check"));
  assert.ok(!wa.includes("`"), "WhatsApp export should not contain raw backticks");
});

test("extractTicketHeadline strips greetings and falls back to rawCategory", () => {
  const multiline = extractTicketHeadline(
    "Hi Team,\n\nCampaign LLD_YSL_MUP_11-12_26_YSL Holiday Podium missed autobatch for 3 weeks.\n\nThank you!",
    "Payment Panel"
  );
  assert.equal(
    multiline,
    "Campaign LLD_YSL_MUP_11-12_26_YSL Holiday Podium missed autobatch for 3 weeks."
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
