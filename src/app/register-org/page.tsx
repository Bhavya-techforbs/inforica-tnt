"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useTheme } from "next-themes";
import {
  Eye,
  EyeOff,
  Loader2,
  CheckCircle2,
  XCircle,
  ArrowRight,
  ArrowLeft,
  Sparkles,
} from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { registerOrganizationAction, checkSlugAvailabilityAction } from "@/app/actions";
import { LegalFooterAndModals } from "@/components/LegalAndPricingModals";

export default function RegisterOrganizationPage() {
  const router = useRouter();
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  // Form State
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [subdomain, setSubdomain] = useState("");

  // Subdomain Validation State
  const [isCheckingSlug, setIsCheckingSlug] = useState(false);
  const [slugStatus, setSlugStatus] = useState<"idle" | "available" | "taken">("idle");
  const [slugMessage, setSlugMessage] = useState("");

  // Submission State
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successData, setSuccessData] = useState<{
    slug: string;
    redirectUrl?: string;
    name: string;
  } | null>(null);

  // Compute Root Domain suffix for display
  const [domainSuffix, setDomainSuffix] = useState(".timentrace.com");

  useEffect(() => {
    setMounted(true);
    if (typeof window !== "undefined") {
      const host = window.location.host;
      if (host.includes("localhost") || host.includes("127.0.0.1")) {
        const port = window.location.port ? `:${window.location.port}` : "";
        setDomainSuffix(`.localhost${port}`);
      } else {
        const root = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "timentrace.com";
        setDomainSuffix(`.${root}`);
      }
    }
  }, []);

  const isDark = mounted && resolvedTheme === "dark";

  // Auto-fill subdomain based on company name
  const handleCompanyChange = (val: string) => {
    setCompanyName(val);
    if (!subdomain || slugStatus === "idle") {
      const suggested = val
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]/g, "-")
        .replace(/-+/g, "-")
        .replace(/^-|-$/g, "");
      setSubdomain(suggested);
      if (suggested.length >= 3) {
        checkSlug(suggested);
      }
    }
  };

  const handleSubdomainChange = (val: string) => {
    const cleaned = val.toLowerCase().replace(/[^a-z0-9-]/g, "");
    setSubdomain(cleaned);
    if (cleaned.length >= 3) {
      checkSlug(cleaned);
    } else {
      setSlugStatus("idle");
      setSlugMessage("Subdomain must be at least 3 characters.");
    }
  };

  const checkSlug = async (slugCandidate: string) => {
    setIsCheckingSlug(true);
    try {
      const res = await checkSlugAvailabilityAction(slugCandidate);
      if (res.available) {
        setSlugStatus("available");
        setSlugMessage("Subdomain available");
      } else {
        setSlugStatus("taken");
        setSlugMessage(res.message || "Subdomain is already taken");
      }
    } catch {
      setSlugStatus("idle");
    } finally {
      setIsCheckingSlug(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (slugStatus === "taken") {
      setError("Please choose an available subdomain before proceeding.");
      return;
    }
    if (!subdomain || subdomain.length < 3) {
      setError("Subdomain must be at least 3 characters long.");
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const res = await registerOrganizationAction({
        name: companyName,
        slug: subdomain,
        phone: phone || undefined,
        adminFirstName: firstName,
        adminLastName: lastName,
        adminEmail: email,
        adminPassword: password,
      });

      if (res.success && res.slug) {
        if (res.redirectUrl) {
          // Automatic seamless transition to dedicated workspace
          window.location.href = res.redirectUrl;
        } else {
          setSuccessData({
            slug: res.slug,
            redirectUrl: res.redirectUrl,
            name: companyName,
          });
        }
      } else {
        setError(res.message || "Failed to create organization.");
      }
    } catch (err: any) {
      setError(err.message || "An unexpected error occurred.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Success Confirmation Screen
  if (successData) {
    const workspaceUrl = typeof window !== "undefined"
      ? `${window.location.protocol}//${successData.slug}${domainSuffix}`
      : `https://${successData.slug}.timentrace.com`;

    return (
      <div className="min-h-screen bg-background text-foreground flex flex-col items-center justify-center p-4">
        <div className="max-w-md w-full bg-card rounded-3xl shadow-xl border border-border p-8 text-center animate-in fade-in zoom-in-95 duration-200">
          <div className="w-16 h-16 bg-blue-500/10 text-blue-600 dark:text-blue-400 rounded-2xl flex items-center justify-center mx-auto mb-6">
            <Sparkles className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-bold text-foreground mb-2">
            Welcome to {successData.name}!
          </h1>
          <p className="text-muted text-sm mb-6">
            Your dedicated organization workspace is ready. You have been registered with full Administrator privileges.
          </p>

          <div className="bg-card-subtle rounded-2xl p-4 mb-6 border border-border">
            <span className="text-xs uppercase tracking-wider text-muted font-semibold block mb-1">
              Your Workspace URL
            </span>
            <span className="text-blue-600 dark:text-blue-400 font-mono font-medium text-sm break-all">
              {workspaceUrl}
            </span>
          </div>

          <a
            href={successData.redirectUrl || workspaceUrl}
            className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-4 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-xl transition-all shadow-md hover:shadow-lg"
          >
            Go to Your Dashboard
            <ArrowRight className="w-4 h-4" />
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col justify-between py-6 px-4">
      {/* Top Header with Brand & Theme Toggle */}
      <header className="w-full max-w-5xl mx-auto flex items-center justify-between pb-4">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-xs font-medium text-muted hover:text-foreground transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Sign In
        </Link>
        <ThemeToggle />
      </header>

      {/* Main Registration Card */}
      <div className="flex-1 flex items-center justify-center my-4">
        <div className="w-full max-w-[540px] bg-card text-card-foreground rounded-[28px] shadow-xl border border-border p-8 sm:p-10">
          
          {/* Header with User's Official Brand Logo */}
          <div className="text-center mb-8">
            <div className="flex flex-col items-center justify-center gap-3 mb-3">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-500/10 border border-blue-500/20 shadow-xs p-2.5">
                <img
                  src={isDark ? "/tnt logos/symbol darktheme.png" : "/tnt logos/symbol light theme.png"}
                  alt="Time-N-Trace Logo"
                  className="h-12 w-12 object-contain"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).src = "/tnt logos/inforica.png";
                  }}
                />
              </div>

              <div>
                <h1 className="text-2xl font-black tracking-tight text-foreground uppercase">
                  Time-N-Trace
                </h1>
                <p className="text-xs text-muted font-normal mt-1">
                  Optimize your business operations with Time-N-Trace
                </p>
              </div>
            </div>

            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-600 dark:text-blue-400 text-[11px] font-semibold">
              <Sparkles className="w-3.5 h-3.5" />
              14-Day Free Trial • No Credit Card Required
            </div>
          </div>

          {error && (
            <div className="mb-6 p-3.5 bg-red-500/10 border border-red-500/30 rounded-xl flex items-center gap-2.5">
              <XCircle className="w-4 h-4 text-red-500 shrink-0" />
              <p className="text-xs text-red-600 dark:text-red-400 font-medium">{error}</p>
            </div>
          )}

          {/* Registration Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Row 1: First Name | Last Name */}
            <div className="grid grid-cols-2 gap-3.5">
              <div>
                <input
                  type="text"
                  required
                  placeholder="First Name"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-border bg-background text-foreground text-sm placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 transition-all"
                />
              </div>
              <div>
                <input
                  type="text"
                  required
                  placeholder="Last Name"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-border bg-background text-foreground text-sm placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 transition-all"
                />
              </div>
            </div>

            {/* Row 2: Company Name | Phone No */}
            <div className="grid grid-cols-2 gap-3.5">
              <div>
                <input
                  type="text"
                  required
                  placeholder="Company Name"
                  value={companyName}
                  onChange={(e) => handleCompanyChange(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-border bg-background text-foreground text-sm placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 transition-all"
                />
              </div>
              <div>
                <input
                  type="tel"
                  placeholder="Phone No"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-border bg-background text-foreground text-sm placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 transition-all"
                />
              </div>
            </div>

            {/* Row 3: Email | Password */}
            <div className="grid grid-cols-2 gap-3.5">
              <div>
                <input
                  type="email"
                  required
                  placeholder="Email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-border bg-background text-foreground text-sm placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 transition-all"
                />
              </div>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  placeholder="Password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-4 pr-11 py-3 rounded-xl border border-border bg-background text-foreground text-sm placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted hover:text-foreground cursor-pointer p-1"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Row 4: Subdomain (Full Width with Affix Badge) */}
            <div className="space-y-1">
              <div className="flex items-center rounded-xl border border-border bg-background overflow-hidden focus-within:ring-2 focus-within:ring-blue-500/40 focus-within:border-blue-500 transition-all">
                <input
                  type="text"
                  required
                  placeholder="Subdomain"
                  value={subdomain}
                  onChange={(e) => handleSubdomainChange(e.target.value)}
                  className="flex-1 py-3 px-4 bg-transparent text-foreground text-sm placeholder:text-muted focus:outline-none font-mono"
                />
                <div className="flex items-center bg-card-subtle py-3 border-l border-border px-3">
                  {isCheckingSlug ? (
                    <Loader2 className="w-4 h-4 text-muted animate-spin mr-2" />
                  ) : slugStatus === "available" ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 mr-2" />
                  ) : slugStatus === "taken" ? (
                    <XCircle className="w-4 h-4 text-red-500 mr-2" />
                  ) : null}
                  <span className="text-muted text-sm font-mono select-none">
                    {domainSuffix}
                  </span>
                </div>
              </div>

              {slugMessage && (
                <p
                  className={`text-[11px] px-1 ${
                    slugStatus === "available"
                      ? "text-emerald-600 dark:text-emerald-400"
                      : slugStatus === "taken"
                      ? "text-red-500"
                      : "text-muted"
                  }`}
                >
                  {slugMessage}
                </p>
              )}
            </div>

            {/* Sign Up Primary Blue Button */}
            <div className="pt-2">
              <button
                type="submit"
                disabled={isSubmitting || slugStatus === "taken"}
                className="w-full py-3.5 px-4 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-medium text-sm rounded-xl transition-all shadow-sm hover:shadow active:scale-[0.99] flex items-center justify-center gap-2 cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Creating Workspace...</span>
                  </>
                ) : (
                  "Sign Up"
                )}
              </button>
            </div>

            {/* Already have an account? Sign In */}
            <div className="text-center pt-2">
              <p className="text-xs text-muted">
                Already have an account?{" "}
                <Link
                  href="/"
                  className="text-blue-600 dark:text-blue-400 hover:underline font-medium"
                >
                  Sign In
                </Link>
              </p>
            </div>
          </form>
        </div>
      </div>

      {/* Footer & Pricing Modals */}
      <LegalFooterAndModals className="pt-6 pb-2" />
    </div>
  );
}
