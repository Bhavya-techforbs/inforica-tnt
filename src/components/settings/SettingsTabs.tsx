"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import ProfileForm from "./ProfileForm";
import NotificationForm from "./NotificationForm";
import SecurityForm from "./SecurityForm";
import CustomizeDashboardForm from "./CustomizeDashboardForm";
import OrganizationForm from "./OrganizationForm";
import SubscriptionPlansForm from "./SubscriptionPlansForm";
import TeamsIntegrationSettings from "@/components/TeamsIntegrationSettings";
import { useUser } from "@/components/UserProvider";

type TabKey = "profile" | "organization" | "subscription" | "notification" | "security" | "customize-dashboard" | "teams";

const baseTabs: { key: TabKey; label: string }[] = [
  { key: "profile", label: "Profile" },
  { key: "notification", label: "Notification" },
  { key: "security", label: "Security" },
  { key: "customize-dashboard", label: "Customize Dashboard" },
];

export default function SettingsTabs() {
  const { user } = useUser();
  const searchParams = useSearchParams();
  const [activeTab, setActiveTab] = useState<TabKey>("profile");

  const roles = (user?.role || "").toLowerCase().split(",").map(r => r.trim());
  const isAdmin = roles.includes("admin") || roles.includes("super_admin") || roles.includes("superadmin") || roles.some(r => r.includes("admin"));
  const tabs = isAdmin
    ? [
        { key: "profile" as TabKey, label: "Profile" },
        { key: "organization" as TabKey, label: "Organization" },
        { key: "subscription" as TabKey, label: "Subscription & Plans" },
        { key: "notification" as TabKey, label: "Notification" },
        { key: "security" as TabKey, label: "Security" },
        { key: "customize-dashboard" as TabKey, label: "Customize Dashboard" },
        { key: "teams" as TabKey, label: "MS Teams" },
      ]
    : baseTabs;

  useEffect(() => {
    const tabFromQuery = searchParams.get("tab") as TabKey | null;
    if (tabFromQuery && ["profile", "organization", "subscription", "notification", "security", "customize-dashboard", "teams"].includes(tabFromQuery)) {
      if ((tabFromQuery === "organization" || tabFromQuery === "subscription") && !isAdmin) return;
      setActiveTab(tabFromQuery);
    }
  }, [searchParams, isAdmin]);

  return (
    <div className="max-w-4xl mx-auto space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl md:text-2xl font-semibold">
          Settings
        </h1>
      </div>

      <div className="rounded-2xl border border-border bg-card/95 shadow-sm">
        {/* Tabs header */}
        <div className="flex border-b border-border px-4 pt-3 overflow-x-auto">
          <div className="inline-flex rounded-full bg-background/60 p-1">
            {tabs.map((tab) => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`px-3 py-1.5 text-xs md:text-sm font-medium rounded-full transition-colors whitespace-nowrap cursor-pointer ${
                  activeTab === tab.key
                    ? "bg-blue-600 text-white font-semibold shadow-sm"
                    : "text-muted hover:text-foreground"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Tab content */}
        <div className="p-4 md:p-6">
          {activeTab === "profile" && <ProfileForm />}
          {activeTab === "organization" && isAdmin && <OrganizationForm />}
          {activeTab === "subscription" && isAdmin && <SubscriptionPlansForm />}
          {activeTab === "notification" && <NotificationForm />}
          {activeTab === "security" && <SecurityForm />}
          {activeTab === "customize-dashboard" && <CustomizeDashboardForm />}
          {activeTab === "teams" && isAdmin && <TeamsIntegrationSettings />}
        </div>
      </div>
    </div>
  );
}
