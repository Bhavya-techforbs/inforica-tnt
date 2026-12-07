"use client";

import React, { useState } from "react";
import {
  X,
  Check,
  CheckCircle2,
  ShieldCheck,
  Sparkles,
  Clock,
  Users,
  CreditCard,
  ArrowRight,
  Lock,
  Building2,
  Zap,
} from "lucide-react";
import { SUBSCRIPTION_PLANS, TRIAL_MILESTONE_DAYS } from "@/lib/subscription-plans";

interface LegalAndPricingModalsProps {
  initialPricingOpen?: boolean;
  initialTermsOpen?: boolean;
  initialPrivacyOpen?: boolean;
}

export function LegalFooterAndModals({
  className = "",
}: {
  className?: string;
}) {
  const [pricingOpen, setPricingOpen] = useState(false);
  const [termsOpen, setTermsOpen] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);

  return (
    <>
      <footer className={`text-center py-4 ${className}`}>
        <p className="text-[12px] text-muted leading-relaxed max-w-xl mx-auto flex flex-wrap items-center justify-center gap-1.5">
          <span>Review our</span>
          <button
            type="button"
            onClick={() => setTermsOpen(true)}
            className="text-foreground underline hover:text-blue-600 dark:hover:text-blue-400 font-medium cursor-pointer transition-colors"
          >
            Terms Of Use
          </button>
          <span>and</span>
          <button
            type="button"
            onClick={() => setPrivacyOpen(true)}
            className="text-foreground underline hover:text-blue-600 dark:hover:text-blue-400 font-medium cursor-pointer transition-colors"
          >
            Privacy Policy
          </button>
          <span>.</span>
          <button
            type="button"
            onClick={() => setPricingOpen(true)}
            className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 font-semibold hover:underline cursor-pointer transition-colors ml-1"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Explore Pricing & Plans
          </button>
        </p>
      </footer>

      {/* Pricing Modal */}
      {pricingOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-card text-card-foreground border border-border rounded-3xl shadow-2xl max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="flex items-center justify-between p-6 border-b border-border bg-card-subtle">
              <div>
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 text-xs font-semibold mb-1">
                  <Sparkles className="w-3.5 h-3.5" />
                  Transparent SaaS Pricing
                </div>
                <h2 className="text-xl font-bold text-foreground">
                  Subscription Plans & Solutions
                </h2>
                <p className="text-xs text-muted">
                  Every new organization includes a 14-day free trial with unrestricted access. No credit card required.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPricingOpen(false)}
                className="p-2 rounded-xl text-muted hover:text-foreground hover:bg-background/80 transition-colors cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Plans Grid */}
            <div className="p-6 overflow-y-auto space-y-6">
              {/* Milestone Banner */}
              <div className="p-4 rounded-2xl bg-blue-500/5 border border-blue-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div className="flex items-start gap-3">
                  <Clock className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-semibold text-foreground">
                      14-Day Full Testing Period
                    </h4>
                    <p className="text-muted leading-relaxed">
                      You receive full administrator access to test timesheets, projects, department management, and Microsoft SSO. Notifications arrive on days 7, 10, 12, 13, 14, and 15 to assist your subscription choice.
                    </p>
                  </div>
                </div>
                <div className="shrink-0 px-3 py-1.5 rounded-xl bg-blue-600 text-white font-medium text-[11px] text-center">
                  Zero Data Loss
                </div>
              </div>

              {/* Cards Grid */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Free Plan */}
                <div className="rounded-2xl border border-border bg-card p-5 flex flex-col justify-between hover:border-blue-500/40 transition-all shadow-xs">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-muted">
                        Starter
                      </span>
                      <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2.5 py-0.5 rounded-full">
                        Free Forever
                      </span>
                    </div>
                    <div className="mb-2">
                      <span className="text-2xl font-bold text-foreground">$0</span>
                      <span className="text-xs text-muted"> / month</span>
                    </div>
                    <p className="text-xs text-muted mb-4">
                      Perfect for micro-teams, freelancers, and small operations.
                    </p>
                    <div className="p-2.5 rounded-xl bg-card-subtle border border-border/60 text-xs font-semibold text-foreground mb-4 flex items-center gap-2">
                      <Users className="w-4 h-4 text-blue-500" />
                      Up to 3 team members
                    </div>
                    <ul className="space-y-2 text-xs text-muted">
                      <li className="flex items-center gap-2">
                        <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                        Full timesheet tracking
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                        Project & task management
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                        PDF & CSV report exports
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                        No credit card required
                      </li>
                    </ul>
                  </div>
                </div>

                {/* Growth Plan (Popular) */}
                <div className="rounded-2xl border-2 border-blue-500 bg-card p-5 flex flex-col justify-between relative shadow-lg">
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full bg-blue-600 text-white text-[10px] font-bold uppercase tracking-wider shadow-sm">
                    Most Popular
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                        Growth
                      </span>
                      <span className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 bg-blue-500/10 px-2.5 py-0.5 rounded-full">
                        Up to 50 Seats
                      </span>
                    </div>
                    <div className="mb-2">
                      <span className="text-2xl font-bold text-foreground">$3.99</span>
                      <span className="text-xs text-muted"> / month</span>
                    </div>
                    <p className="text-xs text-muted mb-4">
                      For growing businesses requiring team lead hierarchy & custom subdomain.
                    </p>
                    <div className="p-2.5 rounded-xl bg-blue-500/10 border border-blue-500/20 text-xs font-semibold text-foreground mb-4 flex items-center gap-2">
                      <Users className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                      Up to 50 team members
                    </div>
                    <ul className="space-y-2 text-xs text-muted">
                      <li className="flex items-center gap-2">
                        <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                        All Starter Free features
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                        Custom subdomain workspace
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                        Team leads & coordinator roles
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                        Department allocation
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                        Email notifications & reminders
                      </li>
                    </ul>
                  </div>
                </div>

                {/* Enterprise Plan */}
                <div className="rounded-2xl border border-border bg-card p-5 flex flex-col justify-between hover:border-blue-500/40 transition-all shadow-xs">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-muted">
                        Enterprise
                      </span>
                      <span className="text-[11px] font-semibold text-purple-600 dark:text-purple-400 bg-purple-500/10 px-2.5 py-0.5 rounded-full">
                        Unlimited
                      </span>
                    </div>
                    <div className="mb-2">
                      <span className="text-2xl font-bold text-foreground">$11.99</span>
                      <span className="text-xs text-muted"> / month</span>
                    </div>
                    <p className="text-xs text-muted mb-4">
                      Complete enterprise power with Microsoft SSO & Teams integration.
                    </p>
                    <div className="p-2.5 rounded-xl bg-card-subtle border border-border/60 text-xs font-semibold text-foreground mb-4 flex items-center gap-2">
                      <Users className="w-4 h-4 text-purple-500" />
                      Unlimited team members
                    </div>
                    <ul className="space-y-2 text-xs text-muted">
                      <li className="flex items-center gap-2">
                        <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                        All Growth features included
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                        Microsoft Entra Multi-Tenant SSO
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                        Microsoft Teams Bot Integration
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                        Priority email & ticket support
                      </li>
                      <li className="flex items-center gap-2">
                        <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                        Comprehensive audit logs
                      </li>
                    </ul>
                  </div>
                </div>
              </div>

              {/* Inactivity & Zero Data Loss Policy */}
              <div className="p-4 rounded-2xl bg-card-subtle border border-border text-xs text-muted space-y-1.5">
                <div className="flex items-center gap-2 font-semibold text-foreground">
                  <ShieldCheck className="w-4 h-4 text-emerald-500" />
                  <span>Guaranteed Zero Data Loss</span>
                </div>
                <p className="leading-relaxed">
                  If an organization does not choose a plan upon expiration of the 14-day trial, the workspace is temporarily paused until any plan (including Starter Free) is chosen. All employee timesheets, project history, and configurations are securely preserved indefinitely.
                </p>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-border bg-card-subtle flex items-center justify-end">
              <button
                type="button"
                onClick={() => setPricingOpen(false)}
                className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs transition-colors cursor-pointer"
              >
                Close Pricing
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Terms of Use Modal */}
      {termsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-card text-card-foreground border border-border rounded-3xl shadow-2xl max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between p-6 border-b border-border bg-card-subtle">
              <div>
                <h3 className="text-lg font-bold text-foreground">Terms Of Use</h3>
                <p className="text-xs text-muted">
                  Terms governing workspace registration, subscriptions, and acceptable use.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTermsOpen(false)}
                className="p-2 rounded-xl text-muted hover:text-foreground hover:bg-background/80 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto space-y-4 text-xs text-muted leading-relaxed">
              <div>
                <h4 className="font-semibold text-foreground text-sm mb-1">
                  1. Organization Registration & Dedicated Workspaces
                </h4>
                <p>
                  By creating a company workspace, the registering administrator agrees to provide accurate company and contact information. Each workspace is assigned a distinct subdomain providing multi-tenant isolation.
                </p>
              </div>

              <div>
                <h4 className="font-semibold text-foreground text-sm mb-1">
                  2. 14-Day Free Evaluation Period
                </h4>
                <p>
                  Every newly registered organization receives an unrestricted 14-day evaluation period. All features—including timesheet tracking, team creation, and Microsoft Entra SSO—are active during this evaluation.
                </p>
              </div>

              <div>
                <h4 className="font-semibold text-foreground text-sm mb-1">
                  3. Subscription Tiers & Inactivity Policy
                </h4>
                <p>
                  Upon conclusion of the 14-day evaluation, the organization may select Starter Free ($0/mo, up to 3 seats), Growth ($3.99/mo, up to 50 seats), or Enterprise ($11.99/mo, unlimited seats). If no plan is selected, the workspace is placed on hold without any loss of timesheet or organizational data until a plan is confirmed.
                </p>
              </div>

              <div>
                <h4 className="font-semibold text-foreground text-sm mb-1">
                  4. User Conduct & Security
                </h4>
                <p>
                  Administrators are responsible for managing employee invitations, credential security, and role assignments within their tenant workspace.
                </p>
              </div>
            </div>
            <div className="p-4 border-t border-border bg-card-subtle flex items-center justify-end">
              <button
                type="button"
                onClick={() => setTermsOpen(false)}
                className="px-5 py-2.5 rounded-xl bg-foreground text-background font-medium text-xs transition-colors cursor-pointer"
              >
                Understood
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Privacy Policy Modal */}
      {privacyOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-card text-card-foreground border border-border rounded-3xl shadow-2xl max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between p-6 border-b border-border bg-card-subtle">
              <div>
                <h3 className="text-lg font-bold text-foreground">Privacy Policy</h3>
                <p className="text-xs text-muted">
                  How we protect your organization data, timesheets, and tenant credentials.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPrivacyOpen(false)}
                className="p-2 rounded-xl text-muted hover:text-foreground hover:bg-background/80 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto space-y-4 text-xs text-muted leading-relaxed">
              <div>
                <h4 className="font-semibold text-foreground text-sm mb-1">
                  1. Tenant Isolation & Data Segregation
                </h4>
                <p>
                  Each organization’s data is strictly partitioned by unique organization identifiers and scoped routing. No organization can view, query, or access records belonging to another tenant.
                </p>
              </div>

              <div>
                <h4 className="font-semibold text-foreground text-sm mb-1">
                  2. Employee Timesheets & Task Information
                </h4>
                <p>
                  Timesheet records, project budgets, and task tracking data entered into the system belong solely to your organization. Data is retained securely and is never shared, sold, or utilized for external marketing.
                </p>
              </div>

              <div>
                <h4 className="font-semibold text-foreground text-sm mb-1">
                  3. Authentication & Microsoft SSO Tokens
                </h4>
                <p>
                  When utilizing Microsoft Entra SSO, access tokens and claims are handled exclusively through secure server-side exchanges. Passwords are cryptographically salted and hashed.
                </p>
              </div>

              <div>
                <h4 className="font-semibold text-foreground text-sm mb-1">
                  4. Data Retention & Zero-Data-Loss Guarantee
                </h4>
                <p>
                  All project records, employee profiles, and timesheets are retained securely even if an account is paused between subscriptions. You retain the right to export your reports at any time.
                </p>
              </div>
            </div>
            <div className="p-4 border-t border-border bg-card-subtle flex items-center justify-end">
              <button
                type="button"
                onClick={() => setPrivacyOpen(false)}
                className="px-5 py-2.5 rounded-xl bg-foreground text-background font-medium text-xs transition-colors cursor-pointer"
              >
                Close Policy
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
