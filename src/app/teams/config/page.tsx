"use client";

import { useEffect, useState } from "react";
import { Clock, Check } from "lucide-react";

export default function TeamsConfigPage() {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    // Dynamic load of Teams JS SDK if available in window or initialize config
    if (typeof window !== "undefined") {
      const script = document.createElement("script");
      script.src = "https://res.cdn.office.net/teams-js/2.19.0/js/MicrosoftTeams.min.js";
      script.onload = () => {
        const microsoftTeams = (window as any).microsoftTeams;
        if (microsoftTeams) {
          microsoftTeams.app.initialize().then(() => {
            microsoftTeams.pages.config.registerOnSaveHandler((saveEvent: any) => {
              const host = window.location.origin;
              microsoftTeams.pages.config.setConfig({
                suggestedDisplayName: "Timeaura",
                entityId: "timeaura_tab",
                contentUrl: `${host}/teams/tab`,
                websiteUrl: `${host}/`
              });
              saveEvent.notifySuccess();
            });
            microsoftTeams.pages.config.setValidityState(true);
            setIsReady(true);
          }).catch((err: any) => {
            console.warn("Teams SDK init error:", err);
            setIsReady(true);
          });
        } else {
          setIsReady(true);
        }
      };
      document.head.appendChild(script);
    }
  }, []);

  return (
    <div className="min-h-screen bg-background text-foreground flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-card border border-border p-8 rounded-2xl shadow-xl text-center">
        <div className="w-16 h-16 bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 rounded-2xl flex items-center justify-center mx-auto mb-4">
          <Clock className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-bold text-foreground mb-2">Timeaura Tab Setup</h2>
        <p className="text-sm text-muted mb-6">
          Click <strong>Save</strong> below to add Timeaura time tracking, tasks, and timesheets to this Microsoft Teams channel.
        </p>
        <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-4 text-xs text-foreground text-left space-y-2">
          <p className="font-semibold text-emerald-400 flex items-center gap-1.5">
            <Check className="w-4 h-4 text-emerald-500" /> Included in this Tab:
          </p>
          <ul className="list-disc ml-5 space-y-1 text-muted">
            <li>Daily Attendance &amp; Clock In / Out</li>
            <li>Assigned Tasks &amp; Quick Time Logging</li>
            <li>Weekly Timesheet Status</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
