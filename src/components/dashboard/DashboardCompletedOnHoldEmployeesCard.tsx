// src/components/dashboard/DashboardCompletedOnHoldEmployeesCard.tsx
"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  UserCheck,
  Search,
  ExternalLink,
  Users,
  ShieldCheck,
} from "lucide-react";
import type { Task as TaskType, User } from "@/app/actions";

interface DashboardCompletedOnHoldEmployeesCardProps {
  employees: User[];
  tasks: TaskType[];
  className?: string;
}

export default function DashboardCompletedOnHoldEmployeesCard({
  employees = [],
  tasks = [],
  className = "",
}: DashboardCompletedOnHoldEmployeesCardProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [filterType, setFilterType] = useState<"all_free" | "with_tasks">("all_free");

  // Compute tasks summary per employee (only pure employees with no admin/team lead roles)
  const employeeStatusList = useMemo(() => {
    return employees
      .filter((emp) => {
        if (!emp.role) return false;
        const roles = emp.role
          .toLowerCase()
          .split(",")
          .map((r) => r.trim().replace(/[\s_-]/g, ""));

        const isExcluded = roles.some((r) =>
          r === "admin" ||
          r === "teamlead" ||
          r === "coordinator" ||
          r === "client" ||
          r === "manager" ||
          r === "superadmin" ||
          r === "super_admin"
        );
        const isEmp = roles.some((r) => r === "employee");
        return isEmp && !isExcluded;
      })
      .map((emp) => {
      // Find all tasks assigned to this employee
      const empTasks = tasks.filter((t) => t.assigneeIds && t.assigneeIds.includes(emp.id));

      // Group tasks by distinct key (projectId + task name)
      const taskGroups: Record<string, TaskType> = {};
      empTasks.forEach((t) => {
        const key = `${t.projectId}-${t.name}`;
        if (!taskGroups[key]) {
          taskGroups[key] = t;
        }
      });

      const uniqueTasks = Object.values(taskGroups);
      const totalTasks = uniqueTasks.length;
      const completedCount = uniqueTasks.filter((t) => t.status === "Completed").length;
      const onHoldCount = uniqueTasks.filter((t) => t.status === "On Hold").length;
      const inProgressCount = uniqueTasks.filter((t) => t.status === "In Progress").length;
      const notStartedCount = uniqueTasks.filter((t) => t.status === "Not Started").length;

      // Condition: No in-progress and no not-started tasks
      const hasNoActiveTasks = inProgressCount === 0 && notStartedCount === 0;
      // All assigned tasks are Completed or On Hold
      const allCompletedOrOnHold = totalTasks > 0 && (completedCount + onHoldCount === totalTasks);

      return {
        employee: emp,
        totalTasks,
        completedCount,
        onHoldCount,
        inProgressCount,
        notStartedCount,
        hasNoActiveTasks,
        allCompletedOrOnHold,
        // Eligible if they have all tasks completed/on-hold or have no active tasks
        isEligible: hasNoActiveTasks && (totalTasks > 0 ? allCompletedOrOnHold : true),
      };
    }).filter((item) => item.isEligible);
  }, [employees, tasks]);

  // Filtered by sub-tab and search query
  const filteredList = useMemo(() => {
    return employeeStatusList.filter((item) => {
      if (filterType === "with_tasks" && item.totalTasks === 0) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = item.employee.name.toLowerCase().includes(q);
        const matchEmail = (item.employee.email || "").toLowerCase().includes(q);
        return matchName || matchEmail;
      }
      return true;
    });
  }, [employeeStatusList, filterType, searchQuery]);

  const countWithTasks = useMemo(
    () => employeeStatusList.filter((item) => item.totalTasks > 0).length,
    [employeeStatusList]
  );

  return (
    <div
      className={`rounded-2xl border border-border bg-card p-4 sm:p-5 flex flex-col h-[390px] shadow-sm relative overflow-hidden ${className}`}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-border/70 shrink-0 min-w-0">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <div className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#fdc52d]/15 text-[#fdc52d] border border-[#fdc52d]/30 shadow-xs shrink-0">
            <UserCheck className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="font-semibold text-sm tracking-tight text-foreground truncate">
              Available Employee
            </h3>
            <p className="text-[11px] text-muted truncate">
              0 In Progress & 0 Not Started tasks
            </p>
          </div>
        </div>

        {/* Count Badge */}
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#fdc52d]/15 text-[#fdc52d] border border-[#fdc52d]/30 shrink-0">
          <ShieldCheck className="h-3.5 w-3.5" />
          <span>{employeeStatusList.length}</span>
        </div>
      </div>

      {/* Filter / Search Bar */}
      <div className="flex items-center gap-2 my-2.5 shrink-0">
        <div className="relative flex-1 min-w-0">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search employee..."
            className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-border bg-background text-foreground placeholder:text-muted focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/30 transition-all"
          />
        </div>

        <div className="inline-flex rounded-lg border border-border bg-background p-0.5 text-[11px] shrink-0">
          <button
            type="button"
            onClick={() => setFilterType("all_free")}
            className={`px-2 py-1 rounded-md transition-colors ${
              filterType === "all_free"
                ? "bg-card text-foreground font-medium shadow-xs"
                : "text-muted hover:text-foreground"
            }`}
          >
            All ({employeeStatusList.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterType("with_tasks")}
            className={`px-2 py-1 rounded-md transition-colors ${
              filterType === "with_tasks"
                ? "bg-card text-foreground font-medium shadow-xs"
                : "text-muted hover:text-foreground"
            }`}
          >
            Done/Hold ({countWithTasks})
          </button>
        </div>
      </div>

      {/* Employee List */}
      <div className="flex-1 overflow-y-auto space-y-2 pr-1 min-h-0 custom-scrollbar">
        {filteredList.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-6 text-muted">
            <Users className="h-8 w-8 mb-2 opacity-30" />
            <p className="text-xs font-medium text-foreground">No employees found</p>
            <p className="text-[11px] text-muted mt-0.5 max-w-[240px]">
              {searchQuery
                ? "No matching employees found for this search query."
                : "All employees currently have active In Progress or Not Started tasks."}
            </p>
          </div>
        ) : (
          filteredList.map(({ employee, totalTasks, completedCount, onHoldCount }) => {
            const initials = employee.name
              .split(" ")
              .filter(Boolean)
              .map((n) => n[0])
              .join("")
              .substring(0, 2)
              .toUpperCase();

            return (
              <div
                key={employee.id}
                className="group rounded-xl border border-border/70 bg-background/50 hover:bg-background hover:border-emerald-500/40 p-2.5 sm:p-3 flex items-center justify-between gap-3 transition-all duration-150"
              >
                {/* Employee Info */}
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <div className="h-8 w-8 rounded-full bg-emerald-500/10 text-emerald-500 font-semibold text-xs flex items-center justify-center shrink-0 border border-emerald-500/20">
                    {initials || "E"}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <Link
                        href={`/admin/employees/${employee.id}`}
                        className="text-xs font-medium text-foreground hover:text-emerald-500 truncate transition-colors"
                      >
                        {employee.name}
                      </Link>
                    </div>
                    <p className="text-[11px] text-muted truncate">
                      {employee.email || "Employee"}
                    </p>
                  </div>
                </div>

                {/* Action Link */}
                <div className="flex items-center gap-1.5 shrink-0 justify-end">
                  <Link
                    href={`/admin/reports/employee-tasks/${employee.id}`}
                    className="p-1.5 rounded-lg text-muted hover:text-foreground hover:bg-card transition-colors"
                    title="View Employee Tasks Report"
                  >
                    <ExternalLink className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
