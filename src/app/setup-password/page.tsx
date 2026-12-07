"use client";

import { useEffect, useState, use } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { validateSetupTokenAction, completeSetupPasswordAction } from "@/app/actions";
import { Lock, CheckCircle, AlertTriangle, Loader2, Users, Eye, EyeOff } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";

export default function SetupPasswordPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";
  const type = searchParams.get("type") || "";
  const isReset = type === "reset";

  const [isValidating, setIsValidating] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [org, setOrg] = useState<{ name: string; slug: string; hasMicrosoftSSO: boolean } | null>(null);

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [destinationPath, setDestinationPath] = useState("/employee");
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) {
      setError("No setup token provided. Please check your invitation or reset link.");
      setIsValidating(false);
      return;
    }

    validateSetupTokenAction(token)
      .then((res: any) => {
        if (res.success) {
          setEmail(res.email || "");
          setName(res.name || "");
          if (res.organization) {
            setOrg(res.organization);
          }
        } else {
          setError(res.error || "The link is invalid or has expired.");
        }
      })
      .catch((err) => {
        console.error("Token validation error:", err);
        setError("An error occurred while validating your link. Please try again.");
      })
      .finally(() => {
        setIsValidating(false);
      });
  }, [token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    if (password.length < 8) {
      setSubmitError("Password must be at least 8 characters long.");
      return;
    }

    if (password !== confirmPassword) {
      setSubmitError("Passwords do not match.");
      return;
    }

    setIsSubmitting(true);

    try {
      const res = await completeSetupPasswordAction(token, password);
      if (res.success) {
        setIsSuccess(true);
        if (res.destination) {
          setDestinationPath(res.destination);
        }
      } else {
        setSubmitError(res.error || "Failed to set password. Please try again.");
      }
    } catch (err: any) {
      setSubmitError(err.message || "An unexpected error occurred. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-background text-foreground flex flex-col">
      {/* Top Header */}
      <header className="flex items-center justify-between px-4 py-4 md:px-10">
        <div className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-500">
            <Users className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[11px] font-semibold tracking-[0.3em] uppercase text-emerald-500">
              Time-N-Trace
            </p>
            <p className="text-[11px] text-muted">Time & attendance control</p>
          </div>
        </div>
        <ThemeToggle />
      </header>

      {/* Center Card */}
      <section className="flex-1 flex items-center justify-center px-4 pb-10">
        <div className="w-full max-w-md rounded-2xl border border-border bg-card shadow-xl px-6 py-8 md:px-8 md:py-10">
          {isValidating ? (
            <div className="flex flex-col items-center justify-center py-8 space-y-4">
              <Loader2 className="h-8 w-8 text-emerald-500 animate-spin" />
              <p className="text-sm text-muted">Validating your link...</p>
            </div>
          ) : error ? (
            <div className="text-center py-4 space-y-4">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-500/10 text-red-500">
                <AlertTriangle className="h-6 w-6" />
              </div>
              <h2 className="text-xl font-semibold">Invalid or Expired Link</h2>
              <p className="text-sm text-muted">
                {error}
              </p>
              <div className="pt-4">
                <button
                  onClick={() => router.push("/")}
                  className="inline-flex items-center justify-center rounded-lg border border-border bg-background px-4 py-2 text-sm text-foreground hover:bg-muted transition-colors w-full cursor-pointer"
                >
                  Back to Log In
                </button>
              </div>
            </div>
          ) : isSuccess ? (
            <div className="text-center py-4 space-y-4">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-500">
                <CheckCircle className="h-6 w-6" />
              </div>
              <h2 className="text-xl font-semibold">
                {isReset ? "Password Reset Successfully!" : "Password Set Successfully!"}
              </h2>
              <p className="text-sm text-muted">
                {isReset
                  ? "Your password has been successfully updated. You can now log in with your new password."
                  : "Your password has been successfully configured. You can now log in to your account with your email and new password."}
              </p>
              <div className="pt-4">
                <button
                  onClick={() => router.push(destinationPath || "/")}
                  className="inline-flex items-center justify-center rounded-lg bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-emerald-500/40 hover:bg-emerald-400 transition-colors w-full cursor-pointer"
                >
                  Continue to Workspace
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="text-center">
                {org && (
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 text-xs font-semibold mb-3">
                    <span>{org.name} Workspace</span>
                  </div>
                )}
                <h1 className="text-2xl font-semibold mb-2">
                  {isReset ? "Reset Your Password" : "Set Up Your Account"}
                </h1>
                <p className="text-xs text-muted">
                  Account: <span className="font-semibold text-foreground">{name || email}</span>
                </p>
              </div>

              {/* Microsoft SSO Connect Option for Invited Employee */}
              {!isReset && org && (
                <div className="space-y-4">
                  <a
                    href={`/api/auth/login/microsoft?slug=${org.slug}&setupToken=${token}`}
                    className="w-full flex items-center justify-center gap-3 py-3 px-4 bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 text-sm font-semibold rounded-xl transition-all shadow-sm active:scale-[0.99] cursor-pointer"
                  >
                    <svg className="w-4 h-4 shrink-0" viewBox="0 0 21 21">
                      <path fill="#f25022" d="M1 1h9v9H1z" />
                      <path fill="#00a4ef" d="M1 11h9v9H1z" />
                      <path fill="#7fba00" d="M11 1h9v9H11z" />
                      <path fill="#ffb900" d="M11 11h9v9H11z" />
                    </svg>
                    Connect with Microsoft 365
                  </a>

                  <div className="relative my-4 text-center">
                    <div className="absolute inset-0 flex items-center">
                      <div className="w-full border-t border-border" />
                    </div>
                    <span className="relative bg-card px-3 text-xs text-muted uppercase tracking-wider">
                      or set up a password
                    </span>
                  </div>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                {submitError && (
                  <div className="bg-red-500/10 border border-red-500/40 text-red-500 text-xs py-2 px-3 rounded-lg text-center font-medium">
                    {submitError}
                  </div>
                )}

                <div className="space-y-2">
                  <label className="block text-xs font-medium text-muted">
                    New Password
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-2.5 h-4 w-4 text-muted" />
                    <input
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="At least 8 characters"
                      required
                      className="w-full rounded-lg border border-border bg-background pl-9 pr-10 py-2 text-sm outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40 transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-2.5 text-muted hover:text-foreground cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-medium text-muted">
                    Confirm Password
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-2.5 h-4 w-4 text-muted" />
                    <input
                      type={showPassword ? "text" : "password"}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Repeat new password"
                      required
                      className="w-full rounded-lg border border-border bg-background pl-9 pr-10 py-2 text-sm outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40 transition-colors"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-emerald-500/40 hover:bg-emerald-400 disabled:opacity-60 disabled:cursor-not-allowed transition-all active:scale-[0.98] cursor-pointer"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Setting Password...
                    </>
                  ) : isReset ? (
                    "Save New Password"
                  ) : (
                    "Save & Complete Setup"
                  )}
                </button>
              </form>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
