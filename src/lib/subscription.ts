import prisma from "@/lib/db";
import { addNotification } from "@/lib/notifications";
import {
  type SubscriptionPlanId,
  type PlanConfig,
  SUBSCRIPTION_PLANS,
  TRIAL_MILESTONE_DAYS,
} from "./subscription-plans";

export type { SubscriptionPlanId, PlanConfig };
export { SUBSCRIPTION_PLANS, TRIAL_MILESTONE_DAYS };

export async function syncOrganizationTrialAndNotifications(organizationId: string) {
  try {
    const org = await prisma.organization.findUnique({
      where: { id: organizationId },
      select: {
        id: true,
        name: true,
        createdAt: true,
        subscriptionPlan: true,
        subscriptionStatus: true,
        trialEndsAt: true,
        lastTrialNotificationDay: true,
      },
    });

    if (!org) return null;

    // Only process trial notifications if on TRIAL plan
    if (org.subscriptionPlan !== "TRIAL") {
      return org;
    }

    const now = Date.now();
    const createdTime = new Date(org.createdAt).getTime();
    const daysElapsed = Math.floor((now - createdTime) / (24 * 60 * 60 * 1000));
    const lastNotif = org.lastTrialNotificationDay || 0;

    // Find all organization admins to receive notifications
    const admins = await prisma.employee.findMany({
      where: {
        organizationId: org.id,
        role: { contains: "admin" },
      },
      select: { id: true },
    });

    let highestTriggeredDay = lastNotif;

    for (const milestone of TRIAL_MILESTONE_DAYS) {
      if (daysElapsed >= milestone && lastNotif < milestone) {
        highestTriggeredDay = milestone;
        let message = "";

        if (milestone === 7) {
          message = `Your 14-day Free Trial for '${org.name}' is 50% complete (7 days left). Please review our subscription plans to select what fits your team.`;
        } else if (milestone === 10) {
          message = `4 days remaining in your Free Trial for '${org.name}'. Choose a plan (Free, $3.99/mo, or $11.99/mo) anytime to ensure uninterrupted access.`;
        } else if (milestone === 12) {
          message = `Only 2 days remaining in your Free Trial for '${org.name}'. Select your subscription plan to keep your workspace active.`;
        } else if (milestone === 13) {
          message = `Final 24 hours of your Free Trial for '${org.name}'. Choose your subscription plan now to avoid temporary workspace deactivation.`;
        } else if (milestone === 14) {
          message = `Today is the final day of your Free Trial for '${org.name}'. Please choose a plan (Free up to 3 members, or paid) today.`;
        } else if (milestone === 15) {
          message = `Your 14-day Free Trial for '${org.name}' has ended. Please select a plan to reactivate your workspace. All your data is safely preserved.`;
        }

        if (message) {
          await Promise.all(
            admins.map((admin) => addNotification(admin.id, message))
          );
        }
      }
    }

    // Calculate trial end date if not set (default 14 days from creation)
    const computedTrialEnd = org.trialEndsAt
      ? new Date(org.trialEndsAt)
      : new Date(createdTime + 14 * 24 * 60 * 60 * 1000);
    const trialEnded = computedTrialEnd.getTime() < now;
    const shouldExpire = trialEnded && org.subscriptionStatus === "TRIALING";

    const updatePayload: any = {};
    if (!org.trialEndsAt) {
      updatePayload.trialEndsAt = computedTrialEnd;
    }
    if (highestTriggeredDay > lastNotif) {
      updatePayload.lastTrialNotificationDay = highestTriggeredDay;
    }
    if (shouldExpire) {
      updatePayload.subscriptionStatus = "EXPIRED";
    }

    if (Object.keys(updatePayload).length > 0) {
      await prisma.organization.update({
        where: { id: org.id },
        data: updatePayload,
      });
    }

    return org;
  } catch (error) {
    console.error("Error in syncOrganizationTrialAndNotifications:", error);
    return null;
  }
}

export async function checkOrganizationSeatLimit(organizationId: string): Promise<{
  allowed: boolean;
  currentCount: number;
  maxSeats: number;
  planId: SubscriptionPlanId;
  planName: string;
  isExpired: boolean;
  message?: string;
}> {
  const org = await prisma.organization.findUnique({
    where: { id: organizationId },
    select: {
      id: true,
      name: true,
      subscriptionPlan: true,
      subscriptionStatus: true,
      maxSeats: true,
      trialEndsAt: true,
      createdAt: true,
    },
  });

  if (!org) {
    return {
      allowed: true,
      currentCount: 0,
      maxSeats: 999999,
      planId: "UNLIMITED",
      planName: "Enterprise",
      isExpired: false,
    };
  }

  // Check if trial has expired
  const now = Date.now();
  const trialExpired =
    org.subscriptionPlan === "TRIAL" &&
    ((org.trialEndsAt && new Date(org.trialEndsAt).getTime() < now) ||
      org.subscriptionStatus === "EXPIRED");

  if (org.subscriptionStatus === "EXPIRED" || trialExpired) {
    return {
      allowed: false,
      currentCount: 0,
      maxSeats: 0,
      planId: (org.subscriptionPlan as SubscriptionPlanId) || "TRIAL",
      planName: "Trial Expired",
      isExpired: true,
      message:
        "Your organization's 14-day Free Trial has expired. Please select a subscription plan (Free or Paid) to reactivate your workspace.",
    };
  }

  // Count active employees in the organization
  const currentCount = await prisma.employee.count({
    where: { organizationId },
  });

  const planId = (org.subscriptionPlan as SubscriptionPlanId) || "TRIAL";
  const plan = SUBSCRIPTION_PLANS[planId] || SUBSCRIPTION_PLANS.TRIAL;
  const maxSeats = org.maxSeats || plan.seatLimit;

  if (currentCount >= maxSeats) {
    let upgradeMessage = "";
    if (planId === "FREE") {
      upgradeMessage = `You have reached the 3-member limit for the Free Plan (${currentCount}/${maxSeats}). Upgrade to Growth ($3.99/mo) to invite up to 50 members.`;
    } else if (planId === "STANDARD") {
      upgradeMessage = `You have reached the 50-member limit for the Growth Plan (${currentCount}/${maxSeats}). Upgrade to Enterprise ($11.99/mo) for unlimited team members.`;
    } else {
      upgradeMessage = `Seat limit of ${maxSeats} reached for your organization.`;
    }

    return {
      allowed: false,
      currentCount,
      maxSeats,
      planId,
      planName: plan.name,
      isExpired: false,
      message: upgradeMessage,
    };
  }

  return {
    allowed: true,
    currentCount,
    maxSeats,
    planId,
    planName: plan.name,
    isExpired: false,
  };
}
