"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useTheme } from "next-themes";
import {
  loginAction,
  requestPasswordResetAction,
  verifyTwoFactorOtpAction,
  resendTwoFactorOtpAction,
  getTenantContextAction,
  findOrganizationByDomainOrSlugAction,
  registerUserAction,
} from "@/app/actions";
import {
  Shield,
  HelpCircle,
  ArrowRight,
  ArrowLeft,
  Mail,
  Lock,
  Loader2,
  CheckCircle,
  KeyRound,
  ShieldCheck,
  RotateCw,
  Eye,
  EyeOff,
  Building2,
  ExternalLink,
  Search,
  Sparkles,
  User,
  UserPlus,
} from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { useUser } from "@/components/UserProvider";
import { LegalFooterAndModals } from "@/components/LegalAndPricingModals";
import inforicaLogo from "../../public/tnt logos/inforica.png";

function maskEmail(emailStr: string) {
  if (!emailStr || !emailStr.includes("@")) return emailStr;
  const [local, domain] = emailStr.split("@");
  if (local.length <= 2) return `${local[0]}***@${domain}`;
  return `${local.slice(0, 2)}***@${domain}`;
}

export default function HomePage() {
  const router = useRouter();
  const { refreshUser } = useUser();
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  // Tenant / Subdomain Context
  const [tenantContext, setTenantContext] = useState<{
    isSubdomain: boolean;
    slug: string | null;
    organization: {
      id: string;
      name: string;
      slug: string;
      logoUrl: string | null;
      domain: string | null;
      hasMicrosoftSSO: boolean;
    } | null;
  } | null>(null);
  const [isTenantLoading, setIsTenantLoading] = useState(true);

  // Root Domain Workspace Finder
  const [searchWorkspace, setSearchWorkspace] = useState("");
  const [isSearchingWorkspace, setIsSearchingWorkspace] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [showSuperAdminLogin, setShowSuperAdminLogin] = useState(false);

  // View mode: login | forgot | 2fa
  const [viewMode, setViewMode] = useState<"login" | "forgot" | "2fa">("login");

  // Root domain auth tab: "signin" | "register"
  const [authTab, setAuthTab] = useState<"signin" | "register">("signin");

  // Registration state
  const [regFirstName, setRegFirstName] = useState("");
  const [regLastName, setRegLastName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regConfirmPassword, setRegConfirmPassword] = useState("");
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [isRegistering, setIsRegistering] = useState(false);
  const [regError, setRegError] = useState<string | null>(null);

  // Login state
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Forgot password state
  const [forgotEmail, setForgotEmail] = useState("");
  const [isForgotLoading, setIsForgotLoading] = useState(false);
  const [forgotError, setForgotError] = useState<string | null>(null);
  const [forgotSuccess, setForgotSuccess] = useState<string | null>(null);

  // 2FA state
  const [otpEmail, setOtpEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);
  const [otpError, setOtpError] = useState<string | null>(null);
  const [otpSuccess, setOtpSuccess] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [isResending, setIsResending] = useState(false);

  useEffect(() => {
    setMounted(true);
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const urlMessage = params.get("message");
      const urlError = params.get("error");
      if (urlMessage) {
        setError(decodeURIComponent(urlMessage));
      } else if (urlError) {
        setError(decodeURIComponent(urlError));
      }
    }
    getTenantContextAction().then((context) => {
      setTenantContext(context);
      setIsTenantLoading(false);
    }).catch(() => {
      setIsTenantLoading(false);
    });
  }, []);

  // Countdown timer for 2FA resend
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const interval = setInterval(() => {
      setResendCooldown((prev) => prev - 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [resendCooldown]);

  const isDark = mounted && resolvedTheme === "dark";
  const logoSrc = isDark ? "/tnt logos/symbol darktheme.png" : "/tnt logos/symbol light theme.png";
  const currentSymbol = inforicaLogo;
  const currentHorizontal = inforicaLogo;

  function redirectUserByRole(roleString?: string) {
    const roles = roleString ? roleString.toLowerCase().split(",").map(r => r.trim()) : [];
    const isSuperAdmin = roles.includes("super_admin") || roles.includes("superadmin");
    const isAdmin = roles.includes("admin") || roles.includes("teamlead") || roles.some(r => r.includes("admin"));
    if (isSuperAdmin) {
      router.replace("/superadmin");
    } else if (isAdmin) {
      router.replace("/admin");
    } else if (roles.includes("client")) {
      router.replace("/client");
    } else {
      router.replace("/employee");
    }
  }

  function getSubdomainUrl(slug: string) {
    if (typeof window === "undefined") return `http://${slug}.localhost:3000`;
    const host = window.location.host;
    const protocol = window.location.protocol;
    if (host.includes("localhost")) {
      const port = window.location.port ? `:${window.location.port}` : "";
      return `${protocol}//${slug}.localhost${port}`;
    }
    return `${protocol}//${slug}.timentrace.com`;
  }

  async function handleFindWorkspace(e: React.FormEvent) {
    e.preventDefault();
    if (!searchWorkspace.trim()) return;
    setIsSearchingWorkspace(true);
    setSearchError(null);

    try {
      const res = await findOrganizationByDomainOrSlugAction(searchWorkspace);
      if (res.found && res.slug) {
        window.location.href = getSubdomainUrl(res.slug);
      } else {
        setSearchError(res.message || "Workspace not found. Check the spelling or register a new one.");
      }
    } catch {
      setSearchError("Failed to look up workspace. Please try again.");
    } finally {
      setIsSearchingWorkspace(false);
    }
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      const result = await loginAction(email, password);

      if (result.require2FA) {
        setOtpEmail(result.email || email);
        setViewMode("2fa");
        setOtp("");
        setOtpError(null);
        setOtpSuccess(result.message || "Enter the 6-digit verification code sent to your email.");
        setResendCooldown(30);
        return;
      }

      if (result.success) {
        if (result.token) {
          localStorage.setItem("auth_token", result.token);
          sessionStorage.setItem("auth_token", result.token);
        }

        await refreshUser();
        if ((result as any).redirectUrl) {
          window.location.href = (result as any).redirectUrl;
          return;
        }
        redirectUserByRole(result.role);
      } else {
        setError(result.message || "Invalid email or password");
      }
    } catch (err: any) {
      setError(err.message || "Invalid email or password");
    } finally {
      setIsLoading(false);
    }
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setRegError(null);

    if (regPassword.length < 8) {
      setRegError("Password must be at least 8 characters long.");
      return;
    }

    if (regPassword !== regConfirmPassword) {
      setRegError("Passwords do not match.");
      return;
    }

    setIsRegistering(true);

    try {
      const res = await registerUserAction({
        firstName: regFirstName,
        lastName: regLastName,
        email: regEmail,
        password: regPassword,
      });

      if (res.success) {
        if (res.token) {
          localStorage.setItem("auth_token", res.token);
          sessionStorage.setItem("auth_token", res.token);
        }
        await refreshUser();
        router.replace("/admin");
      } else {
        setRegError(res.message || "Failed to create account.");
      }
    } catch (err: any) {
      setRegError(err.message || "An unexpected error occurred.");
    } finally {
      setIsRegistering(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    if (!otp.trim() || otp.trim().length !== 6) {
      setOtpError("Please enter a valid 6-digit verification code.");
      return;
    }

    setIsVerifyingOtp(true);
    setOtpError(null);

    try {
      const result = await verifyTwoFactorOtpAction(otpEmail, otp);
      if (result.success) {
        if (result.token) {
          localStorage.setItem("auth_token", result.token);
          sessionStorage.setItem("auth_token", result.token);
        }
        await refreshUser();
        redirectUserByRole(result.role);
      } else {
        setOtpError(result.message || "Invalid verification code.");
      }
    } catch (err: any) {
      setOtpError(err.message || "Failed to verify code. Please try again.");
    } finally {
      setIsVerifyingOtp(false);
    }
  }

  async function handleResendOtp() {
    if (resendCooldown > 0 || isResending) return;
    setIsResending(true);
    setOtpError(null);
    setOtpSuccess(null);

    try {
      const res = await resendTwoFactorOtpAction(otpEmail);
      if (res.success) {
        setOtpSuccess(res.message || "New verification code sent.");
        setResendCooldown(30);
      } else {
        setOtpError(res.error || "Failed to resend verification code.");
      }
    } catch (err: any) {
      setOtpError(err.message || "Failed to resend code.");
    } finally {
      setIsResending(false);
    }
  }

  async function handleForgotPassword(e: React.FormEvent) {
    e.preventDefault();
    setIsForgotLoading(true);
    setForgotError(null);
    setForgotSuccess(null);

    try {
      const res = await requestPasswordResetAction(forgotEmail);
      if (res.success) {
        setForgotSuccess(res.message || "Password reset link sent to your email.");
      } else {
        setForgotError(res.error || "Failed to process password reset.");
      }
    } catch (err: any) {
      setForgotError(err.message || "An unexpected error occurred. Please try again.");
    } finally {
      setIsForgotLoading(false);
    }
  }

  const switchToForgot = () => {
    setViewMode("forgot");
    setForgotEmail(email);
    setForgotError(null);
    setForgotSuccess(null);
  };

  const switchToLogin = () => {
    setViewMode("login");
    setError(null);
    setForgotError(null);
    setForgotSuccess(null);
    setOtpError(null);
    setOtpSuccess(null);
  };

  // Loading state while resolving subdomain context
  if (isTenantLoading) {
    return (
      <main className="min-h-screen bg-background text-foreground flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-emerald-500" />
      </main>
    );
  }

  // =========================================================================
  // CASE 1: SUBDOMAIN VIEW (e.g. techforbs.localhost:3000 / techforbs.timentrace.com)
  // =========================================================================
  if (tenantContext?.isSubdomain) {
    const org = tenantContext.organization;

    // Subdomain does not exist
    if (!org) {
      return (
        <main className="min-h-screen bg-background text-foreground flex flex-col items-center justify-center p-6">
          <div className="max-w-md w-full bg-card rounded-2xl border border-border p-8 text-center shadow-xl">
            <div className="w-14 h-14 bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <Building2 className="w-7 h-7" />
            </div>
            <h1 className="text-xl font-bold mb-2">Workspace Not Found</h1>
            <p className="text-sm text-muted mb-6">
              The organization workspace <strong>&quot;{tenantContext.slug}&quot;</strong> does not exist or has been disabled.
            </p>
            <a
              href={typeof window !== "undefined" && window.location.host.includes("localhost") ? "http://localhost:3000" : "https://timentrace.com"}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-white rounded-xl text-sm font-medium transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              Return to TimeTrace Home
            </a>
          </div>
        </main>
      );
    }

    // Subdomain exists: Dedicated Organization Login Page
    return (
      <main className="min-h-screen bg-background text-foreground flex flex-col">
        {/* Top Header */}
        <header className="flex items-center justify-between px-6 py-4 border-b border-border bg-card/50 backdrop-blur-sm">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-500 font-bold text-lg">
              {org.name.charAt(0).toUpperCase()}
            </div>
            <div>
              <h2 className="font-semibold text-sm">{org.name}</h2>
              <p className="text-xs text-muted font-mono">{org.slug}.timentrace.com</p>
            </div>
          </div>
          <ThemeToggle />
        </header>

        {/* Center Auth Card */}
        <section className="flex-1 flex items-center justify-center px-4 py-12">
          <div className="w-full max-w-md rounded-2xl border border-border bg-card shadow-xl p-8">
            <div className="mb-6 text-center">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-xs font-medium mb-3">
                <Building2 className="w-3.5 h-3.5" />
                <span>Organization Workspace</span>
              </div>
              <h1 className="text-2xl font-bold mb-1.5">Sign in to {org.name}</h1>
              <p className="text-xs text-muted">
                Access your timesheets, tasks, and project reports.
              </p>
            </div>

            {/* Microsoft Organization SSO Button */}
            <div className="mb-6">
              <a
                href={`/api/auth/login/microsoft?slug=${org.slug}`}
                className="w-full flex items-center justify-center gap-3 py-3 px-4 bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 text-sm font-semibold rounded-xl transition-all shadow-sm active:scale-[0.99]"
              >
                {/* Microsoft 4-square logo */}
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 21 21">
                  <path fill="#f25022" d="M1 1h9v9H1z" />
                  <path fill="#00a4ef" d="M1 11h9v9H1z" />
                  <path fill="#7fba00" d="M11 1h9v9H11z" />
                  <path fill="#ffb900" d="M11 11h9v9H11z" />
                </svg>
                Continue with Microsoft Organization
              </a>
            </div>

            {/* Divider */}
            <div className="relative my-6 text-center">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-border" />
              </div>
              <span className="relative bg-card px-3 text-xs text-muted uppercase tracking-wider">
                or sign in with password
              </span>
            </div>

            {/* Standard Manual Login Form */}
            {viewMode === "login" && (
              <form onSubmit={handleLogin} className="space-y-4">
                {error && (
                  <div className="bg-red-500/10 border border-red-500/40 text-red-500 text-xs py-2 px-3 rounded-lg text-center font-medium">
                    {error}
                  </div>
                )}

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-muted">Work Email</label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-2.5 h-4 w-4 text-muted" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={`name@${org.domain || "company.com"}`}
                      required
                      className="w-full rounded-lg border border-border bg-background pl-9 pr-3 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40 transition-colors"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-medium text-muted">Password</label>
                    <button
                      type="button"
                      onClick={switchToForgot}
                      className="text-[11px] text-emerald-500 hover:text-emerald-400 font-medium transition-colors"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="absolute left-3 top-2.5 h-4 w-4 text-muted" />
                    <input
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      required
                      className="w-full rounded-lg border border-border bg-background pl-9 pr-10 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40 transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-2.5 text-muted hover:text-foreground"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-emerald-500 hover:bg-emerald-400 text-white rounded-lg text-sm font-semibold transition-colors disabled:opacity-60"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" /> Signing in...
                    </>
                  ) : (
                    <>
                      Sign In to Workspace <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </form>
            )}

            {/* 2FA Mode */}
            {viewMode === "2fa" && (
              <form onSubmit={handleVerifyOtp} className="space-y-4">
                <div className="text-center mb-2">
                  <h2 className="text-lg font-semibold">Two-Factor Authentication</h2>
                  <p className="text-xs text-muted">Code sent to {maskEmail(otpEmail)}</p>
                </div>
                {otpError && <div className="text-xs text-red-500 bg-red-500/10 p-2 rounded text-center">{otpError}</div>}
                <input
                  type="text"
                  maxLength={6}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                  placeholder="000000"
                  className="w-full text-center text-2xl tracking-[0.4em] font-mono py-2 rounded-lg border border-border bg-background"
                />
                <button type="submit" disabled={isVerifyingOtp || otp.length !== 6} className="w-full py-2.5 bg-emerald-500 text-white rounded-lg font-semibold text-sm">
                  {isVerifyingOtp ? "Verifying..." : "Verify Code"}
                </button>
              </form>
            )}

            {/* Forgot Mode */}
            {viewMode === "forgot" && (
              <form onSubmit={handleForgotPassword} className="space-y-4">
                <div className="text-center mb-2">
                  <h2 className="text-lg font-semibold">Reset Password</h2>
                  <p className="text-xs text-muted">Enter your work email</p>
                </div>
                {forgotSuccess ? (
                  <div className="text-xs text-emerald-500 bg-emerald-500/10 p-3 rounded">{forgotSuccess}</div>
                ) : (
                  <>
                    <input
                      type="email"
                      value={forgotEmail}
                      onChange={(e) => setForgotEmail(e.target.value)}
                      placeholder="name@company.com"
                      className="w-full py-2 px-3 rounded-lg border border-border bg-background text-sm"
                    />
                    <button type="submit" disabled={isForgotLoading} className="w-full py-2.5 bg-emerald-500 text-white rounded-lg font-semibold text-sm">
                      Send Reset Link
                    </button>
                  </>
                )}
                <button type="button" onClick={switchToLogin} className="w-full text-xs text-center text-muted hover:text-foreground">
                  Back to Sign In
                </button>
              </form>
            )}
          </div>
        </section>
      </main>
    );
  }

  // =========================================================================
  // CASE 2: ROOT DOMAIN VIEW (timentrace.com / localhost:3000)
  // Direct Authentication (Sign In / Register) - Timelive Flow
  // =========================================================================
  return (
    <main className="min-h-screen bg-background text-foreground flex flex-col justify-between">
      {/* Top Navigation */}
      <header className="flex items-center justify-between px-6 py-4 border-b border-border/80 bg-card/60 backdrop-blur-md sticky top-0 z-50">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-500 p-1.5 shadow-xs">
            <img
              src={logoSrc}
              alt="Time-N-Trace Logo"
              className="h-8 w-8 object-contain"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).src = currentSymbol.src;
              }}
            />
          </div>
          <div>
            <h1 className="font-bold text-base tracking-tight leading-none">Time-N-Trace</h1>
            <p className="text-[11px] text-muted">Enterprise Workforce Management</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <ThemeToggle />
        </div>
      </header>

      {/* Main Authentication Section */}
      <section className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md rounded-2xl border border-border bg-card shadow-xl p-8">
          {/* Card Header */}
          <div className="mb-6 text-center">
            <div className="flex flex-col items-center justify-center gap-2 mb-3">
              <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-blue-500/10 border border-blue-500/20 p-2 shadow-xs">
                <img
                  src={logoSrc}
                  alt="Time-N-Trace Logo"
                  className="w-10 h-10 object-contain"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).src = currentSymbol.src;
                  }}
                />
              </div>
              <h1 className="text-2xl font-black tracking-tight text-foreground uppercase">
                Time-N-Trace
              </h1>
              <p className="text-xs text-muted font-normal">
                Optimize your business operations with Time-N-Trace
              </p>
            </div>
            <p className="text-xs text-muted">
              {authTab === "signin"
                ? "Sign in to access your organization workspace, tasks, and timesheets."
                : "Create your administrator account to get started with Time-N-Trace."}
            </p>
          </div>

          {/* Tab Switcher: Sign In vs Create Account */}
          {viewMode === "login" && (
            <div className="grid grid-cols-2 p-1 bg-background rounded-xl border border-border mb-6">
              <button
                type="button"
                onClick={() => {
                  setAuthTab("signin");
                  setError(null);
                  setRegError(null);
                }}
                className={`py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                  authTab === "signin"
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted hover:text-foreground"
                }`}
              >
                Sign In
              </button>
              <Link
                href="/register-org"
                className="py-2 text-xs font-semibold rounded-lg transition-all text-center text-muted hover:text-foreground hover:bg-card/50"
              >
                Create Workspace
              </Link>
            </div>
          )}

          {/* TAB 1: SIGN IN */}
          {authTab === "signin" && viewMode === "login" && (
            <form onSubmit={handleLogin} className="space-y-4">
              {error && (
                <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-500 text-xs font-medium">
                  {error}
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted">Email Address</label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-3 w-4 h-4 text-muted" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@company.com"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-border bg-background text-sm outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/40"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-muted">Password</label>
                  <button
                    type="button"
                    onClick={switchToForgot}
                    className="text-xs text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-3 w-4 h-4 text-muted" />
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-border bg-background text-sm outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/40"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-3 text-muted hover:text-foreground cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-semibold transition-all shadow-md active:scale-[0.99] disabled:opacity-60 cursor-pointer"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Signing in...
                  </>
                ) : (
                  "Sign In"
                )}
              </button>

              <div className="text-center pt-2">
                <p className="text-xs text-muted">
                  Don't have an account yet?{" "}
                  <Link
                    href="/register-org"
                    className="text-blue-600 dark:text-blue-400 font-semibold hover:underline"
                  >
                    Create an account
                  </Link>
                </p>
              </div>
            </form>
          )}

          {/* TAB 2: CREATE ACCOUNT (New Admin, No Organization Required) */}
          {authTab === "register" && viewMode === "login" && (
            <form onSubmit={handleRegister} className="space-y-4">
              {regError && (
                <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-500 text-xs font-medium">
                  {regError}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted">First Name *</label>
                  <input
                    type="text"
                    required
                    value={regFirstName}
                    onChange={(e) => setRegFirstName(e.target.value)}
                    placeholder="First name"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-background text-sm outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/40"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted">Last Name *</label>
                  <input
                    type="text"
                    required
                    value={regLastName}
                    onChange={(e) => setRegLastName(e.target.value)}
                    placeholder="Last name"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-background text-sm outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/40"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted">Work Email Address *</label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-3 w-4 h-4 text-muted" />
                  <input
                    type="email"
                    required
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="you@company.com"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-border bg-background text-sm outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/40"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted">Password (min 8 characters) *</label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-3 w-4 h-4 text-muted" />
                  <input
                    type={showRegPassword ? "text" : "password"}
                    required
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-border bg-background text-sm outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/40"
                  />
                  <button
                    type="button"
                    onClick={() => setShowRegPassword(!showRegPassword)}
                    className="absolute right-3.5 top-3 text-muted hover:text-foreground cursor-pointer"
                  >
                    {showRegPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted">Confirm Password *</label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-3 w-4 h-4 text-muted" />
                  <input
                    type={showRegPassword ? "text" : "password"}
                    required
                    value={regConfirmPassword}
                    onChange={(e) => setRegConfirmPassword(e.target.value)}
                    placeholder="Repeat password"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-border bg-background text-sm outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/40"
                  />
                </div>
              </div>

              <div className="p-3 rounded-xl bg-blue-500/5 border border-blue-500/20 text-[11px] text-muted leading-relaxed">
                ℹ️ Your account will be created with Administrator privileges. You can set up your company workspace, claim your subdomain, and enable Microsoft SSO in Settings after logging in.
              </div>

              <button
                type="submit"
                disabled={isRegistering}
                className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-semibold transition-all shadow-md active:scale-[0.99] disabled:opacity-60 cursor-pointer"
              >
                {isRegistering ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Creating Administrator Account...
                  </>
                ) : (
                  "Create Account"
                )}
              </button>

              <div className="text-center pt-2">
                <p className="text-xs text-muted">
                  Already have an account?{" "}
                  <button
                    type="button"
                    onClick={() => setAuthTab("signin")}
                    className="text-blue-600 dark:text-blue-400 font-semibold hover:underline cursor-pointer"
                  >
                    Sign In
                  </button>
                </p>
              </div>
            </form>
          )}

          {/* VIEW: FORGOT PASSWORD */}
          {viewMode === "forgot" && (
            <form onSubmit={handleForgotPassword} className="space-y-4">
              <div className="text-center mb-2">
                <h3 className="text-sm font-bold text-foreground">Reset Password</h3>
                <p className="text-xs text-muted">Enter your registered email address to receive a reset link.</p>
              </div>

              {forgotError && (
                <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-500 text-xs font-medium">
                  {forgotError}
                </div>
              )}

              {forgotSuccess ? (
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs font-medium text-center">
                  {forgotSuccess}
                </div>
              ) : (
                <>
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-3 w-4 h-4 text-muted" />
                    <input
                      type="email"
                      required
                      value={forgotEmail}
                      onChange={(e) => setForgotEmail(e.target.value)}
                      placeholder="name@company.com"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-border bg-background text-sm outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/40"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={isForgotLoading}
                    className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-semibold text-sm transition-all"
                  >
                    {isForgotLoading ? "Sending Reset Link..." : "Send Reset Link"}
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={switchToLogin}
                className="w-full text-xs text-center text-muted hover:text-foreground cursor-pointer pt-2"
              >
                Back to Sign In
              </button>
            </form>
          )}

          {/* VIEW: 2FA */}
          {viewMode === "2fa" && (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div className="text-center mb-2">
                <h3 className="text-sm font-bold text-foreground">Two-Factor Verification</h3>
                <p className="text-xs text-muted">Enter the 6-digit verification code sent to your email.</p>
              </div>

              {otpError && (
                <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-500 text-xs font-medium">
                  {otpError}
                </div>
              )}

              <input
                type="text"
                required
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                placeholder="000000"
                className="w-full text-center tracking-widest font-mono text-lg py-2.5 rounded-xl border border-border bg-background outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/40"
              />

              <button
                type="submit"
                disabled={isVerifyingOtp}
                className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-semibold text-sm transition-all"
              >
                {isVerifyingOtp ? "Verifying..." : "Verify Code"}
              </button>

              <button
                type="button"
                onClick={switchToLogin}
                className="w-full text-xs text-center text-muted hover:text-foreground cursor-pointer pt-2"
              >
                Back to Sign In
              </button>
            </form>
          )}
        </div>
      </section>

      {/* Footer & Legal Modals */}
      <footer className="w-full px-6 py-6 border-t border-border flex flex-col md:flex-row items-center justify-between text-xs text-muted gap-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-500" />
          <span>End-to-end encrypted multi-tenant workforce architecture</span>
        </div>
        <LegalFooterAndModals className="py-0" />
        <p>Powered by TechForbs Technologies</p>
      </footer>
    </main>
  );
}
