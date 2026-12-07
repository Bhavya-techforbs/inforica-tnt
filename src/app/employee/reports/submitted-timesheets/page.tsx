"use client";

import React from "react";
import SubmittedTimesheetsReportView from "@/components/reports/SubmittedTimesheetsReportView";
import { useUser } from "@/components/UserProvider";

export default function EmployeeSubmittedTimesheetsReportPage() {
  const { user } = useUser();

  return (
    <SubmittedTimesheetsReportView
      role="employee"
      initialEmployeeId={user?.id}
    />
  );
}
