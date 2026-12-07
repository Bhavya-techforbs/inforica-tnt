"use client";

import { useEffect, useState } from "react";
import { getTeamsStatusAction, generateTeamsPairingCodeAction, unlinkTeamsAction } from "@/app/actions";
import toast from "react-hot-toast";
import { Download, Copy, Check, Unlink, KeyRound, HelpCircle, Terminal, Globe, Bot, RotateCcw, Edit3 } from "lucide-react";

export default function TeamsIntegrationSettings() {
  const [status, setStatus] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [pairingCode, setPairingCode] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  
  // Editable domain / URLs state
  const [origin, setOrigin] = useState("");
  const [customBaseUrl, setCustomBaseUrl] = useState("");
  const [tabUrl, setTabUrl] = useState("");
  const [botUrl, setBotUrl] = useState("");

  const loadStatus = async () => {
    try {
      const res: any = await getTeamsStatusAction();
      if (res && res.success) {
        setStatus(res);
        if (res.pairingCode) {
          setPairingCode(res.pairingCode);
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (typeof window !== "undefined") {
      const currentOrigin = window.location.origin;
      setOrigin(currentOrigin);

      const savedBase = localStorage.getItem("timeaura_teams_custom_domain");
      const initialBase = savedBase || currentOrigin;
      setCustomBaseUrl(initialBase);
      setTabUrl(`${initialBase}/teams/tab`);
      setBotUrl(`${initialBase}/api/teams/bot`);
    }
    loadStatus();
  }, []);

  const handleBaseUrlChange = (newBase: string) => {
    setCustomBaseUrl(newBase);
    const cleanBase = newBase.replace(/\/+$/, "");
    setTabUrl(`${cleanBase}/teams/tab`);
    setBotUrl(`${cleanBase}/api/teams/bot`);
    if (typeof window !== "undefined") {
      localStorage.setItem("timeaura_teams_custom_domain", newBase);
    }
  };

  const handleResetDomain = () => {
    if (origin) {
      handleBaseUrlChange(origin);
      toast.success("Reset URLs to current domain.");
    }
  };

  const handleGenerateCode = async () => {
    setGenerating(true);
    try {
      const res = await generateTeamsPairingCodeAction();
      if (res && res.success) {
        setPairingCode(res.code);
        toast.success("New 6-digit pairing code generated!");
        loadStatus();
      } else {
        toast.error(res.error || "Failed to generate code");
      }
    } catch (err: any) {
      toast.error(err.message || "Error");
    } finally {
      setGenerating(false);
    }
  };

  const handleUnlink = async () => {
    if (!confirm("Are you sure you want to disconnect Microsoft Teams from this account?")) return;
    try {
      const res = await unlinkTeamsAction();
      if (res && res.success) {
        toast.success("Disconnected Microsoft Teams.");
        setPairingCode(null);
        loadStatus();
      } else {
        toast.error(res.error || "Failed to disconnect");
      }
    } catch (err: any) {
      toast.error(err.message || "Error");
    }
  };

  const copyToClipboard = (text: string, key: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast.success(`Copied ${label} to clipboard!`);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const encodedBase = encodeURIComponent(customBaseUrl || origin);
  const zipDownloadUrl = `/api/teams/manifest?format=zip&baseUrl=${encodedBase}`;
  const jsonDownloadUrl = `/api/teams/manifest?format=json&baseUrl=${encodedBase}`;

  return (
    <div className="space-y-6">
      
      {/* Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-border">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 flex items-center justify-center font-bold">
            <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
              <path d="M19.5 7.5h-5a.75.75 0 0 1-.75-.75V2.25A2.25 2.25 0 0 0 11.5 0h-7A2.25 2.25 0 0 0 2.25 2.25v19.5A2.25 2.25 0 0 0 4.5 24h15a2.25 2.25 0 0 0 2.25-2.25V9.75a2.25 2.25 0 0 0-2.25-2.25ZM7.5 15H6v-6h1.5v6Zm4.5 0h-1.5V9h1.5v6Zm4.5 0H15V9h1.5v6Z"/>
            </svg>
          </div>
          <div>
            <h3 className="text-base md:text-lg font-bold text-foreground flex items-center gap-2">
              Microsoft Teams Integration
              <span className={`text-xs px-2.5 py-0.5 rounded-full font-medium ${
                status?.isLinked 
                  ? "bg-emerald-500/10 text-emerald-500 border border-emerald-500/30" 
                  : "bg-amber-500/10 text-amber-400 border border-amber-500/30"
              }`}>
                {status?.isLinked ? "● Connected" : "○ Not Connected"}
              </span>
            </h3>
            <p className="text-xs text-muted mt-0.5">
              Access Timeaura as a Teams Tab and trigger actions via Bot commands using your web app credentials.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <a
            href={zipDownloadUrl}
            download="TimeauraTeamsApp.zip"
            className="text-xs bg-emerald-500 hover:bg-emerald-400 text-white font-semibold px-4 py-2 rounded-xl shadow-sm transition flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Download Teams App Package (.zip)
          </a>
          <a
            href={jsonDownloadUrl}
            download="manifest.json"
            className="text-xs bg-background border border-border hover:bg-card text-muted hover:text-foreground px-3 py-2 rounded-xl font-medium transition flex items-center gap-1"
          >
            .json
          </a>
        </div>
      </div>

      {/* Connection & Pairing Card */}
      <div className="rounded-xl border border-border bg-background/50 p-5">
        {status?.isLinked ? (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-emerald-500 uppercase tracking-wider flex items-center gap-1.5">
                <Check className="w-4 h-4" /> Connected to MS Teams
              </p>
              <p className="text-sm text-foreground mt-1">
                Teams User: <strong className="text-foreground">{status.teamsUserName || status.teamsUserId}</strong>
              </p>
              <p className="text-xs text-muted mt-0.5">
                Connected on {new Date(status.createdAt).toLocaleDateString()}
              </p>
            </div>
            <button
              onClick={handleUnlink}
              className="text-xs bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/30 px-4 py-2 rounded-xl font-semibold transition cursor-pointer flex items-center gap-1.5"
            >
              <Unlink className="w-3.5 h-3.5" /> Disconnect Teams
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h4 className="text-sm font-bold text-foreground">Connect MS Teams Bot</h4>
                <p className="text-xs text-muted mt-0.5">
                  Generate a 6-digit pairing code to securely link your Timeaura account with MS Teams.
                </p>
              </div>
              <button
                onClick={handleGenerateCode}
                disabled={generating}
                className="bg-emerald-500 hover:bg-emerald-400 text-white text-xs font-semibold px-4 py-2 rounded-xl shadow-sm transition disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
              >
                <KeyRound className="w-3.5 h-3.5" />
                {generating ? "Generating..." : pairingCode ? "Generate New Code" : "Generate Pairing Code"}
              </button>
            </div>

            {pairingCode && (
              <div className="mt-3 p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-xl flex items-center justify-between">
                <div>
                  <p className="text-xs text-emerald-400 font-medium">
                    Your 6-Digit Bot Pairing Code (Valid for 15 min):
                  </p>
                  <div className="text-2xl font-mono font-black text-foreground tracking-widest mt-1">
                    {pairingCode}
                  </div>
                  <p className="text-xs text-muted mt-1">
                    In MS Teams chat with the bot, send: <code className="bg-background border border-border px-1.5 py-0.5 rounded font-mono text-emerald-400">#link {pairingCode}</code>
                  </p>
                </div>
                <button
                  onClick={() => copyToClipboard(`#link ${pairingCode}`, "pairing_code", "pairing command")}
                  className="text-xs bg-emerald-500 hover:bg-emerald-400 text-white font-semibold px-3 py-1.5 rounded-lg transition cursor-pointer flex items-center gap-1"
                >
                  {copiedKey === "pairing_code" ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  Copy Command
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Domain / Endpoint Configuration Box */}
      <div className="rounded-xl border border-border bg-background/50 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h4 className="text-sm font-bold text-foreground flex items-center gap-1.5">
              <Edit3 className="w-4 h-4 text-emerald-500" />
              App Domain &amp; Endpoints Configuration
            </h4>
            <p className="text-xs text-muted mt-0.5">
              Set your live domain, ngrok tunnel, or staging URL. The downloaded <code className="text-emerald-400 font-mono">manifest.json</code> will automatically use this domain.
            </p>
          </div>
          {customBaseUrl !== origin && (
            <button
              onClick={handleResetDomain}
              className="text-xs bg-card hover:bg-background border border-border text-muted hover:text-foreground px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" /> Reset to Current Host
            </button>
          )}
        </div>

        {/* Base Domain Input */}
        <div>
          <label className="block text-xs font-semibold text-muted uppercase tracking-wider mb-1.5">
            Public Base Domain / Host URL
          </label>
          <input
            type="text"
            value={customBaseUrl}
            onChange={(e) => handleBaseUrlChange(e.target.value)}
            placeholder="https://app.timeaura.com or https://xxxx.ngrok-free.app"
            className="w-full rounded-lg border border-border bg-card px-3.5 py-2 text-xs md:text-sm font-mono text-foreground placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-emerald-500/60"
          />
        </div>

        {/* Editable Tab URL & Bot URL */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs pt-1">
          <div className="p-3.5 rounded-xl border border-border bg-card space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-muted font-medium flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-emerald-500" /> MS Teams Tab URL
              </label>
              <button 
                onClick={() => copyToClipboard(tabUrl, "tab_url", "Tab URL")}
                className="text-emerald-400 hover:text-emerald-300 font-semibold flex items-center gap-1 cursor-pointer"
              >
                {copiedKey === "tab_url" ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                Copy
              </button>
            </div>
            <input
              type="text"
              value={tabUrl}
              onChange={(e) => setTabUrl(e.target.value)}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs font-mono text-foreground focus:outline-none focus:ring-1 focus:ring-emerald-500/60"
            />
          </div>

          <div className="p-3.5 rounded-xl border border-border bg-card space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-muted font-medium flex items-center gap-1.5">
                <Bot className="w-3.5 h-3.5 text-emerald-500" /> Bot Webhook URL (Messaging Endpoint)
              </label>
              <button 
                onClick={() => copyToClipboard(botUrl, "bot_url", "Bot Endpoint")}
                className="text-emerald-400 hover:text-emerald-300 font-semibold flex items-center gap-1 cursor-pointer"
              >
                {copiedKey === "bot_url" ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                Copy
              </button>
            </div>
            <input
              type="text"
              value={botUrl}
              onChange={(e) => setBotUrl(e.target.value)}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs font-mono text-foreground focus:outline-none focus:ring-1 focus:ring-emerald-500/60"
            />
          </div>
        </div>
      </div>

      {/* Deployment Guide Card */}
      <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/5 space-y-2 text-xs text-foreground">
        <h4 className="font-bold text-emerald-400 flex items-center gap-1.5">
          <HelpCircle className="w-4 h-4 text-emerald-500" />
          How to Upload to Microsoft Teams Admin / Organization
        </h4>
        <ol className="list-decimal ml-4 space-y-1.5 text-muted">
          <li>Enter your live production domain or tunnel domain above, then click <strong className="text-foreground">Download Teams App Package (.zip)</strong> to download <code className="font-semibold text-emerald-400">TimeauraTeamsApp.zip</code>.</li>
          <li>Go to the <a href="https://admin.teams.microsoft.com/" target="_blank" rel="noreferrer" className="underline text-emerald-400 hover:text-emerald-300">Microsoft Teams Admin Center</a> &gt; <strong>Teams apps</strong> &gt; <strong>Manage apps</strong>.</li>
          <li>Click <strong>+ Upload new app</strong> &gt; <strong>Upload</strong> and select <code className="font-semibold text-emerald-400">TimeauraTeamsApp.zip</code>.</li>
          <li>Once published, all employees in your company can search for <strong>Timeaura</strong> in their Teams apps store or you can pin it via <strong>Setup policies</strong>.</li>
        </ol>
      </div>

      {/* Bot Commands Guide */}
      <div className="space-y-3 pt-2">
        <h4 className="text-sm font-bold text-foreground flex items-center gap-2">
          <Terminal className="w-4 h-4 text-emerald-500" />
          Supported Bot Commands (@ or # triggers)
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          <div className="p-3 bg-background/50 rounded-xl border border-border">
            <code className="font-bold text-emerald-400">#clockin</code>
            <p className="text-muted mt-1">Clock in for today's work shift</p>
          </div>
          <div className="p-3 bg-background/50 rounded-xl border border-border">
            <code className="font-bold text-emerald-400">#clockout</code>
            <p className="text-muted mt-1">Clock out and finalize today's hours</p>
          </div>
          <div className="p-3 bg-background/50 rounded-xl border border-border">
            <code className="font-bold text-emerald-400">#status</code>
            <p className="text-muted mt-1">Check current timer status and time</p>
          </div>
          <div className="p-3 bg-background/50 rounded-xl border border-border">
            <code className="font-bold text-emerald-400">#tasks</code>
            <p className="text-muted mt-1">List your active assigned tasks</p>
          </div>
          <div className="p-3 bg-background/50 rounded-xl border border-border">
            <code className="font-bold text-emerald-400">#logtime &lt;id&gt; &lt;hrs&gt; [notes]</code>
            <p className="text-muted mt-1">Log worked hours onto a specific task</p>
          </div>
          <div className="p-3 bg-background/50 rounded-xl border border-border">
            <code className="font-bold text-emerald-400">#timesheet submit</code>
            <p className="text-muted mt-1">Submit weekly timesheet for review</p>
          </div>
        </div>
      </div>

    </div>
  );
}
