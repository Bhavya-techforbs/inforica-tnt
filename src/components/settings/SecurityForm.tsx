// src/components/settings/SecurityForm.tsx
"use client";

import { FormEvent, useState, useEffect, ChangeEvent } from "react";
import { SecurityPayload } from "@/lib/settings";
import { updateAdminSecurityAction, requestPasswordResetAction } from "@/app/actions";
import { useUser } from "@/components/UserProvider";
import { toast } from "react-hot-toast";
import { KeyRound, Mail, Loader2, CheckCircle, AlertCircle, X } from "lucide-react";

export default function SecurityForm() {
  const { user, refreshUser } = useUser();
  const [form, setForm] = useState<SecurityPayload>({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
    twoFactorEnabled: false,
  });

  useEffect(() => {
    if (user) {
      setForm((prev) => ({
        ...prev,
        twoFactorEnabled: !!user.twoFactorEnabled,
      }));
    }
  }, [user]);

  const [saving, setSaving] = useState(false);
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);
  const [resetSent, setResetSent] = useState(false);

  function handleChange(e: ChangeEvent<HTMLInputElement>) {
    const { name, value, type, checked } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!user) return;

    // If changing password, validate password fields
    if (form.newPassword || form.confirmPassword || form.currentPassword) {
      if (!form.currentPassword) {
        toast.error("Please enter your current password to set a new password.");
        return;
      }

      if (form.newPassword.length < 8) {
        toast.error("New password must be at least 8 characters long.");
        return;
      }

      if (form.newPassword !== form.confirmPassword) {
        toast.error("New password and confirm password must match.");
        return;
      }
    }

    setSaving(true);
    try {
      const payload: { currentPassword?: string; password?: string; twoFactorEnabled: boolean } = {
        twoFactorEnabled: form.twoFactorEnabled,
      };

      if (form.newPassword) {
        payload.currentPassword = form.currentPassword;
        payload.password = form.newPassword;
      }

      await updateAdminSecurityAction(user.id, payload);
      await refreshUser();

      toast.success("Security settings updated successfully.");
      setForm((prev) => ({
        ...prev,
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      }));
    } catch (err: any) {
      toast.error(err.message || "Failed to update security settings");
    } finally {
      setSaving(false);
    }
  }

  async function handleSendResetEmail() {
    if (!user?.email) {
      toast.error("No email associated with this account.");
      return;
    }

    setSendingReset(true);
    try {
      const res = await requestPasswordResetAction(user.email);
      if (res.success) {
        setResetSent(true);
        toast.success(`Password reset link sent to ${user.email}`);
      } else {
        toast.error(res.error || "Failed to send password reset email.");
      }
    } catch (err: any) {
      toast.error(err.message || "An unexpected error occurred.");
    } finally {
      setSendingReset(false);
    }
  }

  return (
    <>
      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-muted">
                Current password
              </label>
              <button
                type="button"
                onClick={() => {
                  setResetSent(false);
                  setShowForgotModal(true);
                }}
                className="text-[11px] text-emerald-500 hover:text-emerald-400 font-medium transition-colors cursor-pointer"
              >
                Forgot password?
              </button>
            </div>
            <input
              type="password"
              name="currentPassword"
              value={form.currentPassword}
              onChange={handleChange}
              placeholder="••••••••"
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-emerald-500/60"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-muted">
              New password
            </label>
            <input
              type="password"
              name="newPassword"
              value={form.newPassword}
              onChange={handleChange}
              placeholder="At least 8 characters"
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-emerald-500/60"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-muted">
              Confirm new password
            </label>
            <input
              type="password"
              name="confirmPassword"
              value={form.confirmPassword}
              onChange={handleChange}
              placeholder="Repeat new password"
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-emerald-500/60"
            />
          </div>
        </div>

        <div className="flex items-center justify-between rounded-xl border border-border bg-background/60 px-3 py-2.5">
          <div>
            <p className="text-sm font-medium">
              Two‑factor authentication
            </p>
            <p className="text-xs text-muted">
              Add an extra layer of security to your account.
            </p>
          </div>

          <label className="relative inline-flex items-center cursor-pointer">
            <span className="sr-only">Enable two-factor authentication</span>

            {/* peer checkbox */}
            <input
              type="checkbox"
              name="twoFactorEnabled"
              checked={form.twoFactorEnabled}
              onChange={handleChange}
              className="sr-only peer"
            />

            {/* track + knob */}
            <div
              className="
                w-9 h-5
                bg-muted
                rounded-full
                transition-colors
                peer-checked:bg-emerald-500
                relative
                after:content-['']
                after:absolute
                after:top-[2px]
                after:left-[2px]
                after:h-4
                after:w-4
                after:rounded-full
                after:bg-background
                after:shadow
                after:transition-all
                peer-checked:after:translate-x-4
              "
            />
          </label>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center justify-center rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-emerald-400 disabled:opacity-60 transition-colors cursor-pointer"
          >
            {saving ? "Saving..." : "Save changes"}
          </button>
        </div>
      </form>

      {/* Forgot Password Reset Modal */}
      {showForgotModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-200">
          <div className="relative w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-2xl space-y-4">
            <button
              onClick={() => setShowForgotModal(false)}
              className="absolute right-4 top-4 rounded-lg p-1 text-muted hover:text-foreground hover:bg-muted/50 transition-colors"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-500">
                <KeyRound className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-lg font-semibold">Forgot Current Password?</h3>
                <p className="text-xs text-muted">Password reset assistance</p>
              </div>
            </div>

            {resetSent ? (
              <div className="space-y-4">
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-center">
                  <CheckCircle className="h-7 w-7 text-emerald-500 mx-auto mb-2" />
                  <p className="text-sm font-medium text-foreground mb-1">
                    Reset Link Sent!
                  </p>
                  <p className="text-xs text-muted">
                    We sent a secure password reset link to <strong>{user?.email}</strong>. Please check your inbox.
                  </p>
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setShowForgotModal(false)}
                    className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-400 transition-colors cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-xs text-muted leading-relaxed">
                  We can send a secure password reset link to your registered email address (<strong className="text-foreground">{user?.email}</strong>). You will be able to set a new password without needing your current password.
                </p>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowForgotModal(false)}
                    className="rounded-lg border border-border bg-background px-4 py-2 text-sm text-foreground hover:bg-muted transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={sendingReset}
                    onClick={handleSendResetEmail}
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-emerald-400 disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    {sendingReset ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Sending...
                      </>
                    ) : (
                      <>
                        <Mail className="h-4 w-4" />
                        Send Reset Link
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
