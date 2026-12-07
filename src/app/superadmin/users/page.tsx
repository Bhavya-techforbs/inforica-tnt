"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import {
  Users,
  Search,
  Filter,
  RefreshCw,
  Building2,
  ShieldCheck,
  UserCheck,
  Briefcase,
  Crown,
  KeyRound,
  Mail,
  Phone,
  Calendar,
  Loader2,
  ExternalLink,
  MapPin,
} from "lucide-react";
import { toast } from "react-hot-toast";
import {
  fetchSuperAdminUsersAction,
  type SuperAdminUserItem,
} from "@/app/actions";
import { useUser } from "@/components/UserProvider";

export default function SuperAdminUsersPage() {
  const { user } = useUser();
  const [loading, setLoading] = useState(true);
  const [users, setUsers] = useState<SuperAdminUserItem[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("ALL");
  const [orgFilter, setOrgFilter] = useState<string>("ALL");
  const [authFilter, setAuthFilter] = useState<string>("ALL");

  useEffect(() => {
    loadUsers();
  }, []);

  const loadUsers = async () => {
    setLoading(true);
    try {
      const res = await fetchSuperAdminUsersAction();
      if (res.success && res.users) {
        setUsers(res.users);
      } else {
        toast.error(res.error || "Failed to load platform users.");
      }
    } catch (err: any) {
      console.error(err);
      toast.error("Failed to load platform users.");
    } finally {
      setLoading(false);
    }
  };

  // Extract unique organizations for dropdown filter
  const organizationsList = useMemo(() => {
    const orgMap = new Map<string, string>();
    for (const u of users) {
      if (u.organization) {
        orgMap.set(u.organization.id, u.organization.name);
      }
    }
    return Array.from(orgMap.entries()).map(([id, name]) => ({ id, name }));
  }, [users]);

  // Filtered users
  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      const q = searchQuery.toLowerCase();
      const matchesSearch =
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.phone || "").toLowerCase().includes(q) ||
        (u.department || "").toLowerCase().includes(q) ||
        (u.organization?.name || "").toLowerCase().includes(q);

      const uRole = (u.role || "").toLowerCase();
      let matchesRole = true;
      if (roleFilter !== "ALL") {
        if (roleFilter === "super_admin") {
          matchesRole = uRole.includes("super_admin") || uRole.includes("superadmin");
        } else if (roleFilter === "admin") {
          matchesRole =
            (uRole.includes("admin") || uRole.includes("superadmin")) &&
            !uRole.includes("super_admin");
        } else if (roleFilter === "teamlead") {
          matchesRole = uRole.includes("teamlead");
        } else if (roleFilter === "employee") {
          matchesRole = uRole.includes("employee");
        } else if (roleFilter === "client") {
          matchesRole = uRole.includes("client");
        }
      }

      let matchesOrg = true;
      if (orgFilter === "GLOBAL") {
        matchesOrg = !u.organization;
      } else if (orgFilter !== "ALL") {
        matchesOrg = u.organization?.id === orgFilter;
      }

      let matchesAuth = true;
      if (authFilter !== "ALL") {
        matchesAuth = (u.authProvider || "LOCAL").toUpperCase() === authFilter;
      }

      return matchesSearch && matchesRole && matchesOrg && matchesAuth;
    });
  }, [users, searchQuery, roleFilter, orgFilter, authFilter]);

  // Counts summary
  const summaryCounts = useMemo(() => {
    let superAdmins = 0;
    let admins = 0;
    let teamLeads = 0;
    let employees = 0;
    let clients = 0;

    for (const u of users) {
      const r = (u.role || "").toLowerCase();
      if (r.includes("super_admin") || r.includes("superadmin")) superAdmins++;
      else if (r.includes("admin")) admins++;
      else if (r.includes("teamlead")) teamLeads++;
      else if (r.includes("client")) clients++;
      else employees++;
    }

    return { total: users.length, superAdmins, admins, teamLeads, employees, clients };
  }, [users]);

  const formatDate = (isoString: string) => {
    try {
      const d = new Date(isoString);
      return d.toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
      });
    } catch {
      return isoString;
    }
  };

  const getRoleBadge = (role: string) => {
    const r = (role || "").toLowerCase();
    if (r.includes("super_admin") || r.includes("superadmin")) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#fdc52d]/15 text-[#fdc52d] border border-[#fdc52d]/30 uppercase tracking-wider">
          <Crown className="w-3 h-3 text-amber-500" />
          <span>Super Admin</span>
        </span>
      );
    }
    if (r.includes("admin")) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
          <ShieldCheck className="w-3 h-3" />
          <span>Tenant Admin</span>
        </span>
      );
    }
    if (r.includes("teamlead")) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-sky-500/10 text-sky-600 dark:text-sky-400 border border-sky-500/20">
          <UserCheck className="w-3 h-3" />
          <span>Team Lead</span>
        </span>
      );
    }
    if (r.includes("client")) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
          <Briefcase className="w-3 h-3" />
          <span>Client</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-medium bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
        <Users className="w-3 h-3" />
        <span>Employee</span>
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-500/10 text-blue-500 border border-blue-500/20 shadow-xs">
            <Users className="h-6 w-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight text-foreground">
                Platform Users Directory
              </h1>
              <span className="text-[10px] text-[#fdc52d] px-2 py-0.5 rounded-full bg-[#fdc52d]/15 border border-[#fdc52d]/30 font-bold uppercase tracking-wider">
                Super Admin
              </span>
            </div>
            <p className="text-xs text-muted mt-0.5">
              Comprehensive registry of all administrators, team leads, employees, and clients across workspaces.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={loadUsers}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-xl border border-border bg-card text-foreground hover:bg-card-subtle transition-colors shadow-xs cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh Users</span>
          </button>
        </div>
      </div>

      {/* Summary Stats Ribbon */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="rounded-xl border border-border bg-card p-3 shadow-xs">
          <span className="text-[10px] font-semibold uppercase text-muted">Total Users</span>
          <div className="text-xl font-bold text-foreground mt-1">{summaryCounts.total}</div>
        </div>
        <div className="rounded-xl border border-border bg-card p-3 shadow-xs">
          <span className="text-[10px] font-semibold uppercase text-[#fdc52d]">Super Admins</span>
          <div className="text-xl font-bold text-foreground mt-1">{summaryCounts.superAdmins}</div>
        </div>
        <div className="rounded-xl border border-border bg-card p-3 shadow-xs">
          <span className="text-[10px] font-semibold uppercase text-blue-500">Tenant Admins</span>
          <div className="text-xl font-bold text-foreground mt-1">{summaryCounts.admins}</div>
        </div>
        <div className="rounded-xl border border-border bg-card p-3 shadow-xs">
          <span className="text-[10px] font-semibold uppercase text-sky-500">Team Leads</span>
          <div className="text-xl font-bold text-foreground mt-1">{summaryCounts.teamLeads}</div>
        </div>
        <div className="rounded-xl border border-border bg-card p-3 shadow-xs">
          <span className="text-[10px] font-semibold uppercase text-emerald-500">Employees</span>
          <div className="text-xl font-bold text-foreground mt-1">{summaryCounts.employees}</div>
        </div>
        <div className="rounded-xl border border-border bg-card p-3 shadow-xs">
          <span className="text-[10px] font-semibold uppercase text-amber-500">Clients</span>
          <div className="text-xl font-bold text-foreground mt-1">{summaryCounts.clients}</div>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 bg-card border border-border p-3.5 rounded-2xl shadow-xs">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted" />
          <input
            type="text"
            placeholder="Search by name, email, phone, department, or organization..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 text-xs rounded-xl border border-border bg-background text-foreground placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 transition-all"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Role Filter */}
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="px-3 py-2 text-xs rounded-xl border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-blue-500/40 cursor-pointer"
          >
            <option value="ALL">All Roles</option>
            <option value="super_admin">Super Admins</option>
            <option value="admin">Tenant Admins</option>
            <option value="teamlead">Team Leads</option>
            <option value="employee">Employees</option>
            <option value="client">Clients</option>
          </select>

          {/* Organization Filter */}
          <select
            value={orgFilter}
            onChange={(e) => setOrgFilter(e.target.value)}
            className="px-3 py-2 text-xs rounded-xl border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-blue-500/40 cursor-pointer max-w-[200px]"
          >
            <option value="ALL">All Organizations</option>
            <option value="GLOBAL">Global (Super Admin / No Org)</option>
            {organizationsList.map((org) => (
              <option key={org.id} value={org.id}>
                {org.name}
              </option>
            ))}
          </select>

          {/* Auth Provider Filter */}
          <select
            value={authFilter}
            onChange={(e) => setAuthFilter(e.target.value)}
            className="px-3 py-2 text-xs rounded-xl border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-blue-500/40 cursor-pointer"
          >
            <option value="ALL">All Auth Providers</option>
            <option value="LOCAL">Local Password</option>
            <option value="MICROSOFT">Microsoft SSO</option>
            <option value="GOOGLE">Google SSO</option>
          </select>
        </div>
      </div>

      {/* Main Users Table */}
      <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-xs">
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center gap-3 text-muted">
            <Loader2 className="w-8 h-8 animate-spin text-emerald-500" />
            <p className="text-xs">Loading platform users...</p>
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="py-16 text-center text-muted">
            <Users className="w-12 h-12 mx-auto mb-2.5 opacity-30" />
            <h3 className="text-sm font-semibold text-foreground">No users found</h3>
            <p className="text-xs mt-1">
              {searchQuery || roleFilter !== "ALL" || orgFilter !== "ALL" || authFilter !== "ALL"
                ? "Try adjusting your search query or filter options."
                : "No users exist in the platform directory."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-border bg-card-subtle/50 text-muted uppercase text-[10px] tracking-wider font-semibold">
                  <th className="py-3.5 px-4">User</th>
                  <th className="py-3.5 px-4">Role</th>
                  <th className="py-3.5 px-4">Organization Workspace</th>
                  <th className="py-3.5 px-4">Department / Location</th>
                  <th className="py-3.5 px-4">Auth Provider</th>
                  <th className="py-3.5 px-4">Contact Phone</th>
                  <th className="py-3.5 px-4">Registered Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredUsers.map((u) => {
                  return (
                    <tr key={u.id} className="hover:bg-card-subtle/40 transition-colors">
                      {/* User Name & Email */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-600 font-bold uppercase text-xs">
                            {u.firstName?.[0] || u.name?.[0] || "U"}
                          </div>
                          <div>
                            <span className="font-semibold text-foreground block">
                              {u.name}
                            </span>
                            <span className="text-[11px] text-muted block">{u.email}</span>
                          </div>
                        </div>
                      </td>

                      {/* Role Badge */}
                      <td className="py-3.5 px-4">{getRoleBadge(u.role)}</td>

                      {/* Organization */}
                      <td className="py-3.5 px-4">
                        {u.organization ? (
                          <Link
                            href={`/superadmin/organizations/${u.organization.id}`}
                            className="inline-flex items-center gap-1.5 font-medium text-foreground hover:text-blue-500 transition-colors"
                          >
                            <Building2 className="w-3.5 h-3.5 text-muted shrink-0" />
                            <span>{u.organization.name}</span>
                            <span className="font-mono text-[10px] text-muted">
                              ({u.organization.slug})
                            </span>
                          </Link>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                            Global Master Control
                          </span>
                        )}
                      </td>

                      {/* Department / Location */}
                      <td className="py-3.5 px-4 text-muted">
                        <div>
                          <span className="text-foreground block">{u.department || "General"}</span>
                          {u.location && (
                            <span className="text-[10px] text-muted block flex items-center gap-1">
                              <MapPin className="w-2.5 h-2.5" />
                              {u.location}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Auth Provider */}
                      <td className="py-3.5 px-4">
                        {u.authProvider === "MICROSOFT" ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-sky-500/10 text-sky-600 dark:text-sky-400 border border-sky-500/20">
                            <ShieldCheck className="w-3 h-3" />
                            Microsoft SSO
                          </span>
                        ) : u.authProvider === "GOOGLE" ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                            Google SSO
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-zinc-500/10 text-zinc-600 dark:text-zinc-400 border border-zinc-500/20">
                            <KeyRound className="w-3 h-3" />
                            Local Auth
                          </span>
                        )}
                      </td>

                      {/* Phone */}
                      <td className="py-3.5 px-4 font-mono text-[11px] text-muted">
                        {u.phone || "—"}
                      </td>

                      {/* Created Date */}
                      <td className="py-3.5 px-4 font-mono text-[11px] text-muted">
                        {formatDate(u.createdAt)}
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
