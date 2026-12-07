// src/components/dashboard/SendAnnouncementModal.tsx
"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  Megaphone,
  X,
  Send,
  Users,
  UserCheck,
  AlertTriangle,
  Pin,
  Sparkles,
  Info,
  Search,
  Loader2,
  Check,
} from "lucide-react";
import {
  sendAnnouncementAction,
  fetchUsersAction,
  type User,
  type SendAnnouncementInput,
} from "@/app/actions";
import { toast } from "react-hot-toast";

interface SendAnnouncementModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

const NOTICE_TYPES = [
  {
    id: "announcement",
    label: "Announcement",
    icon: Megaphone,
    prefix: "📢 [Announcement]",
    badgeClass: "bg-indigo-500/15 text-indigo-400 border-indigo-500/30",
    activeClass: "bg-indigo-500/20 text-indigo-300 border-indigo-500/50 ring-1 ring-indigo-500/40",
  },
  {
    id: "urgent",
    label: "Urgent Notice",
    icon: AlertTriangle,
    prefix: "🚨 [Urgent Notice]",
    badgeClass: "bg-red-500/15 text-red-400 border-red-500/30",
    activeClass: "bg-red-500/20 text-red-300 border-red-500/50 ring-1 ring-red-500/40",
  },
  {
    id: "notice",
    label: "Standard Notice",
    icon: Pin,
    prefix: "📌 [Notice]",
    badgeClass: "bg-amber-500/15 text-amber-400 border-amber-500/30",
    activeClass: "bg-amber-500/20 text-amber-300 border-amber-500/50 ring-1 ring-amber-500/40",
  },
  {
    id: "event",
    label: "Event / Celebration",
    icon: Sparkles,
    prefix: "🎉 [Event / Celebration]",
    badgeClass: "bg-pink-500/15 text-pink-400 border-pink-500/30",
    activeClass: "bg-pink-500/20 text-pink-300 border-pink-500/50 ring-1 ring-pink-500/40",
  },
  {
    id: "info",
    label: "Information",
    icon: Info,
    prefix: "ℹ️ [Information]",
    badgeClass: "bg-blue-500/15 text-blue-400 border-blue-500/30",
    activeClass: "bg-blue-500/20 text-blue-300 border-blue-500/50 ring-1 ring-blue-500/40",
  },
] as const;

