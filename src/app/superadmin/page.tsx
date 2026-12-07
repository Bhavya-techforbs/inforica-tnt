"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import {
  Building2,
  Users,
  FolderKanban,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Loader2,
  RefreshCw,
  Sparkles,
  ArrowRight,
  ExternalLink,
  ChevronRight,
  Search,
  Filter,
  Play,
  Pause,
  Square,
  Clock,
  Briefcase,
  Eye,
  Activity,
  Layers,
  User as UserIcon,
} from "lucide-react";
import { toast } from "react-hot-toast";
import {
  fetchSuperAdminOrganizationsAction,
  fetchSuperAdminLiveWorkforceAction,
  fetchSuperAdminPersonDetailsAction,
  toggleOrganizationStatusAction,
  type SuperAdminOrgSummary,
  type SuperAdminWorkforceMember,
  type SuperAdminWorkforcePulse,
  type SuperAdminPersonDetails,
} from "@/app/actions";
import { useUser } from "@/components/UserProvider";
import SuperAdminPersonModal from "@/components/superadmin/SuperAdminPersonModal";

function formatSeconds(totalSeconds: number): string {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${hours}h ${minutes}m ${seconds}s`;
}

function formatHoursDecimal(totalSeconds: number): string {
  const hours = (totalSeconds / 3600).toFixed(1);
  return `${hours} hrs`;
}

export default function SuperAdminDashboardPage() {
  const { user } = useUser();
  const [loading, setLoading] = useState(true);
  const [workforceLoading, setWorkforceLoading] = useState(false);

  // Organizations & Platform KPIs
  const [organizations, setOrganizations] = useState<SuperAdminOrgSummary[]>([]);
  const [metrics, setMetrics] = useState<{
    totalOrgs: number;
    activeOrgs: number;
    suspendedOrgs: number;
    totalUsers: number;
    totalAdmins: number;
    totalProjects: number;
    totalTasks: number;
    orgsWithSSO: number;
  }>({
    totalOrgs: 0,
    activeOrgs: 0,
    suspendedOrgs: 0,
    totalUsers: 0,
    totalAdmins: 0,
    totalProjects: 0,
    totalTasks: 0,
    orgsWithSSO: 0,
  });

  // Master Control: Live Workforce
  const [selectedOrgFilter, setSelectedOrgFilter] = useState<string>("ALL");
  const [workforce, setWorkforce] = useState<SuperAdminWorkforceMember[]>([]);
  const [pulse, setPulse] = useState<SuperAdminWorkforcePulse>({
    totalWorkforce: 0,
    clockedInCount: 0,
    onBreakCount: 0,
    clockedOutCount: 0,
    notStartedCount: 0,
    totalSecondsLoggedToday: 0,
  });

  // Filters for Live Workforce Directory
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [roleFilter, setRoleFilter] = useState<string>("ALL");

  // Single Person Modal State
  const [inspectModalOpen, setInspectModalOpen] = useState(false);
  const [selectedPerson, setSelectedPerson] = useState<SuperAdminPersonDetails | null>(null);
  const [personLoading, setPersonLoading] = useState(false);

  const [updatingOrgId, setUpdatingOrgId] = useState<string | null>(null);
  const [rootDomain, setRootDomain] = useState("localhost:3000");

  useEffect(() => {
    if (typeof window !== "undefined") {
      const host = window.location.host;
      setRootDomain(
        host.includes("localhost") || host.includes("127.0.0.1")
          ? host
          : process.env.NEXT_PUBLIC_ROOT_DOMAIN || "timentrace.com"
      );
    }
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [orgRes, workforceRes] = await Promise.all([
        fetchSuperAdminOrganizationsAction(),
        fetchSuperAdminLiveWorkforceAction(selectedOrgFilter),
      ]);

      if (orgRes.success && orgRes.organizations) {
        setOrganizations(orgRes.organizations);
        if (orgRes.metrics) setMetrics(orgRes.metrics);
      } else {
        toast.error(orgRes.error || "Failed to load platform data.");
      }

      if (workforceRes.success && workforceRes.workforce) {
        setWorkforce(workforceRes.workforce);
        if (workforceRes.pulse) setPulse(workforceRes.pulse);
      }
    } catch (err: any) {
      console.error(err);
      toast.error("Failed to load platform data.");
    } finally {
      setLoading(false);
    }
  };

  const reloadWorkforce = async (orgFilter: string = selectedOrgFilter) => {
    setWorkforceLoading(true);
    try {
      const res = await fetchSuperAdminLiveWorkforceAction(orgFilter);
      if (res.success && res.workforce) {
        setWorkforce(res.workforce);
        if (res.pulse) setPulse(res.pulse);
      } else {
        toast.error(res.error || "Failed to load workforce pulse.");
      }
    } catch {
      toast.error("Failed to refresh workforce.");
    } finally {
      setWorkforceLoading(false);
    }
  };

  const handleOrgScopeChange = (newOrgId: string) => {
    setSelectedOrgFilter(newOrgId);
    reloadWorkforce(newOrgId);
  };

  const handleInspectPerson = async (employeeId: number) => {
    setPersonLoading(true);
    setInspectModalOpen(true);
    try {
      const res = await fetchSuperAdminPersonDetailsAction(employeeId);
      if (res.success && res.person) {
        setSelectedPerson(res.person);
      } else {
        toast.error(res.error || "Failed to load person details.");
        setInspectModalOpen(false);
      }
    } catch (err: any) {
      console.error(err);
      toast.error("Failed to load person dossier.");
      setInspectModalOpen(false);
    } finally {
      setPersonLoading(false);
    }
  };

  const handleToggleStatus = async (orgId: string, currentStatus: string) => {
    const nextStatus = currentStatus === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
    setUpdatingOrgId(orgId);
    try {
      const res = await toggleOrganizationStatusAction(orgId, nextStatus);
      if (res.success) {
        setOrganizations((prev) =>
          prev.map((o) => (o.id === orgId ? { ...o, status: nextStatus } : o))
        );
        toast.success(`Organization status changed to ${nextStatus}.`);
      } else {
        toast.error(res.error || "Failed to update status.");
      }
    } catch {
      toast.error("An error occurred updating status.");
    } finally {
      setUpdatingOrgId(null);
    }
  };

  const getSubdomainUrl = (slug: string) => {
    if (typeof window === "undefined") return `http://${slug}.localhost:3000`;
    const protocol = window.location.protocol;
    return `${protocol}//${slug}.${rootDomain}`;
  };

  // Filtered Workforce list
  const filteredWorkforce = useMemo(() => {
    return workforce.filter((member) => {
      // Search match
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesName = member.name.toLowerCase().includes(q);
        const matchesEmail = member.email.toLowerCase().includes(q);
        const matchesDept = (member.department || "").toLowerCase().includes(q);
        const matchesOrg = (member.organization?.name || "").toLowerCase().includes(q);
        const matchesCode = (member.code || "").toLowerCase().includes(q);
        if (!matchesName && !matchesEmail && !matchesDept && !matchesOrg && !matchesCode) {
          return false;
        }
      }

      // Status match
      if (statusFilter !== "ALL") {
        if (member.attendanceToday.status !== statusFilter) return false;
      }

      // Role match
      if (roleFilter !== "ALL") {
        const roles = (member.role || "").toLowerCase().split(",").map((r) => r.trim());
        if (!roles.includes(roleFilter.toLowerCase())) return false;
      }

      return true;
    });
  }, [workforce, searchQuery, statusFilter, roleFilter]);

  return (
    <div className="space-y-6">
      {/* Top Header / Scope Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Super Admin Control Plane
            </h1>
            <span className="text-[10px] text-[#fdc52d] px-2 py-0.5 rounded-full bg-[#fdc52d]/15 border border-[#fdc52d]/30 font-bold uppercase tracking-wider">
              SUPER ADMIN
            </span>
          </div>
          <p className="text-xs text-muted mt-0.5">
            Centralized multi-tenant supervision, global workforce tracking, and single person dossier inspections.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Organization Scope Switcher */}
          <div className="flex items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-1.5 shadow-xs">
            <Building2 className="w-3.5 h-3.5 text-emerald-500" />
            <span className="text-xs font-semibold text-foreground">Scope:</span>
            <select
              value={selectedOrgFilter}
              onChange={(e) => handleOrgScopeChange(e.target.value)}
              className="bg-transparent text-xs font-medium text-foreground focus:outline-none cursor-pointer"
            >
              <option value="ALL">All Organizations (Platform-Wide)</option>
              {organizations.map((org) => (
                <option key={org.id} value={org.id}>
                  {org.name} ({org.slug})
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-xl border border-border bg-card hover:bg-card-subtle text-foreground transition-colors shadow-xs cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>

          <Link
            href="/register-org"
            target="_blank"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white transition-all shadow-xs"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Create Organization</span>
          </Link>
        </div>
      </div>

      {/* KPI Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Organizations */}
        <div className="rounded-2xl border border-border bg-card p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted">
              Organizations
            </span>
            <div className="p-2 rounded-xl bg-blue-500/10 text-blue-500">
              <Building2 className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold tracking-tight text-foreground">
              {metrics.totalOrgs}
            </span>
            <span className="text-xs text-emerald-500 font-semibold">
              {metrics.activeOrgs} Active
            </span>
          </div>
          <div className="mt-1 text-[11px] text-muted">
            <span className="text-rose-500 font-medium">{metrics.suspendedOrgs} Suspended</span>
          </div>
        </div>

        {/* Total Users */}
        <div className="rounded-2xl border border-border bg-card p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted">
              Platform Users
            </span>
            <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-500">
              <Users className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold tracking-tight text-foreground">
              {metrics.totalUsers}
            </span>
            <span className="text-xs text-muted font-medium">across all orgs</span>
          </div>
          <div className="mt-1 text-[11px] text-muted">
            <span className="text-foreground font-semibold">{metrics.totalAdmins}</span> tenant admins
          </div>
        </div>

        {/* Total Projects & Tasks */}
        <div className="rounded-2xl border border-border bg-card p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted">
              Projects & Work
            </span>
            <div className="p-2 rounded-xl bg-amber-500/10 text-amber-500">
              <FolderKanban className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold tracking-tight text-foreground">
              {metrics.totalProjects}
            </span>
            <span className="text-xs text-muted font-medium">Projects</span>
          </div>
          <div className="mt-1 text-[11px] text-muted">
            <span className="text-foreground font-semibold">{metrics.totalTasks}</span> tasks registered
          </div>
        </div>

        {/* SSO Enabled */}
        <div className="rounded-2xl border border-border bg-card p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted">
              Microsoft SSO
            </span>
            <div className="p-2 rounded-xl bg-sky-500/10 text-sky-500">
              <ShieldCheck className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold tracking-tight text-foreground">
              {metrics.orgsWithSSO}
            </span>
            <span className="text-xs text-sky-500 font-semibold">Tenants</span>
          </div>
          <div className="mt-1 text-[11px] text-muted">Single Sign-On Enabled</div>
        </div>
      </div>

      {/* MASTER CONTROL: EVERYONE USING TIME-N-TRACE */}
      <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-xs">
        {/* Section Header with Real-Time Pulse Banner */}
        <div className="p-5 border-b border-border bg-gradient-to-r from-card to-card-subtle">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <div className="h-2.5 w-2.5 rounded-full bg-emerald-500 animate-ping" />
                <h2 className="text-base font-bold text-foreground">
                  Master Control: Everyone Using Time-N-Trace
                </h2>
                <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20">
                  Live Platform Pulse
                </span>
              </div>
              <p className="text-xs text-muted mt-1">
                Real-time workforce attendance, active project tasks, and single person dossier inspector.
              </p>
            </div>

            {/* Live Attendance Pulse Badges */}
            <div className="flex items-center gap-2 flex-wrap">
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-xs font-bold shadow-xs">
                <Play className="w-3 h-3 fill-emerald-500" />
                <span>{pulse.clockedInCount} Clocked In</span>
              </div>
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400 text-xs font-bold shadow-xs">
                <Pause className="w-3 h-3 fill-amber-500" />
                <span>{pulse.onBreakCount} On Break</span>
              </div>
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-blue-500/30 bg-blue-500/10 text-blue-600 dark:text-blue-400 text-xs font-bold shadow-xs">
                <Square className="w-3 h-3 fill-blue-500" />
                <span>{pulse.clockedOutCount} Clocked Out</span>
              </div>
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-border bg-background text-muted text-xs font-medium shadow-xs">
                <Clock className="w-3 h-3" />
                <span>{formatHoursDecimal(pulse.totalSecondsLoggedToday)} Today</span>
              </div>
            </div>
          </div>

          {/* Filtering and Search Controls */}
          <div className="mt-4 pt-4 border-t border-border grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {/* Search Input */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search person, email, org, code..."
                className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-border bg-background text-foreground placeholder:text-muted focus:outline-none focus:ring-1 focus:ring-emerald-500"
              />
            </div>

            {/* Status Filter */}
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-muted whitespace-nowrap">Status:</span>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full py-1.5 px-2.5 text-xs rounded-xl border border-border bg-background text-foreground focus:outline-none focus:ring-1 focus:ring-emerald-500 cursor-pointer"
              >
                <option value="ALL">All Statuses</option>
                <option value="Clocked In">Clocked In</option>
                <option value="Paused">On Break</option>
                <option value="Clocked Out">Clocked Out</option>
                <option value="Not Started">Not Started</option>
              </select>
            </div>

            {/* Role Filter */}
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-muted whitespace-nowrap">Role:</span>
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="w-full py-1.5 px-2.5 text-xs rounded-xl border border-border bg-background text-foreground focus:outline-none focus:ring-1 focus:ring-emerald-500 cursor-pointer"
              >
                <option value="ALL">All Roles</option>
                <option value="super_admin">Super Admin</option>
                <option value="admin">Admin</option>
                <option value="teamlead">Team Lead</option>
                <option value="employee">Employee</option>
                <option value="client">Client</option>
              </select>
            </div>

            {/* Refresh Live Pulse */}
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => reloadWorkforce()}
                disabled={workforceLoading}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl border border-border bg-background hover:bg-card-subtle text-foreground transition cursor-pointer"
              >
                <RefreshCw className={`w-3 h-3 ${workforceLoading ? "animate-spin" : ""}`} />
                <span>Refresh Pulse</span>
              </button>
            </div>
          </div>
        </div>

        {/* Master Workforce Table */}
        {workforceLoading || loading ? (
          <div className="py-24 flex flex-col items-center justify-center gap-3 text-muted">
            <Loader2 className="w-8 h-8 animate-spin text-emerald-500" />
            <p className="text-xs">Connecting to platform workforce...</p>
          </div>
        ) : filteredWorkforce.length === 0 ? (
          <div className="py-16 text-center text-muted">
            <Users className="w-10 h-10 mx-auto mb-2 opacity-30" />
            <h4 className="text-xs font-semibold text-foreground">No users match the selected filters</h4>
            <p className="text-[11px] mt-1">Try clearing the search query or status filter.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-border bg-card-subtle/50 text-muted uppercase text-[10px] tracking-wider font-semibold">
                  <th className="py-3 px-4">Person</th>
                  <th className="py-3 px-4">Organization</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Today's Pulse</th>
                  <th className="py-3 px-4">Hours Today</th>
                  <th className="py-3 px-4">Active Tasks</th>
                  <th className="py-3 px-4">Projects</th>
                  <th className="py-3 px-4 text-right">Master Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredWorkforce.map((member) => {
                  const status = member.attendanceToday.status;
                  const isClockedIn = status === "Clocked In";
                  const isOnBreak = status === "Paused";
                  const isClockedOut = status === "Clocked Out";

                  return (
                    <tr
                      key={member.id}
                      onClick={() => handleInspectPerson(member.id)}
                      className="hover:bg-card-subtle/40 transition-colors cursor-pointer group"
                    >
                      {/* Person Name & Contact */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500/10 to-blue-500/10 border border-border text-foreground font-semibold overflow-hidden">
                            {member.avatarUrl ? (
                              <img
                                src={member.avatarUrl}
                                alt={member.name}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <UserIcon className="h-4 w-4 text-muted" />
                            )}
                            <span
                              className={`absolute bottom-0 right-0 w-2 h-2 rounded-full border border-card ${
                                isClockedIn
                                  ? "bg-emerald-500 animate-pulse"
                                  : isOnBreak
                                  ? "bg-amber-500"
                                  : isClockedOut
                                  ? "bg-blue-500"
                                  : "bg-slate-400"
                              }`}
                            />
                          </div>
                          <div>
                            <div className="font-semibold text-foreground group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                              {member.name}
                            </div>
                            <div className="text-[10px] text-muted">{member.email}</div>
                          </div>
                        </div>
                      </td>

                      {/* Organization */}
                      <td className="py-3 px-4">
                        {member.organization ? (
                          <div>
                            <div className="font-medium text-foreground">
                              {member.organization.name}
                            </div>
                            <span className="font-mono text-[10px] text-muted">
                              {member.organization.slug}
                            </span>
                          </div>
                        ) : (
                          <span className="text-muted italic">Global</span>
                        )}
                      </td>

                      {/* Role */}
                      <td className="py-3 px-4">
                        <span className="text-[10px] text-[#fdc52d] px-2 py-0.5 rounded-full bg-[#fdc52d]/15 border border-[#fdc52d]/30 font-bold uppercase tracking-wider">
                          {member.role}
                        </span>
                      </td>

                      {/* Today's Pulse */}
                      <td className="py-3 px-4">
                        {isClockedIn ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-emerald-500/10 text-emerald-500 border border-emerald-500/30">
                            <Play className="w-2.5 h-2.5 fill-emerald-500 animate-pulse" />
                            <span>Clocked In</span>
                          </span>
                        ) : isOnBreak ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-amber-500/10 text-amber-500 border border-amber-500/30">
                            <Pause className="w-2.5 h-2.5 fill-amber-500" />
                            <span>On Break</span>
                          </span>
                        ) : isClockedOut ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-blue-500/10 text-blue-500 border border-blue-500/30">
                            <Square className="w-2.5 h-2.5 fill-blue-500" />
                            <span>Clocked Out</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-slate-500/10 text-slate-500 border border-slate-500/20">
                            <span>Not Started</span>
                          </span>
                        )}
                      </td>

                      {/* Hours Today */}
                      <td className="py-3 px-4 font-mono font-medium text-foreground">
                        {formatSeconds(member.attendanceToday.totalSeconds)}
                      </td>

                      {/* Active Tasks */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-foreground">
                            {member.activeTasksCount}
                          </span>
                          <span className="text-muted text-[10px]">
                            / {member.assignedTasksCount} total
                          </span>
                        </div>
                      </td>

                      {/* Projects */}
                      <td className="py-3 px-4 text-foreground font-medium">
                        {member.assignedProjectsCount}
                      </td>

                      {/* Master Action: Inspect Person */}
                      <td className="py-3 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => handleInspectPerson(member.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-[11px] font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500 hover:text-white border border-emerald-500/30 transition shadow-xs cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Inspect Person</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Registered Organizations Directory Table */}
      <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-xs">
        <div className="p-4 sm:p-5 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-foreground">All Registered Organizations</h2>
            <p className="text-xs text-muted mt-0.5">Workspace tenant configurations and subscription status</p>
          </div>
          <Link
            href="/superadmin/organizations"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
          >
            <span>Manage All Organizations ({organizations.length})</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center gap-3 text-muted">
            <Loader2 className="w-8 h-8 animate-spin text-emerald-500" />
            <p className="text-xs">Loading organizations...</p>
          </div>
        ) : organizations.length === 0 ? (
          <div className="py-16 text-center text-muted">
            <Building2 className="w-10 h-10 mx-auto mb-2 opacity-30" />
            <h4 className="text-xs font-semibold text-foreground">No organizations found</h4>
            <p className="text-[11px] mt-1">Create an organization to begin.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-border bg-card-subtle/50 text-muted uppercase text-[10px] tracking-wider font-semibold">
                  <th className="py-3 px-4">Organization</th>
                  <th className="py-3 px-4">Subdomain</th>
                  <th className="py-3 px-4">Primary Admin</th>
                  <th className="py-3 px-4">Plan</th>
                  <th className="py-3 px-4">Users</th>
                  <th className="py-3 px-4">Projects</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {organizations.slice(0, 10).map((org) => {
                  const subdomainUrl = getSubdomainUrl(org.slug);
                  const isUpdating = updatingOrgId === org.id;

                  return (
                    <tr key={org.id} className="hover:bg-card-subtle/40 transition-colors">
                      <td className="py-3 px-4">
                        <Link
                          href={`/superadmin/organizations/${org.id}`}
                          className="font-semibold text-foreground hover:text-emerald-600 transition-colors"
                        >
                          {org.name}
                        </Link>
                      </td>
                      <td className="py-3 px-4">
                        <a
                          href={subdomainUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-mono text-[11px] text-muted hover:text-foreground"
                        >
                          <span>{org.slug}</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </td>
                      <td className="py-3 px-4">
                        {org.primaryAdmin ? (
                          <div>
                            <div className="font-medium text-foreground">{org.primaryAdmin.name}</div>
                            <div className="text-[10px] text-muted">{org.primaryAdmin.email}</div>
                          </div>
                        ) : (
                          <span className="text-muted italic">No admin assigned</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                          {org.subscriptionPlan || "TRIAL"}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-foreground font-medium">
                        {org.counts?.employees ?? 0}
                      </td>
                      <td className="py-3 px-4 text-foreground font-medium">
                        {org.counts?.projects ?? 0}
                      </td>
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(org.id, org.status)}
                          disabled={isUpdating}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold border transition-all cursor-pointer ${
                            org.status === "ACTIVE"
                              ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/30 hover:bg-emerald-500/20"
                              : "bg-rose-500/10 text-rose-500 border-rose-500/30 hover:bg-rose-500/20"
                          }`}
                        >
                          {isUpdating ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : org.status === "ACTIVE" ? (
                            <CheckCircle2 className="w-3 h-3" />
                          ) : (
                            <XCircle className="w-3 h-3" />
                          )}
                          <span>{org.status}</span>
                        </button>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <Link
                          href={`/superadmin/organizations/${org.id}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-card border border-border text-foreground hover:bg-card-subtle transition-colors"
                        >
                          <span>Manage</span>
                          <ChevronRight className="w-3 h-3" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Single Person Dossier Modal */}
      <SuperAdminPersonModal
        isOpen={inspectModalOpen}
        onClose={() => {
          setInspectModalOpen(false);
          setSelectedPerson(null);
        }}
        person={selectedPerson}
        loading={personLoading}
      />
    </div>
  );
}
