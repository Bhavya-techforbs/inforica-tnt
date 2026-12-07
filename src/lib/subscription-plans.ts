export type SubscriptionPlanId = "TRIAL" | "FREE" | "STANDARD" | "UNLIMITED";

export interface PlanConfig {
  id: SubscriptionPlanId;
  name: string;
  priceMonthly: number;
  priceDisplay: string;
  seatLimit: number;
  seatDisplay: string;
  description: string;
  features: string[];
  highlight?: boolean;
  badge?: string;
}

export const SUBSCRIPTION_PLANS: Record<SubscriptionPlanId, PlanConfig> = {
  TRIAL: {
    id: "TRIAL",
    name: "14-Day Free Trial",
    priceMonthly: 0,
    priceDisplay: "Free for 14 Days",
    seatLimit: 999999,
    seatDisplay: "Full Unrestricted Access",
    description: "Complete administrator testing access with all features enabled.",
    features: [
      "14 Days Full Access",
      "Unlimited Team Members during trial",
      "All Projects & Task Tracking",
      "Full Timesheet Approvals",
      "Microsoft Entra SSO & Teams Testing",
      "Comprehensive Reports & Exports",
    ],
  },
  FREE: {
    id: "FREE",
    name: "Starter Free",
    priceMonthly: 0,
    priceDisplay: "Free Forever",
    seatLimit: 3,
    seatDisplay: "Up to 3 team members",
    description: "Ideal for micro-teams, freelancers, and small businesses.",
    features: [
      "Up to 3 team members",
      "Full Timesheet Management",
      "Project & Task Management",
      "Standard Approval Workflows",
      "PDF & CSV Report Export",
      "No Credit Card Required",
    ],
  },
  STANDARD: {
    id: "STANDARD",
    name: "Growth",
    priceMonthly: 3.99,
    priceDisplay: "$3.99 / month",
    seatLimit: 50,
    seatDisplay: "Up to 50 team members",
    description: "Designed for growing organizations needing scalable workforce management.",
    features: [
      "Up to 50 team members",
      "All Starter Free features",
      "Team Leads & Manager Roles",
      "Department Allocation",
      "Custom Subdomain Workspace",
      "Granular Email Notifications",
    ],
    highlight: true,
    badge: "Most Popular",
  },
  UNLIMITED: {
    id: "UNLIMITED",
    name: "Enterprise Unlimited",
    priceMonthly: 11.99,
    priceDisplay: "$11.99 / month",
    seatLimit: 999999,
    seatDisplay: "Unlimited team members",
    description: "Maximum power and unlimited scalability for enterprise teams.",
    features: [
      "Unlimited team members",
      "All Growth features",
      "Microsoft Entra Multi-Tenant SSO",
      "Microsoft Teams Bot Integration",
      "Priority Email & Ticket Support",
      "Advanced Audit Logs & Reports",
    ],
    badge: "Ultimate",
  },
};

export const TRIAL_MILESTONE_DAYS = [7, 10, 12, 13, 14, 15] as const;