export default function SendAnnouncementModal({
  isOpen,
  onClose,
  onSuccess,
}: SendAnnouncementModalProps) {
  const [noticeType, setNoticeType] = useState<
    "announcement" | "urgent" | "notice" | "event" | "info"
  >("announcement");
  const [targetAudience, setTargetAudience] = useState<"all" | "specific">("all");

  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");

  const [selectedUserIds, setSelectedUserIds] = useState<number[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [userSearchQuery, setUserSearchQuery] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoadingData, setIsLoadingData] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setIsLoadingData(true);
      fetchUsersAction()
        .then((u) => {
          setUsers(u || []);
        })
        .catch((err) => console.error("Failed to load users for notice:", err))
        .finally(() => setIsLoadingData(false));
    }
  }, [isOpen]);

  // Filter users to employees only
  const employees = useMemo(() => {
    return users.filter(
      (u) =>
        u.role &&
        u.role
          .split(",")
          .map((r) => r.trim().toLowerCase())
          .includes("employee")
    );
  }, [users]);

  // Search filtered employees for picker
  const filteredEmployees = useMemo(() => {
    if (!userSearchQuery.trim()) return employees;
    const q = userSearchQuery.toLowerCase();
    return employees.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        (u.email || "").toLowerCase().includes(q)
    );
  }, [employees, userSearchQuery]);

  const handleToggleUser = (userId: number) => {
    setSelectedUserIds((prev) =>
      prev.includes(userId)
        ? prev.filter((id) => id !== userId)
        : [...prev, userId]
    );
  };

  const handleSelectAll = () => {
    setSelectedUserIds(employees.map((u) => u.id));
  };

  const handleDeselectAll = () => {
    setSelectedUserIds([]);
  };

  // Active notice type object for preview
  const activeTypeObj =
    NOTICE_TYPES.find((t) => t.id === noticeType) || NOTICE_TYPES[0];

  const previewText = useMemo(() => {
    const titlePart = title.trim() ? `${title.trim()}: ` : "";
    const msgPart = message.trim() || "Your notice or announcement message will appear here...";
    return `${activeTypeObj.prefix} ${titlePart}${msgPart}`;
  }, [activeTypeObj, title, message]);

  // Calculate actual recipient count
  const recipientCount = useMemo(() => {
    if (targetAudience === "all") return employees.length;
    return selectedUserIds.length;
  }, [targetAudience, employees.length, selectedUserIds.length]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) {
      toast.error("Please enter a notice message.");
      return;
    }

    if (targetAudience === "specific" && selectedUserIds.length === 0) {
      toast.error("Please select at least one employee.");
      return;
    }

    setIsSubmitting(true);
    try {
      const payload: SendAnnouncementInput = {
        title: title.trim() || undefined,
        message: message.trim(),
        type: noticeType,
        targetAudience: targetAudience === "all" ? "roles" : "specific_users",
        targetRoles: targetAudience === "all" ? ["employee"] : undefined,
        targetUserIds: targetAudience === "specific" ? selectedUserIds : undefined,
      };

      const res = await sendAnnouncementAction(payload);
      toast.success(res.message || "Announcement sent successfully!");
      window.dispatchEvent(new Event("notifications_updated"));

      // Reset form
      setTitle("");
      setMessage("");
      setSelectedUserIds([]);
      setUserSearchQuery("");
      if (onSuccess) onSuccess();
      onClose();
    } catch (err: any) {
      console.error("Failed to send notice:", err);
      toast.error(err.message || "Failed to send notice.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-3 sm:p-4 bg-black/70 backdrop-blur-xs animate-in fade-in duration-150 overflow-y-auto">
      <div
        className="bg-card border border-border rounded-2xl shadow-2xl w-full max-w-xl max-h-[92vh] flex flex-col overflow-hidden my-auto animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-border/80 bg-muted/20 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 shadow-xs shrink-0">
              <Megaphone className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-foreground tracking-tight truncate">
                Send Notice to Employees
              </h2>
              <p className="text-xs text-muted truncate">
                Broadcast an update or alert to all or selected employees
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-muted hover:text-foreground hover:bg-muted transition-colors cursor-pointer shrink-0 ml-2"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Modal Form Body */}
        <form
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 custom-scrollbar"
        >
          {/* Notice Type & Priority */}
          <div>
            <label className="block text-xs font-semibold text-foreground mb-2">
              Notice Type & Priority
            </label>
            <div className="flex flex-wrap gap-2">
              {NOTICE_TYPES.map((t) => {
                const Icon = t.icon;
                const isSelected = noticeType === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setNoticeType(t.id as any)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 sm:py-2 rounded-xl border text-xs font-medium transition-all cursor-pointer ${
                      isSelected
                        ? t.activeClass
                        : "border-border bg-background/60 text-muted hover:text-foreground hover:bg-background"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Target Audience: All Employees vs Specific Employees */}
          <div>
            <label className="block text-xs font-semibold text-foreground mb-2">
              Select Recipients
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-3">
              <button
                type="button"
                onClick={() => setTargetAudience("all")}
                className={`flex items-center justify-between p-3 rounded-xl border text-xs font-medium transition-all cursor-pointer ${
                  targetAudience === "all"
                    ? "bg-indigo-500/10 text-indigo-300 border-indigo-500/40 ring-1 ring-indigo-500/40 font-semibold"
                    : "border-border bg-background/60 text-muted hover:text-foreground hover:bg-background"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Users className="h-4 w-4 shrink-0 text-indigo-400" />
                  <span>All Employees</span>
                </div>
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 font-semibold">
                  {employees.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setTargetAudience("specific")}
                className={`flex items-center justify-between p-3 rounded-xl border text-xs font-medium transition-all cursor-pointer ${
                  targetAudience === "specific"
                    ? "bg-indigo-500/10 text-indigo-300 border-indigo-500/40 ring-1 ring-indigo-500/40 font-semibold"
                    : "border-border bg-background/60 text-muted hover:text-foreground hover:bg-background"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <UserCheck className="h-4 w-4 shrink-0 text-indigo-400" />
                  <span>Select Specific Employees</span>
                </div>
                {selectedUserIds.length > 0 && (
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 font-semibold">
                    {selectedUserIds.length}
                  </span>
                )}
              </button>
            </div>

            {/* Specific Employee Multi-Select Picker */}
            {targetAudience === "specific" && (
              <div className="p-3 rounded-xl border border-border bg-background/50 space-y-2.5 animate-in fade-in duration-150">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="relative flex-1">
                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted pointer-events-none" />
                    <input
                      type="text"
                      value={userSearchQuery}
                      onChange={(e) => setUserSearchQuery(e.target.value)}
                      placeholder="Search employee by name or email..."
                      className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-border bg-background text-foreground placeholder:text-muted focus:outline-none focus:border-indigo-500 transition-all"
                    />
                  </div>
                  <div className="flex items-center gap-2 text-[11px] shrink-0">
                    <button
                      type="button"
                      onClick={handleSelectAll}
                      className="text-indigo-400 hover:underline font-medium px-1 py-0.5"
                    >
                      Select all ({employees.length})
                    </button>
                    <span className="text-muted">•</span>
                    <button
                      type="button"
                      onClick={handleDeselectAll}
                      className="text-muted hover:text-foreground font-medium px-1 py-0.5"
                    >
                      Clear
                    </button>
                  </div>
                </div>

                <div className="max-h-44 overflow-y-auto space-y-1 pr-1 custom-scrollbar border border-border/60 rounded-lg p-1.5 bg-background">
                  {isLoadingData ? (
                    <div className="flex items-center justify-center py-6 text-xs text-muted gap-2">
                      <Loader2 className="h-4 w-4 animate-spin text-indigo-400" />
                      <span>Loading employees...</span>
                    </div>
                  ) : filteredEmployees.length === 0 ? (
                    <p className="text-center text-xs text-muted py-5">
                      {userSearchQuery
                        ? "No employees match your search."
                        : "No employees found."}
                    </p>
                  ) : (
                    filteredEmployees.map((emp) => {
                      const isChecked = selectedUserIds.includes(emp.id);
                      const initials = emp.name
                        .split(" ")
                        .filter(Boolean)
                        .map((n) => n[0])
                        .join("")
                        .substring(0, 2)
                        .toUpperCase();

                      return (
                        <label
                          key={emp.id}
                          className={`flex items-center justify-between gap-2.5 p-2 rounded-lg text-xs cursor-pointer transition-colors ${
                            isChecked
                              ? "bg-indigo-500/10 text-indigo-300 border border-indigo-500/20"
                              : "hover:bg-muted/40 text-foreground border border-transparent"
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0 flex-1">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => handleToggleUser(emp.id)}
                              className="rounded border-border text-indigo-500 focus:ring-indigo-500 shrink-0 cursor-pointer"
                            />
                            <div className="h-6 w-6 rounded-full bg-indigo-500/15 text-indigo-400 font-semibold text-[10px] flex items-center justify-center shrink-0">
                              {initials || "E"}
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="font-medium truncate">{emp.name}</p>
                              <p className="text-[11px] text-muted truncate">
                                {emp.email}
                              </p>
                            </div>
                          </div>
                          {isChecked && (
                            <Check className="h-3.5 w-3.5 text-indigo-400 shrink-0" />
                          )}
                        </label>
                      );
                    })
                  )}
                </div>

                <div className="flex items-center justify-between text-[11px] text-muted px-1">
                  <span>
                    {selectedUserIds.length} of {employees.length} employees selected
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Subject / Title */}
          <div>
            <label className="block text-xs font-semibold text-foreground mb-1.5">
              Subject / Title (Optional)
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Timesheet Reminder, Holiday Schedule, Meeting..."
              className="w-full px-3 py-2 text-xs rounded-xl border border-border bg-background text-foreground placeholder:text-muted outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/30 transition-all"
            />
          </div>

          {/* Message Content */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-foreground">
                Notice Message <span className="text-red-400">*</span>
              </label>
              <span className="text-[11px] text-muted">
                {message.length} characters
              </span>
            </div>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={3}
              placeholder="Write the notice or announcement message here..."
              required
              className="w-full p-3 text-xs rounded-xl border border-border bg-background text-foreground placeholder:text-muted outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/30 transition-all resize-none"
            />
          </div>

          {/* Live Preview Box */}
          <div className="rounded-xl border border-border/80 bg-background/60 p-3.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted flex items-center gap-1.5">
                <Sparkles className="h-3 w-3 text-indigo-400" />
                Live Notification Preview
              </span>
              <span className="text-[11px] text-indigo-400 font-medium">
                Delivering to {recipientCount} employee{recipientCount === 1 ? "" : "s"}
              </span>
            </div>
            <div className="flex items-start gap-2.5 p-2.5 rounded-lg bg-card border border-border shadow-xs">
              <div
                className={`p-1.5 rounded-lg shrink-0 ${activeTypeObj.badgeClass}`}
              >
                <Megaphone className="h-4 w-4" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-foreground leading-snug break-words">
                  {previewText}
                </p>
                <span className="text-[10px] text-muted mt-1 inline-block">
                  Just now
                </span>
              </div>
            </div>
          </div>
        </form>

        {/* Modal Footer Actions */}
        <div className="p-4 sm:p-5 border-t border-border/80 bg-muted/20 flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="w-full sm:w-auto px-4 py-2 text-xs font-medium rounded-xl border border-border bg-background hover:bg-card text-foreground transition-colors cursor-pointer text-center"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={handleSubmit}
            disabled={isSubmitting || !message.trim() || recipientCount === 0}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2 text-xs font-semibold rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white transition-all shadow-sm hover:shadow-md disabled:opacity-50 disabled:pointer-events-none cursor-pointer"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Sending Notice...</span>
              </>
            ) : (
              <>
                <Send className="h-4 w-4" />
                <span>
                  Send to {recipientCount} Employee{recipientCount === 1 ? "" : "s"}
                </span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
