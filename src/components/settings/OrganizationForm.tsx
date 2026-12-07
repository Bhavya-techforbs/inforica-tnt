"use client";

import { useEffect, useState } from "react";
import {
  getAdminOrganizationAction,
  saveAdminOrganizationAction,
  checkSlugAvailabilityAction,
  sendTeamInviteAction,
  fetchDepartmentsAction,
  fetchEmployeesAction,
} from "@/app/actions";
import {
  Building2,
  Globe,
  CheckCircle2,
  XCircle,
  Loader2,
  Copy,
  Check,
  ExternalLink,
  ShieldCheck,
  Sparkles,
  UserPlus,
  Users,
  Mail,
  Send,
} from "lucide-react";
import toast from "react-hot-toast";

export default function OrganizationForm() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [org, setOrg] = useState<any>(null);

  // Form Fields
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [domain, setDomain] = useState("");

  // Subdomain validation
  const [slugStatus, setSlugStatus] = useState<"idle" | "checking" | "available" | "taken">("idle");
  const [slugMessage, setSlugMessage] = useState("");
  const [hasCopied, setHasCopied] = useState(false);

  // Team Invite State
  const [inviteEmails, setInviteEmails] = useState("");
  const [inviteRole, setInviteRole] = useState("employee");
  const [inviteDepartmentId, setInviteDepartmentId] = useState("");
  const [departments, setDepartments] = useState<any[]>([]);
  const [teamMembers, setTeamMembers] = useState<any[]>([]);
  const [isInviting, setIsInviting] = useState(false);

  const loadOrg = async () => {
    try {
      setLoading(true);
      const [res, depts, emps] = await Promise.all([
        getAdminOrganizationAction(),
        fetchDepartmentsAction().catch(() => []),
        fetchEmployeesAction().catch(() => []),
      ]);

      if (res.success && res.organization) {
        setOrg(res.organization);
        setName(res.organization.name);
        setSlug(res.organization.slug);
        setDomain(res.organization.domain || "");
      }
      setDepartments(depts || []);
      setTeamMembers(emps || []);
    } catch (err: any) {
      console.error(err);
      toast.error("Failed to load organization settings");
    } finally {
      setLoading(false);
    }
  };

  const handleSendTeamInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmails.trim()) {
      toast.error("Please enter at least one email address.");
      return;
    }

    const emailList = inviteEmails
      .split(/[\n,;]+/)
      .map((e) => e.trim())
      .filter((e) => e.length > 0 && e.includes("@"));

    if (emailList.length === 0) {
      toast.error("Please enter valid email addresses.");
      return;
    }

    setIsInviting(true);
    try {
      const res = await sendTeamInviteAction({
        emails: emailList,
        role: inviteRole,
        departmentId: inviteDepartmentId ? Number(inviteDepartmentId) : undefined,
      });

      if (res.success) {
        toast.success(res.message);
        setInviteEmails("");
        const emps = await fetchEmployeesAction();
        setTeamMembers(emps || []);
      } else {
        toast.error(res.message || "Failed to send team invites.");
      }
    } catch (err: any) {
      toast.error(err.message || "An error occurred while inviting team members.");
    } finally {
      setIsInviting(false);
    }
  };

  useEffect(() => {
    loadOrg();
  }, []);

  // Compute Base URL for live preview
  const getSubdomainUrl = (candidateSlug: string) => {
    if (typeof window === "undefined") return `http://${candidateSlug || "your-org"}.localhost:3000`;
    const host = window.location.host;
    const protocol = window.location.protocol;
    const cleanSlug = candidateSlug || "your-org";

    if (host.includes("localhost")) {
      const port = window.location.port ? `:${window.location.port}` : "";
      return `${protocol}//${cleanSlug}.localhost${port}`;
    }

    const rootDomain = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "timentrace.com";
    return `${protocol}//${cleanSlug}.${rootDomain}`;
  };

  const handleSlugInput = (val: string) => {
    const cleaned = val.toLowerCase().replace(/[^a-z0-9-]/g, "");
    setSlug(cleaned);

    if (org && org.slug === cleaned) {
      setSlugStatus("available");
      setSlugMessage("Current organization subdomain");
      return;
    }

    if (cleaned.length < 3) {
      setSlugStatus("idle");
      setSlugMessage("Subdomain must be at least 3 characters.");
      return;
    }

    setSlugStatus("checking");
    checkSlugAvailabilityAction(cleaned)
      .then((res) => {
        if (res.available) {
          setSlugStatus("available");
          setSlugMessage("This subdomain is available!");
        } else {
          setSlugStatus("taken");
          setSlugMessage(res.message || "This subdomain is already taken.");
        }
      })
      .catch(() => {
        setSlugStatus("idle");
      });
  };

  const handleNameChange = (val: string) => {
    setName(val);
    if (!org && (!slug || slugStatus === "idle")) {
      const suggested = val
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]/g, "-")
        .replace(/-+/g, "-")
        .replace(/^-|-$/g, "");
      if (suggested.length >= 3) {
        handleSlugInput(suggested);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error("Organization name is required.");
      return;
    }
    if (!slug.trim() || slug.length < 3) {
      toast.error("A valid subdomain (min 3 characters) is required.");
      return;
    }
    if (slugStatus === "taken") {
      toast.error("This subdomain is already taken. Please choose another.");
      return;
    }

    setSaving(true);
    try {
      const res = await saveAdminOrganizationAction({
        name: name.trim(),
        slug: slug.trim(),
        domain: domain.trim() || undefined,
      });

      if (res.success) {
        toast.success(res.message || "Organization saved successfully!");
        setOrg(res.organization);

        // If redirectUrl is provided (e.g. newly created or subdomain updated), transition to subdomain
        if (res.redirectUrl) {
          toast.success("Redirecting to your dedicated workspace subdomain...", { duration: 3000 });
          setTimeout(() => {
            window.location.href = res.redirectUrl!;
          }, 1200);
        } else {
          loadOrg();
        }
      } else {
        toast.error(res.error || "Failed to save organization.");
      }
    } catch (err: any) {
      toast.error(err.message || "An unexpected error occurred.");
    } finally {
      setSaving(false);
    }
  };

  const handleCopyLink = () => {
    if (!slug) return;
    const url = getSubdomainUrl(slug);
    navigator.clipboard.writeText(url);
    setHasCopied(true);
    toast.success("Workspace URL copied to clipboard!");
    setTimeout(() => setHasCopied(false), 2000);
  };

  const handleConnectMicrosoft = () => {
    if (!org?.slug) {
      toast.error("Please save your organization first before connecting Microsoft SSO.");
      return;
    }
    window.location.href = `/api/auth/login/microsoft?slug=${org.slug}&returnTo=/admin/settings?tab=organization`;
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-12 space-y-3">
        <Loader2 className="w-8 h-8 text-emerald-500 animate-spin" />
        <p className="text-xs text-muted">Loading organization details...</p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      {/* Top Header / Actions Bar (Matching UI in Timelive) */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between pb-4 border-b border-border gap-4">
        <div>
          <h2 className="text-lg font-bold text-foreground">Organization Workspace</h2>
          <p className="text-xs text-muted">
            Configure your company profile, subdomain workspace, and Microsoft Single Sign-On.
          </p>
        </div>
        <button
          type="submit"
          disabled={saving || slugStatus === "taken"}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm transition-all disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
        >
          {saving ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Saving Changes...
            </>
          ) : (
            "Save Organization"
          )}
        </button>
      </div>

      {/* SECTION 1: Organization Profile */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-2">
        <div className="md:col-span-1 space-y-1">
          <h3 className="text-sm font-semibold text-foreground">Organization Profile</h3>
          <p className="text-xs text-muted leading-relaxed">
            Your primary company identity and dedicated subdomain URL used by employees and clients.
          </p>
        </div>

        <div className="md:col-span-2 space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted">Company / Organization Name *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
              placeholder="e.g. Acme Corporation"
              className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-blue-500/50"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted">Workspace Subdomain (Slug) *</label>
            <div className="relative">
              <input
                type="text"
                required
                value={slug}
                onChange={(e) => handleSlugInput(e.target.value)}
                placeholder="e.g. acme"
                className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground font-mono placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-blue-500/50"
              />
              <div className="absolute right-3 top-3">
                {slugStatus === "checking" && <Loader2 className="w-4 h-4 text-muted animate-spin" />}
                {slugStatus === "available" && <CheckCircle2 className="w-4 h-4 text-emerald-500" />}
                {slugStatus === "taken" && <XCircle className="w-4 h-4 text-red-500" />}
              </div>
            </div>

            {slugMessage && (
              <p
                className={`text-[11px] font-medium ${
                  slugStatus === "available"
                    ? "text-emerald-500"
                    : slugStatus === "taken"
                    ? "text-red-500"
                    : "text-muted"
                }`}
              >
                {slugMessage}
              </p>
            )}

            {/* Live Subdomain Preview */}
            <div className="mt-2 p-3 rounded-xl bg-background/80 border border-border/80 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2 text-muted">
                <Globe className="w-3.5 h-3.5 text-blue-500" />
                <span>Dedicated URL:</span>
                <span className="font-mono font-semibold text-foreground">{getSubdomainUrl(slug)}</span>
              </div>
              {slug && (
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="p-1 hover:bg-card rounded-md text-muted hover:text-foreground transition-colors cursor-pointer"
                  title="Copy workspace URL"
                >
                  {hasCopied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted">Corporate Email Domain (Optional)</label>
            <input
              type="text"
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
              placeholder="e.g. acme.com"
              className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-blue-500/50"
            />
            <p className="text-[11px] text-muted">
              Used for matching employee emails when signing in with Microsoft Organization SSO.
            </p>
          </div>
        </div>
      </div>

      <div className="border-t border-border" />

      {/* SECTION 2: Microsoft Single Sign-On (SSO) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-2">
        <div className="md:col-span-1 space-y-1">
          <h3 className="text-sm font-semibold text-foreground">Microsoft SSO</h3>
          <p className="text-xs text-muted leading-relaxed">
            Connect your Microsoft 365 / Entra ID tenant to allow team members to sign in with their Microsoft work accounts.
          </p>
        </div>

        <div className="md:col-span-2 space-y-4">
          <div className="p-5 rounded-2xl border border-border bg-card shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                {/* Microsoft 4-square logo */}
                <div className="w-8 h-8 rounded-lg bg-slate-900 dark:bg-white flex items-center justify-center p-1.5">
                  <svg className="w-full h-full" viewBox="0 0 21 21">
                    <path fill="#f25022" d="M1 1h9v9H1z" />
                    <path fill="#00a4ef" d="M1 11h9v9H1z" />
                    <path fill="#7fba00" d="M11 1h9v9H11z" />
                    <path fill="#ffb900" d="M11 11h9v9H11z" />
                  </svg>
                </div>
                <div>
                  <h4 className="text-sm font-semibold text-foreground">Microsoft Entra ID (M365)</h4>
                  <p className="text-xs text-muted">Enterprise Work & School Account Authentication</p>
                </div>
              </div>

              <div>
                {org?.hasMicrosoftSSO ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Connected
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-600 dark:text-amber-400">
                    Not Connected
                  </span>
                )}
              </div>
            </div>

            {org?.hasMicrosoftSSO ? (
              <div className="space-y-3 pt-2">
                <div className="text-xs text-muted">
                  Connected Microsoft Tenant ID:{" "}
                  <code className="font-mono px-2 py-0.5 rounded bg-background border border-border text-foreground">
                    {org.microsoftTenantId}
                  </code>
                </div>
                <p className="text-xs text-muted">
                  Employees from your Microsoft 365 organization can log in directly at{" "}
                  <strong className="text-foreground">{getSubdomainUrl(org.slug)}</strong> with zero manual setup.
                </p>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={handleConnectMicrosoft}
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-border hover:bg-muted text-xs font-medium text-foreground transition-colors cursor-pointer"
                  >
                    Reconnect Microsoft SSO
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3 pt-2">
                <p className="text-xs text-muted">
                  Link your organization's Microsoft 365 tenant. Once connected, your invited employees will be able to
                  sign in with a single click using their corporate Microsoft credentials.
                </p>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={handleConnectMicrosoft}
                    className="inline-flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold shadow-sm transition-all cursor-pointer"
                  >
                    <svg className="w-3.5 h-3.5" viewBox="0 0 21 21">
                      <path fill="#f25022" d="M1 1h9v9H1z" />
                      <path fill="#00a4ef" d="M1 11h9v9H1z" />
                      <path fill="#7fba00" d="M11 1h9v9H11z" />
                      <path fill="#ffb900" d="M11 11h9v9H11z" />
                    </svg>
                    Connect Microsoft SSO
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="border-t border-border" />

      {/* SECTION 3: Team Invitations & Member Onboarding */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-2">
        <div className="md:col-span-1 space-y-1">
          <h3 className="text-sm font-semibold text-foreground">Team Invitations</h3>
          <p className="text-xs text-muted leading-relaxed">
            Invite colleagues to your organization workspace. They will receive an invitation email with their access link.
          </p>
        </div>

        <div className="md:col-span-2 space-y-5">
          <div className="p-5 rounded-2xl border border-border bg-card shadow-sm space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                <UserPlus className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-sm font-semibold text-foreground">Invite New Team Members</h4>
                <p className="text-xs text-muted">Enter email addresses to grant access to this workspace</p>
              </div>
            </div>

            <div className="space-y-3 pt-1">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted">
                  Email Addresses (separated by commas or new lines) *
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-muted absolute left-3.5 top-3" />
                  <textarea
                    rows={2}
                    value={inviteEmails}
                    onChange={(e) => setInviteEmails(e.target.value)}
                    placeholder="john@company.com, jane@company.com"
                    className="w-full rounded-xl border border-border bg-background pl-10 pr-3.5 py-2.5 text-sm text-foreground placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted">Initial Role</label>
                  <select
                    value={inviteRole}
                    onChange={(e) => setInviteRole(e.target.value)}
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-blue-500/50 cursor-pointer"
                  >
                    <option value="employee">Employee</option>
                    <option value="teamLead">Team Lead</option>
                    <option value="manager">Project Manager</option>
                    <option value="coordinator">Coordinator</option>
                    <option value="admin">Administrator</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted">Department</label>
                  <select
                    value={inviteDepartmentId}
                    onChange={(e) => setInviteDepartmentId(e.target.value)}
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-blue-500/50 cursor-pointer"
                  >
                    <option value="">No Department Assigned</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="pt-2 flex items-center justify-between">
                <p className="text-[11px] text-muted">
                  Invited members will receive an email with their custom setup link.
                </p>
                <button
                  type="button"
                  onClick={handleSendTeamInvite}
                  disabled={isInviting || !inviteEmails.trim()}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold shadow-sm transition-all cursor-pointer"
                >
                  {isInviting ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Sending...
                    </>
                  ) : (
                    <>
                      <Send className="w-3.5 h-3.5" />
                      Send Invitations
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Current Team Members List */}
          <div className="p-5 rounded-2xl border border-border bg-card shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-blue-500" />
                <h4 className="text-sm font-semibold text-foreground">
                  Workspace Team Members ({teamMembers.length})
                </h4>
              </div>
            </div>

            {teamMembers.length === 0 ? (
              <p className="text-xs text-muted py-4 text-center">
                No team members found in this workspace yet. Invite members above to get started!
              </p>
            ) : (
              <div className="divide-y divide-border/60 max-h-64 overflow-y-auto pr-1">
                {teamMembers.map((member) => (
                  <div key={member.id} className="py-2.5 flex items-center justify-between text-xs">
                    <div>
                      <span className="font-semibold text-foreground">
                        {member.firstName} {member.lastName}
                      </span>
                      <span className="text-muted ml-2">({member.email})</span>
                      {member.department && (
                        <span className="ml-2 px-2 py-0.5 rounded bg-muted text-[10px] text-muted">
                          {member.department}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-blue-500/10 text-blue-600 dark:text-blue-400">
                        {member.role}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </form>
  );
}
