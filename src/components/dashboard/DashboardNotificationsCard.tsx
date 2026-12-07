// src/components/dashboard/DashboardNotificationsCard.tsx
"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useRouter, usePathname } from "next/navigation";
import {
  Bell,
  Check,
  CheckCheck,
  Clock4,
  MessageSquare,
  ClipboardList,
  Inbox,
  CheckCircle2,
  FolderKanban,
  Sparkles,
  Loader2,
  Calendar,
  Megaphone,
  AlertTriangle,
  Pin,
  Info,
  Cake,
  PartyPopper,
} from "lucide-react";
import {
  fetchNotificationsAction,
  markNotificationReadAction,
  markAllNotificationsReadAction,
} from "@/app/actions";
import type { Notification } from "@/types";
import SendAnnouncementModal from "@/components/dashboard/SendAnnouncementModal";

interface DashboardNotificationsCardProps {
  userId?: number | null;
  role?: string;
  className?: string;
}

function formatTimeAgo(isoString: string): string {
  try {
    const diff = (Date.now() - new Date(isoString).getTime()) / 1000;
    if (diff < 60) return "Just now";
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    if (diff < 172800) return "Yesterday";
    return new Date(isoString).toLocaleDateString([], { month: "short", day: "numeric" });
  } catch {
    return "";
  }
}

function getNotificationIcon(message: string) {
  const msg = message.toLowerCase();
  if (msg.includes("happy birthday") || (msg.includes("today is") && msg.includes("birthday"))) {
    return (
      <div className="p-1.5 rounded-lg bg-pink-500/20 text-pink-400">
        <PartyPopper className="h-4 w-4" />
      </div>
    );
  }
  if (msg.includes("🎂") || msg.includes("birthday")) {
    return (
      <div className="p-1.5 rounded-lg bg-pink-500/10 text-pink-400">
        <Cake className="h-4 w-4" />
      </div>
    );
  }
  if (msg.includes("📢") || msg.includes("[announcement]") || msg.includes("announcement")) {
    return (
      <div className="p-1.5 rounded-lg bg-indigo-500/10 text-indigo-400">
        <Megaphone className="h-4 w-4" />
      </div>
    );
  }
  if (msg.includes("🚨") || msg.includes("[urgent") || msg.includes("urgent")) {
    return (
      <div className="p-1.5 rounded-lg bg-red-500/10 text-red-400 animate-pulse">
        <AlertTriangle className="h-4 w-4" />
      </div>
    );
  }
  if (msg.includes("📌") || msg.includes("[notice]") || msg.includes("notice")) {
    return (
      <div className="p-1.5 rounded-lg bg-amber-500/10 text-amber-400">
        <Pin className="h-4 w-4" />
      </div>
    );
  }
  if (msg.includes("🎉") || msg.includes("celebration") || msg.includes("event")) {
    return (
      <div className="p-1.5 rounded-lg bg-pink-500/10 text-pink-400">
        <Sparkles className="h-4 w-4" />
      </div>
    );
  }
  if (msg.includes("ℹ️") || msg.includes("[information]")) {
    return (
      <div className="p-1.5 rounded-lg bg-blue-500/10 text-blue-400">
        <Info className="h-4 w-4" />
      </div>
    );
  }
  if (msg.includes("comment") || msg.includes("tagged") || msg.includes("discussion")) {
    return (
      <div className="p-1.5 rounded-lg bg-sky-500/10 text-sky-400">
        <MessageSquare className="h-4 w-4" />
      </div>
    );
  }
  if (msg.includes("queue")) {
    return (
      <div className="p-1.5 rounded-lg bg-purple-500/10 text-purple-400">
        <Inbox className="h-4 w-4" />
      </div>
    );
  }
  if (msg.includes("status") || msg.includes("approved")) {
    return (
      <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-400">
        <CheckCircle2 className="h-4 w-4" />
      </div>
    );
  }
  if (msg.includes("timesheet") || msg.includes("submitted") || msg.includes("hours")) {
    return (
      <div className="p-1.5 rounded-lg bg-amber-500/10 text-amber-400">
        <Clock4 className="h-4 w-4" />
      </div>
    );
  }
  if (msg.includes("project")) {
    return (
      <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-400">
        <FolderKanban className="h-4 w-4" />
      </div>
    );
  }
  return (
    <div className="p-1.5 rounded-lg bg-blue-500/10 text-blue-400">
      <ClipboardList className="h-4 w-4" />
    </div>
  );
}

