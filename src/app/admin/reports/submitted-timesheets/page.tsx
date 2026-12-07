import React from "react";
import SubmittedTimesheetsReportView from "@/components/reports/SubmittedTimesheetsReportView";

export const metadata = {
  title: "Timesheet Submissions Report | Admin",
  description: "Weekly audit log and reports of employee timesheets with added tasks, tracking both submitted and unsubmitted weeks.",
};

export default function AdminSubmittedTimesheetsReportPage() {
  return <SubmittedTimesheetsReportView role="admin" />;
}
