"use client";

import React, { useState, useEffect, use } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Building2,
  Users,
  FolderKanban,
  ExternalLink,
  ArrowLeft,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Loader2,
  Clock,
  Clock4,
  Mail,
  Phone,
  Briefcase,
  Layers,
  KeyRound,
  UserCheck,
  Calendar,
  Sparkles,
  Crown,
} from "lucide-react";
import { toast } from "react-hot-toast";
import {
  fetchSuperAdminOrganizationDetailAction,
  toggleOrganizationStatusAction,
  superAdminUpdateOrganizationSubscriptionAction,
} from "@/app/actions";
import { useUser } from "@/components/UserProvider";
import { SUBSCRIPTION_PLANS, type SubscriptionPlanId } from "@/lib/subscription-plans";

type TabKey = "admins" | "teamleads" | "employees" | "clients" | "projects" | "timesheets" | "subscription";

export default function SuperAdminOrganizationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resolvedParams = use(params);
  const orgId = resolvedParams.id;

  const router = useRouter();
  const { user } = useUser();

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<TabKey>("admins");
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [rootDomain, setRootDomain] = useState("localhost:3000");

  const [selectedPlan, setSelectedPlan] = useState<SubscriptionPlanId>("TRIAL");
  const [selectedSubStatus, setSelectedSubStatus] = useState<string>("TRIALING");
  const [customMaxSeats, setCustomMaxSeats] = useState<number>(10);
  const [trialDaysToAdd, setTrialDaysToAdd] = useState<number>(0);
  const [isSavingSubscription, setIsSavingSubscription] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const host = window.location.host;
      setRootDomain(
        host.includes("localhost") || host.includes("127.0.0.1")
          ? host
          : process.env.NEXT_PUBLIC_ROOT_DOMAIN || "timentrace.com"
      );
    }
    loadDetail();
  }, [orgId]);

  useEffect(() => {
    if (data?.organization) {
      setSelectedPlan(data.organization.subscriptionPlan || "TRIAL");
      setSelectedSubStatus(data.organization.subscriptionStatus || "TRIALING");
      setCustomMaxSeats(data.organization.maxSeats || 10);
    }
  }, [data?.organization]);

  const handleSaveSubscription = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingSubscription(true);
    try {
      const res = await superAdminUpdateOrganizationSubscriptionAction(orgId, {
        subscriptionPlan: selectedPlan,
        subscriptionStatus: selectedSubStatus as any,
        maxSeats: Number(customMaxSeats),
        trialDaysToAdd: Number(trialDaysToAdd) > 0 ? Number(trialDaysToAdd) : undefined,
      });
      if (res.success) {
        toast.success(res.message || "Subscription updated successfully!");
        setTrialDaysToAdd(0);
        await loadDetail();
      } else {
        toast.error(res.error || "Failed to update subscription.");
      }
    } catch (err: any) {
      toast.error(err.message || "Failed to save subscription.");
    } finally {
      setIsSavingSubscription(false);
    }
  };

  const loadDetail = async () => {
    setLoading(true);
    try {
      const res = await fetchSuperAdminOrganizationDetailAction(orgId);
      if (res.success && res.organization) {
        setData(res);
      } else {
        toast.error(res.error || "Failed to load organization details.");
      }
    } catch (err: any) {
      console.error(err);
      toast.error("Failed to load organization.");
    } finally {
      setLoading(false);
    }
  };

  const handleToggleStatus = async () => {
    if (!data?.organization) return;
    const nextStatus = data.organization.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
    setIsUpdatingStatus(true);
    try {
      const res = await toggleOrganizationStatusAction(orgId, nextStatus);
      if (res.success) {
        setData((prev: any) => ({
          ...prev,
          organization: { ...prev.organization, status: nextStatus },
        }));
        toast.success(`Organization status updated to ${nextStatus}.`);
      } else {
        toast.error(res.error || "Failed to update status.");
      }
    } catch {
      toast.error("Failed to update status.");
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const formatDate = (isoString: string | null) => {
    if (!isoString) return "N/A";
    try {
      const d = new Date(isoString);
      return d.toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return isoString;
    }
  };

  const roles = (user?.role || "").toLowerCase().split(",").map((r) => r.trim());
  const isSuperAdmin = roles.some((r) => r.includes("super_admin") || r.includes("superadmin"));

  if (!isSuperAdmin) {
    return (
      <div className="p-8 text-center bg-card rounded-2xl border border-border">
        <AlertTriangle className="w-10 h-10 text-amber-500 mx-auto mb-3" />
        <h2 className="text-lg font-bold">Access Restricted</h2>
        <p className="text-sm text-muted mt-1">
          Only Super Administrators can access organization drill-downs.
        </p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="py-24 flex flex-col items-center justify-center gap-3 text-muted">
        <Loader2 className="w-8 h-8 animate-spin text-purple-600" />
        <p className="text-xs">Loading organization intelligence...</p>
      </div>
    );
  }

  if (!data?.organization) {
    return (
      <div className="p-8 text-center bg-card rounded-2xl border border-border">
        <XCircle className="w-10 h-10 text-red-500 mx-auto mb-3" />
        <h2 className="text-lg font-bold">Organization Not Found</h2>
        <p className="text-sm text-muted mt-1">
          The requested workspace does not exist or has been removed.
        </p>
        <Link
          href="/superadmin/organizations"
          className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-purple-600 text-white rounded-xl text-xs font-semibold"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Organizations
        </Link>
      </div>
    );
  }

  const org = data.organization;
  const protocol = typeof window !== "undefined" ? window.location.protocol : "http:";
  const subdomainUrl = `${protocol}//${org.slug}.${rootDomain}`;

  const tabs: { key: TabKey; label: string; count: number; icon: React.ElementType }[] = [
    { key: "admins", label: "Admins", count: data.admins.length, icon: ShieldCheck },
    { key: "teamleads", label: "Team Leads", count: data.teamLeads.length, icon: UserCheck },
    { key: "employees", label: "Employees", count: data.employees.length, icon: Users },
    { key: "clients", label: "Clients", count: data.clients.length, icon: Briefcase },
    { key: "projects", label: "Projects & Tasks", count: data.projects.length, icon: FolderKanban },
    { key: "timesheets", label: "Timesheets", count: data.timesheets.length, icon: Clock4 },
    { key: "subscription", label: "Subscription & Limits", count: 1, icon: Sparkles },
  ];

  return (
    <div className="space-y-6">
      {/* Top Breadcrumb */}
      <div>
        <Link
          href="/superadmin/organizations"
          className="inline-flex items-center gap-1.5 text-xs text-muted hover:text-foreground transition-colors font-medium"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Organizations Directory</span>
        </Link>
      </div>

      {/* Organization Dossier Header */}
      <div className="rounded-2xl border border-border bg-card p-6 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-purple-500/10 border border-purple-500/20 text-purple-600 font-bold uppercase text-xl shadow-xs">
              {org.logoUrl ? (
                <img
                  src={org.logoUrl}
                  alt={org.name}
                  className="h-full w-full object-cover rounded-2xl"
                />
              ) : (
                org.name.slice(0, 2)
              )}
            </div>

            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl font-bold tracking-tight text-foreground">
                  {org.name}
                </h1>

                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                    org.status === "ACTIVE"
                      ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30"
                      : "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/30"
                  }`}
                >
                  {org.status === "ACTIVE" ? (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  ) : (
                    <XCircle className="w-3.5 h-3.5" />
                  )}
                  {org.status}
                </span>

                {org.microsoftTenantId ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-sky-500/10 text-sky-600 dark:text-sky-400 border border-sky-500/30">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Microsoft SSO Connected
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-zinc-500/10 text-zinc-500 border border-zinc-500/20">
                    <KeyRound className="w-3.5 h-3.5" />
                    Local Authentication
                  </span>
                )}
              </div>

              {/* Subdomain URL & Tenant Metadata */}
              <div className="flex flex-wrap items-center gap-4 text-xs text-muted pt-1">
                <a
                  href={subdomainUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-mono text-purple-600 dark:text-purple-400 hover:underline font-medium"
                >
                  <span>{org.slug}.{rootDomain}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>

                {org.domain && (
                  <span className="inline-flex items-center gap-1 font-mono">
                    domain: {org.domain}
                  </span>
                )}

                <span className="inline-flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-muted" />
                  Created: {formatDate(org.createdAt)}
                </span>
              </div>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="flex items-center gap-2.5 shrink-0">
            <a
              href={subdomainUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-xl border border-border bg-background text-foreground hover:bg-card-subtle transition-colors shadow-xs"
            >
              <ExternalLink className="w-3.5 h-3.5 text-muted" />
              <span>Open Tenant Workspace</span>
            </a>

            <button
              type="button"
              disabled={isUpdatingStatus}
              onClick={handleToggleStatus}
              className={`px-4 py-2 text-xs font-semibold rounded-xl border transition-all shadow-xs cursor-pointer ${
                org.status === "ACTIVE"
                  ? "border-amber-500/30 text-amber-600 bg-amber-500/10 hover:bg-amber-500/20"
                  : "border-emerald-500/30 text-emerald-600 bg-emerald-500/10 hover:bg-emerald-500/20"
              }`}
            >
              {isUpdatingStatus ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : org.status === "ACTIVE" ? (
                "Suspend Organization"
              ) : (
                "Activate Organization"
              )}
            </button>
          </div>
        </div>
      </div>

      {/* KPI Summary Ribbon */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-border bg-card p-4 shadow-xs">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
            Total Team Roster
          </span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-foreground">
              {data.admins.length + data.teamLeads.length + data.employees.length + data.clients.length}
            </span>
            <span className="text-xs text-muted">
              ({data.admins.length} Admins • {data.employees.length} Emps)
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4 shadow-xs">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
            Active Projects
          </span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-foreground">
              {data.projects.filter((p: any) => p.status === "Active").length}
            </span>
            <span className="text-xs text-muted">
              of {data.projects.length} Total
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4 shadow-xs">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
            Tasks Tracked
          </span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-foreground">
              {data.tasks.length}
            </span>
            <span className="text-xs text-muted">
              ({data.tasks.filter((t: any) => t.status === "Completed").length} Completed)
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4 shadow-xs">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
            Tracked Hours
          </span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-emerald-500">
              {data.summary.totalHours.toFixed(1)} hrs
            </span>
            <span className="text-xs text-muted">
              ({data.summary.pendingApprovals} Pending Approvals)
            </span>
          </div>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="border-b border-border flex items-center gap-1 overflow-x-auto pb-1">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-xl transition-all cursor-pointer whitespace-nowrap ${
                isActive
                  ? "bg-purple-600 text-white shadow-xs font-bold"
                  : "text-muted hover:text-foreground hover:bg-card"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                  isActive
                    ? "bg-white/20 text-white"
                    : "bg-card-subtle text-muted"
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Tab Panels */}
      <div className="bg-card rounded-2xl border border-border overflow-hidden shadow-xs">
        {/* TAB 1: ADMINS */}
        {activeTab === "admins" && (
          <div className="p-5">
            <h3 className="text-sm font-bold text-foreground mb-4">
              Organization Administrators ({data.admins.length})
            </h3>
            {data.admins.length === 0 ? (
              <p className="text-xs text-muted">No administrators registered for this organization.</p>
            ) : (
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                {data.admins.map((adm: any) => (
                  <div
                    key={adm.id}
                    className="p-4 rounded-xl border border-border bg-background space-y-3"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-purple-500/10 text-purple-600 font-bold text-sm">
                        {adm.name.slice(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-foreground">{adm.name}</h4>
                        <span className="text-[10px] text-purple-600 dark:text-purple-400 font-semibold uppercase">
                          Organization Admin
                        </span>
                      </div>
                    </div>

                    <div className="space-y-1.5 text-[11px] text-muted">
                      <div className="flex items-center gap-2">
                        <Mail className="w-3.5 h-3.5 text-muted shrink-0" />
                        <span className="truncate">{adm.email}</span>
                      </div>
                      {adm.phone && (
                        <div className="flex items-center gap-2">
                          <Phone className="w-3.5 h-3.5 text-muted shrink-0" />
                          <span>{adm.phone}</span>
                        </div>
                      )}
                      <div className="flex items-center gap-2">
                        <Calendar className="w-3.5 h-3.5 text-muted shrink-0" />
                        <span>Registered: {formatDate(adm.createdAt)}</span>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-border flex items-center justify-between text-[10px]">
                      <span className="text-muted font-medium">Auth Provider</span>
                      <span className="font-semibold text-foreground uppercase">
                        {adm.authProvider || "LOCAL"}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: TEAM LEADS */}
        {activeTab === "teamleads" && (
          <div className="p-5">
            <h3 className="text-sm font-bold text-foreground mb-4">
              Team Leads ({data.teamLeads.length})
            </h3>
            {data.teamLeads.length === 0 ? (
              <p className="text-xs text-muted">No team leads designated in this organization.</p>
            ) : (
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                {data.teamLeads.map((tl: any) => (
                  <div
                    key={tl.id}
                    className="p-4 rounded-xl border border-border bg-background space-y-3"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-500/10 text-sky-600 font-bold text-sm">
                        {tl.name.slice(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-foreground">{tl.name}</h4>
                        <span className="text-[10px] text-sky-600 dark:text-sky-400 font-semibold uppercase">
                          {tl.department || "Team Lead"}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-1.5 text-[11px] text-muted">
                      <div className="flex items-center gap-2">
                        <Mail className="w-3.5 h-3.5 text-muted shrink-0" />
                        <span className="truncate">{tl.email}</span>
                      </div>
                      {tl.code && (
                        <div className="flex items-center gap-2 font-mono">
                          <span className="font-semibold text-foreground">Code:</span> {tl.code}
                        </div>
                      )}
                      <div className="flex items-center gap-2">
                        <Calendar className="w-3.5 h-3.5 text-muted shrink-0" />
                        <span>Added: {formatDate(tl.createdAt)}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: EMPLOYEES */}
        {activeTab === "employees" && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-border bg-card-subtle/50 text-muted uppercase text-[10px] tracking-wider font-semibold">
                  <th className="py-3 px-4">Employee</th>
                  <th className="py-3 px-4">Code</th>
                  <th className="py-3 px-4">Department</th>
                  <th className="py-3 px-4">Shift</th>
                  <th className="py-3 px-4">Hourly Rate</th>
                  <th className="py-3 px-4">Hire Date</th>
                  <th className="py-3 px-4">Created At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {data.employees.map((emp: any) => (
                  <tr key={emp.id} className="hover:bg-card-subtle/40 transition-colors">
                    <td className="py-3 px-4">
                      <div>
                        <span className="font-semibold text-foreground block">{emp.name}</span>
                        <span className="text-[11px] text-muted block">{emp.email}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px]">{emp.code || "N/A"}</td>
                    <td className="py-3 px-4">{emp.department || "General"}</td>
                    <td className="py-3 px-4 capitalize">{emp.shift || "day"}</td>
                    <td className="py-3 px-4 font-medium">${emp.employeeRate || "0"}/hr</td>
                    <td className="py-3 px-4 text-muted">{emp.hireDate || "N/A"}</td>
                    <td className="py-3 px-4 text-muted font-mono text-[11px]">{formatDate(emp.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* TAB 4: CLIENTS */}
        {activeTab === "clients" && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-border bg-card-subtle/50 text-muted uppercase text-[10px] tracking-wider font-semibold">
                  <th className="py-3 px-4">Client Name</th>
                  <th className="py-3 px-4">Nickname</th>
                  <th className="py-3 px-4">Email</th>
                  <th className="py-3 px-4">Phone</th>
                  <th className="py-3 px-4">Location</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Created Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {data.clients.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-muted">
                      No clients registered under this workspace.
                    </td>
                  </tr>
                ) : (
                  data.clients.map((c: any) => (
                    <tr key={c.id} className="hover:bg-card-subtle/40 transition-colors">
                      <td className="py-3 px-4 font-semibold text-foreground">{c.name}</td>
                      <td className="py-3 px-4 text-muted">{c.nickname || "—"}</td>
                      <td className="py-3 px-4">{c.email || "—"}</td>
                      <td className="py-3 px-4 font-mono">{c.contactNumber || "—"}</td>
                      <td className="py-3 px-4 text-muted">{[c.city, c.country].filter(Boolean).join(", ") || "—"}</td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/10 text-emerald-600">
                          {c.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-muted font-mono">{formatDate(c.createdAt)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* TAB 5: PROJECTS & TASKS */}
        {activeTab === "projects" && (
          <div className="p-5 space-y-6">
            <div>
              <h3 className="text-sm font-bold text-foreground mb-3">
                Workspace Projects ({data.projects.length})
              </h3>
              <div className="overflow-x-auto border border-border rounded-xl">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-border bg-card-subtle/50 text-muted uppercase text-[10px] tracking-wider font-semibold">
                      <th className="py-3 px-4">Project</th>
                      <th className="py-3 px-4">Code</th>
                      <th className="py-3 px-4">Client</th>
                      <th className="py-3 px-4">Team</th>
                      <th className="py-3 px-4">Hours Logged</th>
                      <th className="py-3 px-4">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {data.projects.map((p: any) => (
                      <tr key={p.id} className="hover:bg-card-subtle/40 transition-colors">
                        <td className="py-3 px-4 font-semibold text-foreground">{p.name}</td>
                        <td className="py-3 px-4 font-mono text-[11px]">{p.code}</td>
                        <td className="py-3 px-4">{p.clientName}</td>
                        <td className="py-3 px-4 text-muted max-w-xs truncate">{p.teamMemberNames || "—"}</td>
                        <td className="py-3 px-4 font-semibold text-emerald-500">{p.totalHours.toFixed(1)} hrs</td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-500/10 text-blue-600">
                            {p.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div>
              <h3 className="text-sm font-bold text-foreground mb-3">
                Live Tasks Breakdown ({data.tasks.length})
              </h3>
              <div className="overflow-x-auto border border-border rounded-xl">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-border bg-card-subtle/50 text-muted uppercase text-[10px] tracking-wider font-semibold">
                      <th className="py-3 px-4">Task Name</th>
                      <th className="py-3 px-4">Project</th>
                      <th className="py-3 px-4">Assignees</th>
                      <th className="py-3 px-4">Priority</th>
                      <th className="py-3 px-4">Worked Hours</th>
                      <th className="py-3 px-4">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {data.tasks.map((t: any) => (
                      <tr key={t.id} className="hover:bg-card-subtle/40 transition-colors">
                        <td className="py-3 px-4 font-medium text-foreground">{t.name}</td>
                        <td className="py-3 px-4 text-muted">{t.projectName}</td>
                        <td className="py-3 px-4 text-muted">{t.assigneeNames || "Unassigned"}</td>
                        <td className="py-3 px-4">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                            t.priority === "High" ? "bg-red-500/10 text-red-500" : "bg-zinc-500/10 text-zinc-500"
                          }`}>
                            {t.priority}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-mono font-medium">{t.workedHours} hrs</td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-zinc-500/10 text-zinc-600 dark:text-zinc-400">
                            {t.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 6: TIMESHEETS */}
        {activeTab === "timesheets" && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-border bg-card-subtle/50 text-muted uppercase text-[10px] tracking-wider font-semibold">
                  <th className="py-3 px-4">Employee</th>
                  <th className="py-3 px-4">Week Start</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Rejection Reason</th>
                  <th className="py-3 px-4">Submission Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {data.timesheets.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-muted">
                      No timesheets submitted under this workspace yet.
                    </td>
                  </tr>
                ) : (
                  data.timesheets.map((ts: any) => (
                    <tr key={ts.id} className="hover:bg-card-subtle/40 transition-colors">
                      <td className="py-3 px-4">
                        <div>
                          <span className="font-semibold text-foreground block">{ts.employeeName}</span>
                          <span className="text-[11px] text-muted block">{ts.employeeEmail}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono">{ts.weekStart}</td>
                      <td className="py-3 px-4">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                          ts.status === "Approved" || ts.status === "Approved by Admin"
                            ? "bg-emerald-500/10 text-emerald-600"
                            : ts.status === "Submitted"
                            ? "bg-amber-500/10 text-amber-600"
                            : "bg-red-500/10 text-red-600"
                        }`}>
                          {ts.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-muted italic">{ts.rejectionComment || "—"}</td>
                      <td className="py-3 px-4 text-muted font-mono">{formatDate(ts.createdAt)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* TAB 7: SUBSCRIPTION & LIMITS (SUPER ADMIN CONTROLS) */}
        {activeTab === "subscription" && (
          <div className="p-6 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-border">
              <div>
                <h3 className="text-base font-bold text-foreground flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-purple-500" />
                  <span>SaaS Subscription & Tenant Seat Allocation</span>
                </h3>
                <p className="text-xs text-muted mt-0.5">
                  Super-Admin controls to assign tiers, adjust seat caps, extend trials, or reactivate workspace.
                </p>
              </div>

              <span
                className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
                  org.subscriptionStatus === "ACTIVE"
                    ? "bg-emerald-500/10 text-emerald-600 border border-emerald-500/30"
                    : org.subscriptionStatus === "TRIALING"
                    ? "bg-blue-500/10 text-blue-600 border border-blue-500/30"
                    : "bg-red-500/10 text-red-600 border border-red-500/30"
                }`}
              >
                {org.subscriptionStatus || "ACTIVE"}
              </span>
            </div>

            {/* Current Metrics Overview */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl border border-border bg-background space-y-1">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                  Current Assigned Tier
                </span>
                <p className="text-lg font-bold text-foreground">
                  {SUBSCRIPTION_PLANS[org.subscriptionPlan as SubscriptionPlanId]?.name || org.subscriptionPlan || "14-Day Trial"}
                </p>
                <span className="text-xs text-muted block">
                  {SUBSCRIPTION_PLANS[org.subscriptionPlan as SubscriptionPlanId]?.priceDisplay || "$0.00"}
                </span>
              </div>

              <div className="p-4 rounded-xl border border-border bg-background space-y-1">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                  Seat Utilization
                </span>
                <p className="text-lg font-bold text-foreground">
                  {data.admins.length + data.teamLeads.length + data.employees.length + data.clients.length} / {org.maxSeats >= 999999 ? "Unlimited" : `${org.maxSeats} seats`}
                </p>
                <span className="text-xs text-muted block">
                  {SUBSCRIPTION_PLANS[org.subscriptionPlan as SubscriptionPlanId]?.seatDisplay || "Custom Allocation"}
                </span>
              </div>

              <div className="p-4 rounded-xl border border-border bg-background space-y-1">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                  Trial Window / Expiry
                </span>
                <p className="text-lg font-bold text-foreground">
                  {org.trialEndsAt ? new Date(org.trialEndsAt).toLocaleDateString() : "No Trial Expiry"}
                </p>
                <span className="text-xs text-muted block font-mono">
                  {org.lastTrialNotificationDay ? `Last milestone: Day ${org.lastTrialNotificationDay}` : "No notifications triggered"}
                </span>
              </div>
            </div>

            {/* Edit Subscription Form */}
            <form onSubmit={handleSaveSubscription} className="p-5 rounded-2xl border border-border bg-background space-y-5">
              <h4 className="text-sm font-bold text-foreground">Modify Subscription & Limits</h4>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Plan Selector */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">
                    Subscription Tier
                  </label>
                  <select
                    value={selectedPlan}
                    onChange={(e) => {
                      const val = e.target.value as SubscriptionPlanId;
                      setSelectedPlan(val);
                      if (val === "FREE") setCustomMaxSeats(3);
                      else if (val === "STANDARD") setCustomMaxSeats(50);
                      else if (val === "UNLIMITED") setCustomMaxSeats(999999);
                    }}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-border bg-card text-foreground"
                  >
                    <option value="TRIAL">14-Day Free Trial (Testing Full Access)</option>
                    <option value="FREE">Starter Free (3 Seats - $0/mo)</option>
                    <option value="STANDARD">Growth Plan (50 Seats - $3.99/mo)</option>
                    <option value="UNLIMITED">Enterprise Unlimited (Unlimited - $11.99/mo)</option>
                  </select>
                </div>

                {/* Status Selector */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">
                    Workspace Status
                  </label>
                  <select
                    value={selectedSubStatus}
                    onChange={(e) => setSelectedSubStatus(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-border bg-card text-foreground"
                  >
                    <option value="ACTIVE">ACTIVE (Normal Workspace Operation)</option>
                    <option value="TRIALING">TRIALING (In 14-Day Free Trial)</option>
                    <option value="EXPIRED">EXPIRED (Deactivated / Lockscreen)</option>
                    <option value="CANCELLED">CANCELLED (Suspended)</option>
                  </select>
                </div>

                {/* Seat Limit Input */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">
                    Custom Seat Cap (Team Members)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="999999"
                    value={customMaxSeats}
                    onChange={(e) => setCustomMaxSeats(parseInt(e.target.value, 10) || 1)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-border bg-card text-foreground"
                  />
                  <span className="text-[10px] text-muted block">
                    Use 999999 for unlimited team seats.
                  </span>
                </div>

                {/* Extend Trial */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">
                    Extend Trial By (Days)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="365"
                    value={trialDaysToAdd}
                    onChange={(e) => setTrialDaysToAdd(parseInt(e.target.value, 10) || 0)}
                    placeholder="0"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-border bg-card text-foreground"
                  />
                  <span className="text-[10px] text-muted block">
                    Enter days to add to current trial expiration date.
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
                <button
                  type="submit"
                  disabled={isSavingSubscription}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-purple-600 hover:bg-purple-700 text-white transition-all shadow-xs disabled:opacity-75 cursor-pointer"
                >
                  {isSavingSubscription ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Save Subscription Changes</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
