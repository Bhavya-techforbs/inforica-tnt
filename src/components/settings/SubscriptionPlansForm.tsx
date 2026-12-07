"use client";

import React, { useState, useEffect } from "react";
import {
  Check,
  Sparkles,
  ShieldCheck,
  Users,
  CreditCard,
  AlertTriangle,
  Clock,
  ArrowRight,
  Loader2,
  Building2,
  Zap,
  Info,
} from "lucide-react";
import { toast } from "react-hot-toast";
import {
  fetchOrganizationSubscriptionAction,
  selectOrganizationSubscriptionPlanAction,
  type OrganizationSubscriptionInfo,
} from "@/app/actions";
import { SUBSCRIPTION_PLANS, type SubscriptionPlanId, type PlanConfig } from "@/lib/subscription-plans";

interface SubscriptionPlansFormProps {
  onPlanSelected?: () => void;
  isDeactivatedOverlay?: boolean;
}

export default function SubscriptionPlansForm({
  onPlanSelected,
  isDeactivatedOverlay = false,
}: SubscriptionPlansFormProps) {
  const [loading, setLoading] = useState(true);
  const [submittingPlan, setSubmittingPlan] = useState<SubscriptionPlanId | null>(null);
  const [subscription, setSubscription] = useState<OrganizationSubscriptionInfo | null>(null);

  useEffect(() => {
    loadSubscription();
  }, []);

  const loadSubscription = async () => {
    setLoading(true);
    try {
      const res = await fetchOrganizationSubscriptionAction();
      if (res.success && res.subscription) {
        setSubscription(res.subscription);
      } else {
        toast.error(res.error || "Failed to load subscription details.");
      }
    } catch (err: any) {
      console.error(err);
      toast.error("Failed to load subscription status.");
    } finally {
      setLoading(false);
    }
  };

  const handleSelectPlan = async (planId: "FREE" | "STANDARD" | "UNLIMITED") => {
    if (subscription?.planId === planId && subscription.status === "ACTIVE") {
      toast("Your organization is already on this plan.", { icon: "ℹ️" });
      return;
    }

    setSubmittingPlan(planId);
    try {
      const res = await selectOrganizationSubscriptionPlanAction(planId);
      if (res.success) {
        toast.success(res.message || "Subscription activated successfully!");
        await loadSubscription();
        if (onPlanSelected) {
          onPlanSelected();
        }
      } else {
        toast.error(res.error || "Failed to activate subscription plan.");
      }
    } catch (err: any) {
      console.error(err);
      toast.error("Failed to update subscription.");
    } finally {
      setSubmittingPlan(null);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center p-12 space-y-3">
        <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
        <p className="text-sm text-muted">Loading subscription & plan details...</p>
      </div>
    );
  }

  const currentPlan = subscription?.planId || "TRIAL";
  const isExpired = subscription?.isExpired || false;
  const isTrial = subscription?.isTrial || false;
  const memberCount = subscription?.memberCount || 0;
  const maxSeats = subscription?.maxSeats || 3;
  const daysRemaining = subscription?.daysRemaining ?? 14;

  const selectablePlans: ("FREE" | "STANDARD" | "UNLIMITED")[] = ["FREE", "STANDARD", "UNLIMITED"];

  // Seat usage calculation
  const seatPercentage =
    maxSeats >= 999999 ? 0 : Math.min(100, Math.round((memberCount / maxSeats) * 100));

  return (
    <div className="space-y-6">
      {/* Expiration Notice if expired */}
      {isExpired && (
        <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-5 flex items-start gap-3">
          <AlertTriangle className="w-6 h-6 text-red-500 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-red-600 dark:text-red-400">
              14-Day Free Trial Has Ended
            </h3>
            <p className="text-xs text-foreground/80 leading-relaxed">
              Your organization workspace is temporarily paused. <strong>Zero data has been lost</strong> — all your projects, tasks, timesheets, and configurations are safely stored.
              Select any plan below (including our <strong>Starter Free</strong> plan) to immediately reactivate full access.
            </p>
          </div>
        </div>
      )}

      {/* Trial Countdown Banner (if currently in active trial) */}
      {isTrial && !isExpired && (
        <div className="rounded-2xl border border-blue-500/30 bg-gradient-to-r from-blue-500/10 via-indigo-500/10 to-transparent p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500/20 text-blue-600">
                <Clock className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-foreground">
                    14-Day Free Trial Active
                  </h3>
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-blue-500/20 text-blue-600 dark:text-blue-400">
                    {daysRemaining} {daysRemaining === 1 ? "day" : "days"} remaining
                  </span>
                </div>
                <p className="text-xs text-muted mt-0.5">
                  Full administrator access enabled. Milestone reminder notifications sent on days 7, 10, 12, 13, 14, and 15.
                </p>
              </div>
            </div>

            <div className="text-xs text-muted sm:text-right shrink-0">
              Expires on:{" "}
              <strong className="text-foreground">
                {subscription?.trialEndsAt
                  ? new Date(subscription.trialEndsAt).toLocaleDateString(undefined, {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })
                  : "In 14 days"}
              </strong>
            </div>
          </div>
        </div>
      )}

      {/* Current Subscription & Seat Usage Overview Card */}
      {!isDeactivatedOverlay && (
        <div className="rounded-2xl border border-border bg-card p-5 space-y-4 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border">
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                Current Plan
              </span>
              <div className="flex items-center gap-2 mt-1">
                <h2 className="text-xl font-bold text-foreground">
                  {SUBSCRIPTION_PLANS[currentPlan]?.name || currentPlan}
                </h2>
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider ${
                    subscription?.status === "ACTIVE"
                      ? "bg-emerald-500/10 text-emerald-600 border border-emerald-500/30"
                      : subscription?.status === "TRIALING"
                      ? "bg-blue-500/10 text-blue-600 border border-blue-500/30"
                      : "bg-red-500/10 text-red-600 border border-red-500/30"
                  }`}
                >
                  {subscription?.status || "ACTIVE"}
                </span>
              </div>
            </div>

            <div className="text-sm">
              <span className="text-muted text-xs block">Price</span>
              <span className="font-bold text-foreground">
                {SUBSCRIPTION_PLANS[currentPlan]?.priceDisplay || "$0.00 / month"}
              </span>
            </div>
          </div>

          {/* Seat Usage Meter */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 font-medium text-muted">
                <Users className="w-3.5 h-3.5" />
                <span>Team Member Seat Usage</span>
              </span>
              <span className="font-semibold text-foreground">
                {memberCount} / {maxSeats >= 999999 ? "Unlimited" : `${maxSeats} seats`}
              </span>
            </div>

            {maxSeats < 999999 ? (
              <div className="w-full h-2 rounded-full bg-border overflow-hidden">
                <div
                  className={`h-full transition-all duration-500 rounded-full ${
                    seatPercentage >= 100
                      ? "bg-red-500"
                      : seatPercentage >= 80
                      ? "bg-amber-500"
                      : "bg-emerald-500"
                  }`}
                  style={{ width: `${seatPercentage}%` }}
                />
              </div>
            ) : (
              <div className="w-full h-2 rounded-full bg-emerald-500/20 overflow-hidden">
                <div className="h-full bg-emerald-500 rounded-full w-full opacity-60" />
              </div>
            )}

            <div className="flex items-center justify-between text-[11px] text-muted">
              <span>
                {maxSeats >= 999999
                  ? "Unlimited team members can be invited."
                  : `${Math.max(0, maxSeats - memberCount)} seats remaining.`}
              </span>
              {memberCount >= maxSeats && maxSeats < 999999 && (
                <span className="text-red-500 font-semibold">Seat limit reached</span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Plan Selection Cards Header */}
      <div>
        <h2 className="text-base font-bold text-foreground">
          {isDeactivatedOverlay ? "Choose a Plan to Reactivate" : "Available Subscription Plans"}
        </h2>
        <p className="text-xs text-muted mt-0.5">
          Select the tier that best matches your organization&apos;s scale. Switch anytime with zero data loss.
        </p>
      </div>

      {/* Pricing Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {selectablePlans.map((planKey) => {
          const plan = SUBSCRIPTION_PLANS[planKey];
          const isSelected = currentPlan === planKey && subscription?.status === "ACTIVE";
          const isSubmitting = submittingPlan === planKey;

          return (
            <div
              key={planKey}
              className={`relative flex flex-col justify-between rounded-2xl border p-5 transition-all shadow-xs ${
                plan.highlight
                  ? "border-blue-500 bg-blue-500/5 ring-1 ring-blue-500/30"
                  : isSelected
                  ? "border-emerald-500 bg-emerald-500/5 ring-1 ring-emerald-500/30"
                  : "border-border bg-card hover:border-border/80"
              }`}
            >
              {/* Badge for Popular or Ultimate */}
              {plan.badge && (
                <div className="absolute -top-3 right-4">
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wider uppercase shadow-xs ${
                      plan.highlight
                        ? "bg-blue-600 text-white"
                        : "bg-purple-600 text-white"
                    }`}
                  >
                    <Sparkles className="w-2.5 h-2.5" />
                    {plan.badge}
                  </span>
                </div>
              )}

              {/* Card Header & Pricing */}
              <div className="space-y-3">
                <div>
                  <h3 className="text-lg font-bold text-foreground">{plan.name}</h3>
                  <p className="text-xs text-muted mt-1 leading-relaxed min-h-[32px]">
                    {plan.description}
                  </p>
                </div>

                <div className="pt-2 pb-3 border-b border-border">
                  <div className="flex items-baseline gap-1">
                    <span className="text-2xl md:text-3xl font-extrabold tracking-tight text-foreground">
                      {plan.priceDisplay}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 mt-1 text-xs font-semibold text-blue-600 dark:text-blue-400">
                    <Users className="w-3.5 h-3.5" />
                    <span>{plan.seatDisplay}</span>
                  </div>
                </div>

                {/* Features List */}
                <div className="space-y-2 py-2">
                  <span className="text-[11px] font-semibold text-muted uppercase tracking-wider block">
                    What&apos;s Included:
                  </span>
                  <ul className="space-y-2">
                    {plan.features.map((feat, idx) => (
                      <li key={idx} className="flex items-start gap-2 text-xs text-foreground/90">
                        <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Card Action Button */}
              <div className="pt-4 mt-4 border-t border-border">
                {isSelected ? (
                  <button
                    type="button"
                    disabled
                    className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl text-xs font-bold bg-emerald-500/15 text-emerald-600 border border-emerald-500/30 cursor-default"
                  >
                    <Check className="w-4 h-4" />
                    <span>Current Active Plan</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleSelectPlan(planKey)}
                    disabled={isSubmitting || submittingPlan !== null}
                    className={`w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-bold transition-all shadow-sm cursor-pointer ${
                      plan.highlight
                        ? "bg-blue-600 hover:bg-blue-700 text-white"
                        : planKey === "FREE"
                        ? "bg-foreground text-background hover:opacity-90"
                        : "bg-card-subtle hover:bg-border text-foreground border border-border"
                    } ${isSubmitting ? "opacity-75" : ""}`}
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Activating...</span>
                      </>
                    ) : (
                      <>
                        <span>{planKey === "FREE" ? "Select Free Plan" : `Choose ${plan.name}`}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Safety Guarantee Footnote */}
      <div className="rounded-xl border border-border bg-card/60 p-4 flex items-center gap-3 text-xs text-muted">
        <ShieldCheck className="w-5 h-5 text-emerald-500 shrink-0" />
        <div>
          <span className="font-semibold text-foreground">Zero Data Loss Guarantee: </span>
          All existing clients, projects, tasks, timesheets, and work history are permanently preserved. Changing your plan adjusts team seat capacity without altering any past data.
        </div>
      </div>
    </div>
  );
}