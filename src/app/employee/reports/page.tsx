"use client";

import React from "react";
import Link from "next/link";
import { FileBarChart2, ArrowRight, FolderKanban, Users, ClipboardList, FileCheck2 } from "lucide-react";

export default function EmployeeReportsPage() {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-500">
          <FileBarChart2 className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Reports</h1>
          <p className="text-sm text-muted">
            Overview and detailed reports of your activities, task allocations, and project metrics.
          </p>
        </div>
      </div>

      {/* Reports Directory */}
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {/* Card for Employee x Project Report */}
        <Link
          href="/employee/reports/employee-project"
          className="group rounded-2xl border border-border bg-card p-5 flex flex-col justify-between hover:border-emerald-500/50 hover:bg-card/90 transition-all shadow-sm"
        >
          <div className="space-y-3">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/10 text-sky-500 group-hover:scale-105 transition-transform">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-foreground group-hover:text-emerald-400 transition-colors">
                Employee x Project Report
              </h2>
              <p className="text-xs text-muted mt-1 leading-relaxed">
                View your project allocations, role assignments, and project details.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 text-xs text-emerald-500 font-medium mt-6">
            <span>View report</span>
            <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-1 transition-transform" />
          </div>
        </Link>

        {/* Card for Employee x Tasks Report */}
        <Link
          href="/employee/reports/employee-tasks"
          className="group rounded-2xl border border-border bg-card p-5 flex flex-col justify-between hover:border-emerald-500/50 hover:bg-card/90 transition-all shadow-sm"
        >
          <div className="space-y-3">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/10 text-amber-500 group-hover:scale-105 transition-transform">
              <ClipboardList className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-foreground group-hover:text-emerald-400 transition-colors">
                Employee x Tasks Report
              </h2>
              <p className="text-xs text-muted mt-1 leading-relaxed">
                View your task status distribution and details of all tasks assigned to you.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 text-xs text-emerald-500 font-medium mt-6">
            <span>View report</span>
            <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-1 transition-transform" />
          </div>
        </Link>

        {/* Card for Project x Tasks Report */}
        <Link
          href="/employee/reports/project-tasks"
          className="group rounded-2xl border border-border bg-card p-5 flex flex-col justify-between hover:border-emerald-500/50 hover:bg-card/90 transition-all shadow-sm"
        >
          <div className="space-y-3">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-500 group-hover:scale-105 transition-transform">
              <ClipboardList className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-foreground group-hover:text-emerald-400 transition-colors">
                Project x Tasks Report
              </h2>
              <p className="text-xs text-muted mt-1 leading-relaxed">
                View your task list and logging metrics grouped by project.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 text-xs text-emerald-500 font-medium mt-6">
            <span>View report</span>
            <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-1 transition-transform" />
          </div>
        </Link>

        {/* Card for Submitted & Unsubmitted Timesheets Report */}
        <Link
          href="/employee/reports/submitted-timesheets"
          className="group rounded-2xl border border-border bg-card p-5 flex flex-col justify-between hover:border-emerald-500/50 hover:bg-card/90 transition-all shadow-sm"
        >
          <div className="space-y-3">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-teal-500/10 text-teal-500 group-hover:scale-105 transition-transform">
              <FileCheck2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-foreground group-hover:text-emerald-400 transition-colors">
                Timesheet Submissions Report
              </h2>
              <p className="text-xs text-muted mt-1 leading-relaxed">
                Log record and report of your weekly timesheets for weeks with added tasks, submission timestamps, and approval statuses.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 text-xs text-emerald-500 font-medium mt-6">
            <span>View report</span>
            <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-1 transition-transform" />
          </div>
        </Link>
      </div>
    </div>
  );
}
