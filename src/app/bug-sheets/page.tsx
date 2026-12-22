import type { Metadata } from "next";
import { BugSheetsDashboard } from "@/components/bug-sheets-dashboard";

export const metadata: Metadata = {
  title: "Bug Sheets Viewer",
  description: "Private read-only Google Sheets viewer for bug triage.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function BugSheetsPage() {
  return <BugSheetsDashboard />;
}