export default function DashboardNotificationsCard({
  userId,
  role,
  className = "",
}: DashboardNotificationsCardProps) {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSendNoticeOpen, setIsSendNoticeOpen] = useState(false);
  const router = useRouter();
  const pathname = usePathname();

  const loadNotifications = useCallback(async () => {
    if (!userId) {
      setIsLoading(false);
      return;
    }
    try {
      const data = await fetchNotificationsAction(userId);
      // ONLY show unread/unseen notifications on this dashboard card
      const unreadList = (data || []).filter((n) => !n.isRead);
      setNotifications(unreadList);
    } catch (err) {
      console.error("Failed to load notifications for dashboard card:", err);
    } finally {
      setIsLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    loadNotifications();

    const intervalId = setInterval(loadNotifications, 25000);
    const handleUpdate = () => loadNotifications();

    window.addEventListener("focus", handleUpdate);
    window.addEventListener("notifications_updated", handleUpdate);

    return () => {
      clearInterval(intervalId);
      window.removeEventListener("focus", handleUpdate);
      window.removeEventListener("notifications_updated", handleUpdate);
    };
  }, [loadNotifications]);

  const handleMarkOneSeen = async (e: React.MouseEvent, id: number) => {
    e.stopPropagation();
    try {
      // Optimistically remove from dashboard card
      setNotifications((prev) => prev.filter((n) => n.id !== id));
      await markNotificationReadAction(id);
      window.dispatchEvent(new Event("notifications_updated"));
    } catch (err) {
      console.error("Failed to mark notification as seen:", err);
      loadNotifications();
    }
  };

  const handleMarkAllSeen = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (notifications.length === 0) return;
    try {
      setNotifications([]);
      await markAllNotificationsReadAction();
      window.dispatchEvent(new Event("notifications_updated"));
    } catch (err) {
      console.error("Failed to mark all as seen:", err);
      loadNotifications();
    }
  };

  const handleNotificationClick = async (notif: Notification) => {
    setNotifications((prev) => prev.filter((n) => n.id !== notif.id));
    try {
      await markNotificationReadAction(notif.id);
      window.dispatchEvent(new Event("notifications_updated"));
    } catch (err) {
      console.error("Failed to mark notification as read on click:", err);
    }

    const msg = notif.message.toLowerCase();
    const currentPath = pathname || (role ? `/${role}` : "/admin");

    if (msg.includes("queue")) {
      if (currentPath.startsWith("/admin")) router.push("/admin/queue");
      else if (currentPath.startsWith("/employee")) router.push("/employee/queue");
    } else if (
      msg.includes("timesheet") ||
      msg.includes("submitted") ||
      msg.includes("approved") ||
      msg.includes("rejected")
    ) {
      if (currentPath.startsWith("/admin")) router.push("/admin/approvals");
      else if (currentPath.startsWith("/coordinator")) router.push("/coordinator/approvals");
      else if (currentPath.startsWith("/employee")) router.push("/employee/timesheet");
      else if (currentPath.startsWith("/client")) router.push("/client/timesheet");
    } else if (
      msg.includes("task") ||
      msg.includes("assigned") ||
      msg.includes("comment") ||
      msg.includes("tagged") ||
      msg.includes("discussion") ||
      msg.includes("status")
    ) {
      if (currentPath.startsWith("/admin")) router.push("/admin/tasks");
      else if (currentPath.startsWith("/coordinator")) router.push("/coordinator/tasks");
      else if (currentPath.startsWith("/employee")) router.push("/employee/tasks");
      else if (currentPath.startsWith("/client")) router.push("/client/tasks");
    } else if (msg.includes("project")) {
      if (currentPath.startsWith("/admin")) router.push("/admin/projects");
      else if (currentPath.startsWith("/coordinator")) router.push("/coordinator/projects");
      else if (currentPath.startsWith("/employee")) router.push("/employee/projects");
      else if (currentPath.startsWith("/client")) router.push("/client/projects");
    }
  };

  return (
    <div
      className={`rounded-2xl border border-border bg-card p-4 sm:p-5 flex flex-col justify-between h-[390px] shadow-sm relative overflow-hidden ${className}`}
    >
      {/* Top Header */}
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-border/70 shrink-0 min-w-0">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <div className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 shadow-xs shrink-0">
            <Bell className="h-4.5 w-4.5" />
            {notifications.length > 0 && (
              <span className="absolute -top-1 -right-1 flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
              </span>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <h3 className="text-sm font-semibold tracking-tight text-foreground truncate">
                Notifications
              </h3>
              {notifications.length > 0 && (
                <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/20 shrink-0">
                  {notifications.length} unread
                </span>
              )}
            </div>
            <p className="text-[11px] text-muted truncate">
              Updates & alerts
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-1.5 shrink-0">
          {role === "admin" && (
            <button
              type="button"
              onClick={() => setIsSendNoticeOpen(true)}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-white bg-indigo-600 hover:bg-indigo-500 px-2.5 py-1.5 rounded-lg transition-all shadow-xs hover:shadow-sm cursor-pointer shrink-0"
              title="Broadcast notice or announcement to all/selected employees"
            >
              <Megaphone className="h-3.5 w-3.5" />
              <span>Notice</span>
            </button>
          )}

          {notifications.length > 0 && (
            <button
              type="button"
              onClick={handleMarkAllSeen}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-400 hover:text-emerald-300 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/20 px-2 py-1.5 rounded-lg transition-colors cursor-pointer shrink-0"
              title="Mark all notifications as read"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              <span>Read all</span>
            </button>
          )}
        </div>
      </div>

      {/* Notification Items List */}
      <div className="mt-2.5 flex-1 overflow-y-auto space-y-2 pr-1 min-h-0 custom-scrollbar">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center h-44 text-muted text-xs gap-2">
            <Loader2 className="h-5 w-5 animate-spin text-emerald-500" />
            <span>Loading notifications...</span>
          </div>
        ) : notifications.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-44 text-center px-4">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-muted/60 text-emerald-500 mb-2 border border-border">
              <Sparkles className="h-5 w-5 text-emerald-400" />
            </div>
            <p className="text-sm font-semibold text-foreground">All caught up!</p>
            <p className="text-xs text-muted mt-1 max-w-xs leading-relaxed">
              You have no unread notifications. Older seen items are cleared automatically from this panel.
            </p>
          </div>
        ) : (
          notifications.map((notif) => {
            const cleanMessage = notif.message.replace(/\s*\[bday-[^\]]+\]/, "").trim();
            return (
              <div
                key={notif.id}
                onClick={() => handleNotificationClick(notif)}
                className="group flex items-center justify-between gap-3 p-3 rounded-xl bg-background/70 hover:bg-background border border-border/80 hover:border-emerald-500/40 cursor-pointer transition-all shadow-xs"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="shrink-0">{getNotificationIcon(notif.message)}</div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium leading-snug text-foreground group-hover:text-emerald-400 transition-colors line-clamp-2">
                      {cleanMessage}
                    </p>
                    <span className="text-[10px] text-muted font-normal mt-0.5 inline-block">
                      {formatTimeAgo(notif.createdAt)}
                    </span>
                  </div>
                </div>

                {/* Dismiss / Mark Single Seen Button */}
                <button
                  type="button"
                  onClick={(e) => handleMarkOneSeen(e, notif.id)}
                  className="shrink-0 p-1.5 rounded-lg hover:bg-emerald-500/20 text-muted hover:text-emerald-400 border border-transparent hover:border-emerald-500/30 transition cursor-pointer"
                  title="Mark as seen (dismiss)"
                >
                  <Check className="h-4 w-4" />
                </button>
              </div>
            );
          })
        )}
      </div>

      {/* Send Announcement Modal (Admin only) */}
      {role === "admin" && (
        <SendAnnouncementModal
          isOpen={isSendNoticeOpen}
          onClose={() => setIsSendNoticeOpen(false)}
          onSuccess={loadNotifications}
        />
      )}
    </div>
  );
}
