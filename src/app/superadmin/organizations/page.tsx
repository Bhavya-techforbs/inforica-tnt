"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Building2,
  Users,
  FolderKanban,
  ExternalLink,
  Search,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Loader2,
  Clock,
  ArrowUpRight,
  Filter,
  RefreshCw,
  Sparkles,
  KeyRound,
  Crown,
} from "lucide-react";
import { toast } from "react-hot-toast";
import {
  fetchSuperAdminOrganizationsAction,
  toggleOrganizationStatusAction,
  type SuperAdminOrgSummary,
} from "@/app/actions";
import { useUser } from "@/components/UserProvider";

export default function SuperAdminOrganizationsPage() {
  const router = useRouter();
  const { user } = useUser();

  const [loading, setLoading] = useState(true);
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

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "SUSPENDED">("ALL");
  const [ssoFilter, setSsoFilter] = useState<"ALL" | "SSO" | "LOCAL">("ALL");
  const [updatingOrgId, setUpdatingOrgId] = useState<string | null>(null);

  // Compute Root Domain suffix for display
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
      const res = await fetchSuperAdminOrganizationsAction();
      if (res.success && res.organizations) {
        setOrganizations(res.organizations);
        if (res.metrics) setMetrics(res.metrics);
      } else {
        toast.error(res.error || "Failed to load organizations.");
      }
    } catch (err: any) {
      console.error(err);
      toast.error("Failed to load organizations.");
    } finally {
      setLoading(false);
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

  const filteredOrgs = useMemo(() => {
    return organizations.filter((org) => {
      const matchesSearch =
        org.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        org.slug.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (org.primaryAdmin?.name || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
        (org.primaryAdmin?.email || "").toLowerCase().includes(searchQuery.toLowerCase());

      const matchesStatus =
        statusFilter === "ALL" || org.status === statusFilter;

      const matchesSSO =
        ssoFilter === "ALL" ||
        (ssoFilter === "SSO" && !!org.microsoftTenantId) ||
        (ssoFilter === "LOCAL" && !org.microsoftTenantId);

      return matchesSearch && matchesStatus && matchesSSO;
    });
  }, [organizations, searchQuery, statusFilter, ssoFilter]);

  const formatDate = (isoString: string) => {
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
          Only Super Administrators can access the Organizations Control Plane.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-500/10 text-blue-500 border border-blue-500/20 shadow-xs">
            <Building2 className="h-6 w-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight text-foreground">
                Organizations Control Plane
              </h1>
              <span className="text-[10px] text-[#fdc52d] px-2 py-0.5 rounded-full bg-[#fdc52d]/15 border border-[#fdc52d]/30 font-bold uppercase tracking-wider">
                Super Admin
              </span>
            </div>
            <p className="text-xs text-muted mt-0.5">
              Global directory of registered organizations, creator admins, operational pulses, and workspace health.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-xl border border-border bg-card text-foreground hover:bg-card-subtle transition-colors shadow-xs cursor-pointer"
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

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Orgs */}
        <div className="rounded-2xl border border-border bg-card p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted">
              Total Organizations
            </span>
            <Building2 className="h-4 w-4 text-blue-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold tracking-tight text-foreground">
              {metrics.totalOrgs}
            </span>
            <span className="text-xs text-emerald-500 font-medium">
              {metrics.activeOrgs} Active
            </span>
          </div>
        </div>

        {/* Total Users */}
        <div className="rounded-2xl border border-border bg-card p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted">
              Total Users Across Orgs
            </span>
            <Users className="h-4 w-4 text-emerald-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold tracking-tight text-foreground">
              {metrics.totalUsers}
            </span>
            <span className="text-xs text-muted font-medium">
              ({metrics.totalAdmins} Admins)
            </span>
          </div>
        </div>

        {/* Total Projects & Tasks */}
        <div className="rounded-2xl border border-border bg-card p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted">
              Projects & Tasks
            </span>
            <FolderKanban className="h-4 w-4 text-amber-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold tracking-tight text-foreground">
              {metrics.totalProjects}
            </span>
            <span className="text-xs text-muted font-medium">
              Projects / {metrics.totalTasks} Tasks
            </span>
          </div>
        </div>

        {/* SSO Enabled */}
        <div className="rounded-2xl border border-border bg-card p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted">
              Microsoft SSO
            </span>
            <ShieldCheck className="h-4 w-4 text-sky-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold tracking-tight text-foreground">
              {metrics.orgsWithSSO}
            </span>
            <span className="text-xs text-muted font-medium">
              Tenants Enabled
            </span>
          </div>
        </div>
      </div>

      {/* Filters and Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-card border border-border p-3.5 rounded-2xl shadow-xs">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted" />
          <input
            type="text"
            placeholder="Search by organization name, slug, or admin email..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 text-xs rounded-xl border border-border bg-background text-foreground placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 transition-all"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
          {/* Status Filter */}
          <div className="flex items-center bg-background rounded-xl p-0.5 border border-border">
            {(["ALL", "ACTIVE", "SUSPENDED"] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 text-[11px] font-medium rounded-lg transition-colors cursor-pointer ${
                  statusFilter === st
                    ? "bg-blue-600 text-white font-semibold shadow-xs"
                    : "text-muted hover:text-foreground"
                }`}
              >
                {st === "ALL" ? "All Status" : st}
              </button>
            ))}
          </div>

          {/* SSO Filter */}
          <div className="flex items-center bg-background rounded-xl p-0.5 border border-border">
            {(["ALL", "SSO", "LOCAL"] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSsoFilter(s)}
                className={`px-3 py-1.5 text-[11px] font-medium rounded-lg transition-colors cursor-pointer ${
                  ssoFilter === s
                    ? "bg-blue-600 text-white font-semibold shadow-xs"
                    : "text-muted hover:text-foreground"
                }`}
              >
                {s === "ALL" ? "All Auth" : s === "SSO" ? "MS SSO" : "Local"}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Organizations Table */}
      <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-xs">
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center gap-3 text-muted">
            <Loader2 className="w-8 h-8 animate-spin text-emerald-500" />
            <p className="text-xs">Loading registered organizations...</p>
          </div>
        ) : filteredOrgs.length === 0 ? (
          <div className="py-16 text-center text-muted">
            <Building2 className="w-12 h-12 mx-auto mb-2.5 opacity-30" />
            <h3 className="text-sm font-semibold text-foreground">No organizations found</h3>
            <p className="text-xs mt-1">
              {searchQuery
                ? "Try adjusting your search query or filter options."
                : "No organizations have been registered yet."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-border bg-card-subtle/50 text-muted uppercase text-[10px] tracking-wider font-semibold">
                  <th className="py-3.5 px-4">Organization</th>
                  <th className="py-3.5 px-4">Workspace URL</th>
                  <th className="py-3.5 px-4">Primary Admin</th>
                  <th className="py-3.5 px-4">Subscription Plan</th>
                  <th className="py-3.5 px-4">Roster Breakdown</th>
                  <th className="py-3.5 px-4">Projects / Tasks</th>
                  <th className="py-3.5 px-4">Auth / SSO</th>
                  <th className="py-3.5 px-4">Created Date</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredOrgs.map((org) => {
                  const subdomainUrl = getSubdomainUrl(org.slug);
                  const isUpdating = updatingOrgId === org.id;

                  return (
                    <tr
                      key={org.id}
                      className="hover:bg-card-subtle/40 transition-colors group"
                    >
                      {/* Organization Name & ID */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-600 font-bold uppercase text-xs">
                            {org.logoUrl ? (
                              <img
                                src={org.logoUrl}
                                alt={org.name}
                                className="h-full w-full object-cover rounded-xl"
                              />
                            ) : (
                              org.name.slice(0, 2)
                            )}
                          </div>
                          <div>
                            <Link
                              href={`/superadmin/organizations/${org.id}`}
                              className="font-semibold text-foreground hover:text-blue-500 transition-colors flex items-center gap-1.5"
                            >
                              <span>{org.name}</span>
                              <ArrowUpRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity" />
                            </Link>
                            <span className="text-[10px] text-muted font-mono block">
                              slug: {org.slug}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Subdomain URL */}
                      <td className="py-3.5 px-4">
                        <a
                          href={subdomainUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-mono text-[11px] text-blue-600 dark:text-blue-400 hover:underline"
                        >
                          <span>{org.slug}.{rootDomain}</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </td>

                      {/* Primary Admin */}
                      <td className="py-3.5 px-4">
                        {org.primaryAdmin ? (
                          <div>
                            <span className="font-medium text-foreground block">
                              {org.primaryAdmin.name}
                            </span>
                            <span className="text-[11px] text-muted block">
                              {org.primaryAdmin.email}
                            </span>
                            {org.primaryAdmin.phone && (
                              <span className="text-[10px] text-muted font-mono block">
                                {org.primaryAdmin.phone}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-muted italic">No Admin</span>
                        )}
                      </td>

                      {/* Subscription Plan & Seats */}
                      <td className="py-3.5 px-4">
                        <div className="space-y-1">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-semibold text-[10px] ${
                              org.subscriptionPlan === "UNLIMITED"
                                ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30"
                                : org.subscriptionPlan === "STANDARD"
                                ? "bg-blue-500/15 text-blue-600 dark:text-blue-400 border border-blue-500/30"
                                : org.subscriptionPlan === "FREE"
                                ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30"
                                : "bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30"
                            }`}
                          >
                            <Sparkles className="w-2.5 h-2.5" />
                            {org.subscriptionPlan === "UNLIMITED"
                              ? "Enterprise ($11.99)"
                              : org.subscriptionPlan === "STANDARD"
                              ? "Growth ($3.99)"
                              : org.subscriptionPlan === "FREE"
                              ? "Free ($0)"
                              : "14D Trial"}
                          </span>
                          <span className="text-[10px] text-muted block font-mono">
                            {org.counts.totalUsers} / {org.maxSeats >= 999999 ? "∞" : org.maxSeats} seats
                          </span>
                        </div>
                      </td>

                      {/* Roster Breakdown Pills */}
                      <td className="py-3.5 px-4">
                        <div className="flex flex-wrap gap-1 max-w-[200px]">
                          <span className="px-2 py-0.5 rounded-md bg-blue-500/10 text-blue-600 dark:text-blue-400 font-semibold text-[10px]">
                            {org.counts.admins} Admins
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-sky-500/10 text-sky-600 dark:text-sky-400 font-medium text-[10px]">
                            {org.counts.teamLeads} Leads
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-medium text-[10px]">
                            {org.counts.employees} Emps
                          </span>
                          {org.counts.clients > 0 && (
                            <span className="px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-600 dark:text-amber-400 font-medium text-[10px]">
                              {org.counts.clients} Clients
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Projects / Tasks */}
                      <td className="py-3.5 px-4">
                        <div className="text-muted text-[11px]">
                          <span className="font-semibold text-foreground">
                            {org.counts.projects}
                          </span>{" "}
                          Projects •{" "}
                          <span className="font-semibold text-foreground">
                            {org.counts.tasks}
                          </span>{" "}
                          Tasks
                        </div>
                      </td>

                      {/* SSO Status */}
                      <td className="py-3.5 px-4">
                        {org.microsoftTenantId ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-sky-500/10 text-sky-600 dark:text-sky-400 border border-sky-500/20">
                            <ShieldCheck className="w-3 h-3" />
                            Microsoft Entra
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-medium bg-zinc-500/10 text-zinc-600 dark:text-zinc-400 border border-zinc-500/20">
                            <KeyRound className="w-3 h-3" />
                            Local Auth
                          </span>
                        )}
                      </td>

                      {/* Created Date */}
                      <td className="py-3.5 px-4 text-muted font-mono text-[11px]">
                        <div className="flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-muted shrink-0" />
                          <span>{formatDate(org.createdAt)}</span>
                        </div>
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-semibold ${
                            org.status === "ACTIVE"
                              ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30"
                              : "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/30"
                          }`}
                        >
                          {org.status === "ACTIVE" ? (
                            <CheckCircle2 className="w-3 h-3" />
                          ) : (
                            <XCircle className="w-3 h-3" />
                          )}
                          {org.status}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Link
                            href={`/superadmin/organizations/${org.id}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-blue-600/10 text-blue-600 hover:bg-blue-600 hover:text-white transition-colors"
                          >
                            <span>Drill Down</span>
                            <ArrowUpRight className="w-3 h-3" />
                          </Link>

                          <button
                            type="button"
                            disabled={isUpdating}
                            onClick={() => handleToggleStatus(org.id, org.status)}
                            title={
                              org.status === "ACTIVE"
                                ? "Suspend organization access"
                                : "Reactivate organization access"
                            }
                            className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                              org.status === "ACTIVE"
                                ? "border-amber-500/30 text-amber-600 hover:bg-amber-500/10"
                                : "border-emerald-500/30 text-emerald-600 hover:bg-emerald-500/10"
                            }`}
                          >
                            {isUpdating ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : org.status === "ACTIVE" ? (
                              "Suspend"
                            ) : (
                              "Activate"
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
