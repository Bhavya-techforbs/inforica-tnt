"use client";

import React, { useState } from "react";
import {
  X,
  User as UserIcon,
  Mail,
  Phone,
  Building2,
  Briefcase,
  Clock,
  Calendar,
  DollarSign,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  ShieldCheck,
  Layers,
  Activity,
  FileText,
  MapPin,
  Clock4,
  CheckSquare,
  AlertTriangle,
  Play,
  Pause,
  Square,
  Sparkles,
} from "lucide-react";
import type { SuperAdminPersonDetails } from "@/app/actions";

interface SuperAdminPersonModalProps {
  isOpen: boolean;
  onClose: () => void;
  person: SuperAdminPersonDetails | null;
  loading?: boolean;
}

function formatSeconds(totalSeconds: number): string {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${hours}h ${minutes}m ${seconds}s`;
}

export default function SuperAdminPersonModal({
  isOpen,
  onClose,
  person,
  loading = false,
}: SuperAdminPersonModalProps) {
  const [activeTab, setActiveTab] = useState<
    "overview" | "attendance" | "projects" | "tasks" | "timesheets"
  >("overview");

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-2xl border border-border bg-card shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150">
        {/* Header Banner */}
        <div className="relative border-b border-border bg-card-subtle/50 px-6 py-5">
          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 right-4 p-1.5 rounded-xl text-muted hover:text-foreground hover:bg-background/80 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>

          {loading || !person ? (
            <div className="flex items-center gap-3 py-4">
              <div className="w-12 h-12 rounded-2xl bg-border animate-pulse" />
              <div className="space-y-2">
                <div className="h-4 w-40 bg-border rounded animate-pulse" />
                <div className="h-3 w-28 bg-border rounded animate-pulse" />
              </div>
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500/20 to-blue-500/20 border border-emerald-500/30 text-emerald-500 shadow-sm overflow-hidden">
                  {person.avatarUrl ? (
                    <img
                      src={person.avatarUrl}
                      alt={person.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <UserIcon className="h-7 w-7" />
                  )}
                  {/* Status Indicator Dot */}
                  <span
                    className={`absolute bottom-1 right-1 w-3.5 h-3.5 rounded-full border-2 border-card ${
                      person.attendanceToday.status === "Clocked In"
                        ? "bg-emerald-500 animate-pulse"
                        : person.attendanceToday.status === "Paused"
                        ? "bg-amber-500"
                        : person.attendanceToday.status === "Clocked Out"
                        ? "bg-blue-500"
                        : "bg-slate-400"
                    }`}
                  />
                </div>

                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-lg font-bold text-foreground">{person.name}</h2>
                    <span className="text-[10px] text-[#fdc52d] px-2 py-0.5 rounded-full bg-[#fdc52d]/15 border border-[#fdc52d]/30 font-bold uppercase tracking-wider">
                      {person.role}
                    </span>
                    {person.organization && (
                      <span className="text-[10px] text-emerald-600 dark:text-emerald-400 px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 font-semibold flex items-center gap-1">
                        <Building2 className="w-3 h-3" />
                        {person.organization.name}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-3 text-xs text-muted mt-1 flex-wrap">
                    <span className="flex items-center gap-1">
                      <Mail className="w-3 h-3" />
                      {person.email}
                    </span>
                    {person.phone && (
                      <span className="flex items-center gap-1">
                        <Phone className="w-3 h-3" />
                        {person.phone}
                      </span>
                    )}
                    {person.code && (
                      <span className="font-mono text-[11px] bg-background px-1.5 py-0.5 rounded border border-border">
                        ID: {person.code}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Pulse Today Quick Stats */}
              <div className="flex items-center gap-2 self-start sm:self-center">
                <div className="rounded-xl border border-border bg-background px-3 py-2 text-right">
                  <div className="text-[10px] uppercase font-semibold text-muted">Today's Pulse</div>
                  <div className="text-xs font-bold text-foreground flex items-center justify-end gap-1.5">
                    {person.attendanceToday.status === "Clocked In" ? (
                      <span className="text-emerald-500 flex items-center gap-1">
                        <Play className="w-3 h-3 fill-emerald-500" />
                        Clocked In
                      </span>
                    ) : person.attendanceToday.status === "Paused" ? (
                      <span className="text-amber-500 flex items-center gap-1">
                        <Pause className="w-3 h-3 fill-amber-500" />
                        On Break
                      </span>
                    ) : person.attendanceToday.status === "Clocked Out" ? (
                      <span className="text-blue-500 flex items-center gap-1">
                        <Square className="w-3 h-3 fill-blue-500" />
                        Clocked Out
                      </span>
                    ) : (
                      <span className="text-muted">Not Started</span>
                    )}
                  </div>
                  <div className="text-[11px] text-muted font-mono mt-0.5">
                    {formatSeconds(person.attendanceToday.totalSeconds)}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Navigation Tabs */}
          <div className="flex items-center gap-1 mt-5 border-t border-border pt-2 overflow-x-auto">
            {[
              { id: "overview", label: "Overview & Profile", icon: UserIcon },
              { id: "attendance", label: "Attendance Logs", icon: Clock },
              {
                id: "projects",
                label: `Projects (${person?.assignedProjects.length ?? 0})`,
                icon: FolderKanbanIcon,
              },
              {
                id: "tasks",
                label: `Tasks (${person?.assignedTasks.length ?? 0})`,
                icon: CheckSquare,
              },
              {
                id: "timesheets",
                label: `Timesheets (${person?.recentTimesheets.length ?? 0})`,
                icon: Clock4,
              },
            ].map((tab) => {
              const active = activeTab === tab.id;
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id as any)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                    active
                      ? "bg-emerald-500 text-white"
                      : "text-muted hover:text-foreground hover:bg-background/80"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Modal Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {loading || !person ? (
            <div className="py-20 text-center text-muted text-xs">Loading single person details...</div>
          ) : (
            <>
              {/* TAB 1: OVERVIEW */}
              {activeTab === "overview" && (
                <div className="space-y-6">
                  {/* Grid of Profile Information */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Employment Details */}
                    <div className="rounded-xl border border-border bg-background p-4 space-y-3">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-muted flex items-center gap-1.5">
                        <Briefcase className="w-3.5 h-3.5 text-emerald-500" />
                        Employment & Assignment
                      </h4>
                      <div className="grid grid-cols-2 gap-3 text-xs">
                        <div>
                          <span className="text-muted text-[11px] block">Department</span>
                          <span className="font-semibold text-foreground">
                            {person.department || "Unassigned"}
                          </span>
                        </div>
                        <div>
                          <span className="text-muted text-[11px] block">Location</span>
                          <span className="font-semibold text-foreground">
                            {person.location || "Default / Unassigned"}
                          </span>
                        </div>
                        <div>
                          <span className="text-muted text-[11px] block">Shift Schedule</span>
                          <span className="font-semibold text-foreground">
                            {person.shift || "N/A"}
                          </span>
                        </div>
                        <div>
                          <span className="text-muted text-[11px] block">Work Type</span>
                          <span className="font-semibold text-foreground">
                            {person.workType || "Full-time"}
                          </span>
                        </div>
                        <div>
                          <span className="text-muted text-[11px] block">Hire Date</span>
                          <span className="font-semibold text-foreground">
                            {person.hireDate || "N/A"}
                          </span>
                        </div>
                        <div>
                          <span className="text-muted text-[11px] block">Account Created</span>
                          <span className="font-semibold text-foreground">
                            {new Date(person.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Financial & Billing */}
                    <div className="rounded-xl border border-border bg-background p-4 space-y-3">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-muted flex items-center gap-1.5">
                        <DollarSign className="w-3.5 h-3.5 text-amber-500" />
                        Compensation & Billing
                      </h4>
                      <div className="grid grid-cols-2 gap-3 text-xs">
                        <div>
                          <span className="text-muted text-[11px] block">Hourly / Base Rate</span>
                          <span className="font-semibold text-foreground">
                            {person.employeeRate
                              ? `${person.employeeCurrency || "USD"} ${person.employeeRate}/hr`
                              : "Not configured"}
                          </span>
                        </div>
                        <div>
                          <span className="text-muted text-[11px] block">Billing Type</span>
                          <span className="font-semibold text-foreground">
                            {person.billingType || "Hourly"}
                          </span>
                        </div>
                        <div>
                          <span className="text-muted text-[11px] block">Authentication Provider</span>
                          <span className="font-semibold text-foreground flex items-center gap-1">
                            <ShieldCheck className="w-3.5 h-3.5 text-blue-500" />
                            {person.authProvider}
                          </span>
                        </div>
                        <div>
                          <span className="text-muted text-[11px] block">Tenant Organization</span>
                          <span className="font-semibold text-foreground">
                            {person.organization?.name || "Global / None"}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Contact & Location Address */}
                  <div className="rounded-xl border border-border bg-background p-4 space-y-3">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-muted flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-rose-500" />
                      Contact & Address Information
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                      <div>
                        <span className="text-muted text-[11px] block">Address Line</span>
                        <span className="font-semibold text-foreground">
                          {person.address || "No address provided"}
                        </span>
                      </div>
                      <div>
                        <span className="text-muted text-[11px] block">City & Region</span>
                        <span className="font-semibold text-foreground">
                          {[person.city, person.stateRegion].filter(Boolean).join(", ") || "N/A"}
                        </span>
                      </div>
                      <div>
                        <span className="text-muted text-[11px] block">Country & Postal Code</span>
                        <span className="font-semibold text-foreground">
                          {[person.country, person.zip].filter(Boolean).join(" - ") || "N/A"}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: ATTENDANCE LOGS */}
              {activeTab === "attendance" && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-muted">
                        Attendance Logs & Daily Times
                      </h4>
                      <p className="text-xs text-muted">Recent daily clock-in/out records</p>
                    </div>
                    <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                      Today: {formatSeconds(person.attendanceToday.totalSeconds)}
                    </span>
                  </div>

                  {person.attendanceHistory.length === 0 ? (
                    <div className="py-12 text-center text-muted text-xs">
                      No attendance records found for this person.
                    </div>
                  ) : (
                    <div className="rounded-xl border border-border overflow-hidden bg-background">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="border-b border-border bg-card-subtle/50 text-muted uppercase text-[10px] font-semibold">
                            <th className="py-2.5 px-3">Date</th>
                            <th className="py-2.5 px-3">Status</th>
                            <th className="py-2.5 px-3">Total Time</th>
                            <th className="py-2.5 px-3">Last Activity</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {person.attendanceHistory.map((dt) => (
                            <tr key={dt.id} className="hover:bg-card-subtle/40 transition">
                              <td className="py-2.5 px-3 font-semibold text-foreground">{dt.date}</td>
                              <td className="py-2.5 px-3">
                                <span
                                  className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                                    dt.status === "Clocked In"
                                      ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/20"
                                      : dt.status === "Paused"
                                      ? "bg-amber-500/10 text-amber-500 border-amber-500/20"
                                      : dt.status === "Clocked Out"
                                      ? "bg-blue-500/10 text-blue-500 border-blue-500/20"
                                      : "bg-slate-500/10 text-slate-500 border-slate-500/20"
                                  }`}
                                >
                                  {dt.status}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 font-mono text-foreground">
                                {formatSeconds(dt.totalSeconds)}
                              </td>
                              <td className="py-2.5 px-3 text-muted">
                                {dt.lastClockInTime
                                  ? new Date(dt.lastClockInTime).toLocaleTimeString([], {
                                      hour: "2-digit",
                                      minute: "2-digit",
                                    })
                                  : "—"}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: ASSIGNED PROJECTS */}
              {activeTab === "projects" && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-muted">
                        Assigned Projects
                      </h4>
                      <p className="text-xs text-muted">Projects where this person is assigned or leading</p>
                    </div>
                    <span className="text-xs font-semibold text-foreground">
                      Total: {person.assignedProjects.length}
                    </span>
                  </div>

                  {person.assignedProjects.length === 0 ? (
                    <div className="py-12 text-center text-muted text-xs">
                      No project assignments found for this person.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {person.assignedProjects.map((p) => (
                        <div
                          key={p.id}
                          className="rounded-xl border border-border bg-background p-3.5 space-y-2 hover:border-emerald-500/40 transition"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-xs text-foreground truncate max-w-[200px]">
                              {p.name}
                            </span>
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                              {p.roleInProject}
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-[11px] text-muted">
                            <span>Client: {p.clientName}</span>
                            <span className="font-mono">{p.code}</span>
                          </div>
                          {p.duration && (
                            <div className="text-[10px] text-muted">
                              Duration: <span className="text-foreground">{p.duration}</span>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 4: ASSIGNED TASKS */}
              {activeTab === "tasks" && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-muted">
                        Assigned Tasks
                      </h4>
                      <p className="text-xs text-muted">Work tasks allocated to this person</p>
                    </div>
                    <span className="text-xs font-semibold text-foreground">
                      Total: {person.assignedTasks.length}
                    </span>
                  </div>

                  {person.assignedTasks.length === 0 ? (
                    <div className="py-12 text-center text-muted text-xs">
                      No tasks assigned to this person.
                    </div>
                  ) : (
                    <div className="rounded-xl border border-border overflow-hidden bg-background">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="border-b border-border bg-card-subtle/50 text-muted uppercase text-[10px] font-semibold">
                            <th className="py-2.5 px-3">Task</th>
                            <th className="py-2.5 px-3">Project</th>
                            <th className="py-2.5 px-3">Status</th>
                            <th className="py-2.5 px-3">Priority</th>
                            <th className="py-2.5 px-3">Hours (Act / Est)</th>
                            <th className="py-2.5 px-3">Due Date</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {person.assignedTasks.map((t) => (
                            <tr key={t.id} className="hover:bg-card-subtle/40 transition">
                              <td className="py-2.5 px-3">
                                <div className="font-semibold text-foreground">{t.name}</div>
                                {t.code && <div className="text-[10px] text-muted font-mono">{t.code}</div>}
                              </td>
                              <td className="py-2.5 px-3 text-muted">{t.projectName}</td>
                              <td className="py-2.5 px-3">
                                <span
                                  className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                                    t.status === "In Progress"
                                      ? "bg-blue-500/10 text-blue-500 border-blue-500/20"
                                      : t.status === "Completed"
                                      ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/20"
                                      : t.status === "On Hold"
                                      ? "bg-amber-500/10 text-amber-500 border-amber-500/20"
                                      : "bg-slate-500/10 text-slate-500 border-slate-500/20"
                                  }`}
                                >
                                  {t.status}
                                </span>
                              </td>
                              <td className="py-2.5 px-3">
                                <span
                                  className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                    t.priority === "Critical"
                                      ? "bg-rose-500/10 text-rose-500"
                                      : t.priority === "High"
                                      ? "bg-orange-500/10 text-orange-500"
                                      : t.priority === "Medium"
                                      ? "bg-amber-500/10 text-amber-500"
                                      : "bg-slate-500/10 text-slate-500"
                                  }`}
                                >
                                  {t.priority}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 font-mono">
                                <span className="text-foreground font-semibold">{t.workedHours}h</span>
                                <span className="text-muted text-[11px]">
                                  {" "}
                                  / {t.estimatedHours ? `${t.estimatedHours}h` : "—"}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 text-muted">{t.dueDate || "—"}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 5: RECENT TIMESHEETS */}
              {activeTab === "timesheets" && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-muted">
                        Timesheet History
                      </h4>
                      <p className="text-xs text-muted">Weekly timesheet submissions and approvals</p>
                    </div>
                    <span className="text-xs font-semibold text-foreground">
                      Recent: {person.recentTimesheets.length}
                    </span>
                  </div>

                  {person.recentTimesheets.length === 0 ? (
                    <div className="py-12 text-center text-muted text-xs">
                      No timesheets submitted by this person.
                    </div>
                  ) : (
                    <div className="rounded-xl border border-border overflow-hidden bg-background">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="border-b border-border bg-card-subtle/50 text-muted uppercase text-[10px] font-semibold">
                            <th className="py-2.5 px-3">Week Starting</th>
                            <th className="py-2.5 px-3">Status</th>
                            <th className="py-2.5 px-3">Logged Hours</th>
                            <th className="py-2.5 px-3">Submission Date</th>
                            <th className="py-2.5 px-3">Rejection Comment</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {person.recentTimesheets.map((ts) => (
                            <tr key={ts.id} className="hover:bg-card-subtle/40 transition">
                              <td className="py-2.5 px-3 font-semibold text-foreground">
                                {ts.weekStart}
                              </td>
                              <td className="py-2.5 px-3">
                                <span
                                  className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                                    ts.status === "Approved"
                                      ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/20"
                                      : ts.status === "Submitted"
                                      ? "bg-blue-500/10 text-blue-500 border-blue-500/20"
                                      : ts.status === "Rejected"
                                      ? "bg-rose-500/10 text-rose-500 border-rose-500/20"
                                      : "bg-slate-500/10 text-slate-500 border-slate-500/20"
                                  }`}
                                >
                                  {ts.status}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 font-mono font-semibold text-foreground">
                                {ts.submissionLog ? `${ts.submissionLog.totalHours} hrs` : "—"}
                              </td>
                              <td className="py-2.5 px-3 text-muted">
                                {ts.submissionLog
                                  ? new Date(ts.submissionLog.submittedAt).toLocaleDateString()
                                  : new Date(ts.createdAt).toLocaleDateString()}
                              </td>
                              <td className="py-2.5 px-3 text-rose-500 text-[11px]">
                                {ts.rejectionComment || "—"}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {/* Modal Footer */}
        <div className="border-t border-border bg-card px-6 py-3 flex items-center justify-between">
          <span className="text-[11px] text-muted">
            Viewing dossier as <span className="font-semibold text-foreground">Super Administrator</span>
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-border bg-background px-4 py-1.5 text-xs font-semibold text-foreground hover:bg-card-subtle transition cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

function FolderKanbanIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13c0 1.1.9 2 2 2Z" />
      <path d="M8 10v4" />
      <path d="M12 10v2" />
      <path d="M16 10v6" />
    </svg>
  );
}
