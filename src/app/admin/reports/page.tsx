"use client";

import React from "react";
import Link from "next/link";
import { FileBarChart2, ArrowRight, FolderKanban, Users, ClipboardList, Inbox, FileCheck2, Building2 } from "lucide-react";
import { useUser } from "@/components/UserProvider";

export default function AdminReportsPage() {
  const { user } = useUser();
  const roles = (user?.role || "").toLowerCase().split(",").map((r) => r.trim());
  const isSuperAdmin = roles.includes("super_admin") || roles.includes("superadmin");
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
            Overview and detailed reports of workspace activities, allocations, and metrics.
          </p>
        </div>
      </div>

      {/* Reports Directory */}
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">

        {/* Featured Card for All Details Report */}
        <Link
          href="/admin/reports/all-details"
          className="group rounded-2xl border-2 border-emerald-500/40 bg-card p-5 flex flex-col justify-between hover:border-emerald-500 hover:bg-card/90 transition-all shadow-md relative overflow-hidden"
        >
          <div className="absolute top-0 right-0">
            <span className="inline-block bg-emerald-500 text-white text-[10px] font-bold uppercase tracking-wider px-3 py-1 rounded-bl-xl shadow-sm">
              Comprehensive
            </span>
          </div>
          <div className="space-y-3">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-500 group-hover:scale-105 transition-transform">
              <FileBarChart2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-foreground group-hover:text-emerald-400 transition-colors">
                All Details Report
              </h2>
              <p className="text-xs text-muted mt-1 leading-relaxed">
                Generate master multi-filtered reports across all tasks, projects, employees, clients, coordinators, queues, and custom date ranges with CSV & Excel export.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 text-xs text-emerald-500 font-semibold mt-6">
            <span>Open All Details</span>
            <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-1 transition-transform" />
          </div>
        </Link>

        {/* Card for Employee x Project Report */}
        <Link
          href="/admin/reports/employee-project"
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
                View detailed mappings of employees assigned to projects, including project codes, roles, and dates.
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
          href="/admin/reports/employee-tasks"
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
                View task distributions across employees, breakdown by statuses, and individual task lists.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 text-xs text-emerald-500 font-medium mt-6">
            <span>View report</span>
            <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-1 transition-transform" />
          </div>
        </Link>

        {/* Card for Clients x Projects Report */}
        <Link
          href="/admin/reports/clients-projects"
          className="group rounded-2xl border border-border bg-card p-5 flex flex-col justify-between hover:border-emerald-500/50 hover:bg-card/90 transition-all shadow-sm"
        >
          <div className="space-y-3">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-500 group-hover:scale-105 transition-transform">
              <FolderKanban className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-foreground group-hover:text-emerald-400 transition-colors">
                Clients x Projects Report
              </h2>
              <p className="text-xs text-muted mt-1 leading-relaxed">
                View client profiles, total projects, active status breakdown, and count of unique employees assigned to them.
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
          href="/admin/reports/project-tasks"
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
                View and export task allocations grouped by project, with custom date range filtering.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 text-xs text-emerald-500 font-medium mt-6">
            <span>View report</span>
            <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-1 transition-transform" />
          </div>
        </Link>

        {/* Card for Task Queue & Audit Report */}
        <Link
          href="/admin/reports/task-queue"
          className="group rounded-2xl border border-border bg-card p-5 flex flex-col justify-between hover:border-emerald-500/50 hover:bg-card/90 transition-all shadow-sm"
        >
          <div className="space-y-3">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-rose-500/10 text-rose-500 group-hover:scale-105 transition-transform">
              <Inbox className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-foreground group-hover:text-emerald-400 transition-colors">
                Task Queue & Audit Report
              </h2>
              <p className="text-xs text-muted mt-1 leading-relaxed">
                Audit task queue activities including who viewed, who claimed, and who rejected tasks with reasons and timestamps.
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
          href="/admin/reports/submitted-timesheets"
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
                Weekly history of submitted and unsubmitted timesheets for weeks with added tasks, with status filters and CSV & Excel export.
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
