"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter, usePathname } from "next/navigation";
import {
    Bell,
    Check,
    Clock4,
    MessageSquare,
    ClipboardList,
    Inbox,
    CheckCircle2,
    Megaphone,
    AlertTriangle,
    Pin,
    Sparkles,
    Info,
    Cake,
    PartyPopper,
    RotateCcw,
} from "lucide-react";
import { fetchNotificationsAction, markNotificationReadAction, markAllNotificationsReadAction } from "@/app/actions";
import type { Notification } from "@/types";

export function NotificationBell({ userId }: { userId: number }) {
    const [notifications, setNotifications] = useState<Notification[]>([]);
    const [isOpen, setIsOpen] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);
    const router = useRouter();
    const pathname = usePathname();

    const fetchNotifs = async () => {
        try {
            if (userId) {
                setIsLoading(true);
                const data = await fetchNotificationsAction(userId);
                setNotifications(data);
            }
        } catch (err) {
            console.error("Failed to load notifications:", err);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchNotifs();

        // Poll every 30 seconds
        const intervalId = setInterval(() => {
            fetchNotifs();
        }, 30000);

        const handleSync = () => fetchNotifs();
        window.addEventListener("notifications_updated", handleSync);
        window.addEventListener("focus", handleSync);

        return () => {
            clearInterval(intervalId);
            window.removeEventListener("notifications_updated", handleSync);
            window.removeEventListener("focus", handleSync);
        };
    }, [userId]);

    // Handle outside click to close
    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        }
        if (isOpen) {
            document.addEventListener("mousedown", handleClickOutside);
        }
        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
        };
    }, [isOpen]);

    const handleMarkRead = async (e: React.MouseEvent, id: number) => {
        e.stopPropagation();
        try {
            await markNotificationReadAction(id);
            setNotifications(prev => prev.map(n => n.id === id ? { ...n, isRead: true } : n));
            window.dispatchEvent(new Event("notifications_updated"));
        } catch (err) {
            console.error("Failed to mark notification as read:", err);
        }
    };

    const unreadCount = notifications.filter(n => !n.isRead).length;

    const handleOpenToggle = async () => {
        const willOpen = !isOpen;
        setIsOpen(willOpen);

        if (willOpen && unreadCount > 0) {
            try {
                // Optimistically clear the unread UI state right away
                setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
                await markAllNotificationsReadAction();
                window.dispatchEvent(new Event("notifications_updated"));
            } catch (err) {
                console.error("Failed to mark all as read:", err);
                // Re-fetch to restore state if it failed
                fetchNotifs();
            }
        }
    };

    const handleNotificationClick = (notif: Notification) => {
        setIsOpen(false);
        const msg = notif.message.toLowerCase();

        if (msg.includes('queue')) {
            if (pathname.startsWith('/admin')) router.push('/admin/queue');
            else if (pathname.startsWith('/employee')) router.push('/employee/queue');
        } else if (msg.includes('timesheet') || msg.includes('submitted') || msg.includes('approved') || msg.includes('rejected') || msg.includes('unsubmit')) {
            if (pathname.startsWith('/admin')) router.push('/admin/approvals');
            // else if (pathname.startsWith('/coordinator')) router.push('/coordinator/approvals'); // COORDINATOR FEATURE COMMENTED OUT
            else if (pathname.startsWith('/employee')) router.push('/employee/timesheet');
            else if (pathname.startsWith('/client')) router.push('/client/timesheet');
        } else if (msg.includes('task') || msg.includes('assigned') || msg.includes('comment') || msg.includes('tagged') || msg.includes('discussion') || msg.includes('status')) {
            if (pathname.startsWith('/admin')) router.push('/admin/tasks');
            // else if (pathname.startsWith('/coordinator')) router.push('/coordinator/tasks'); // COORDINATOR FEATURE COMMENTED OUT
            else if (pathname.startsWith('/employee')) router.push('/employee/tasks');
            else if (pathname.startsWith('/client')) router.push('/client/tasks');
        }
    };

    const getIcon = (message: string) => {
        const msg = message.toLowerCase();
        if (msg.includes('happy birthday') || (msg.includes('today is') && msg.includes('birthday'))) {
            return <PartyPopper className="h-4 w-4 text-pink-400" />;
        }
        if (msg.includes('🎂') || msg.includes('birthday')) {
            return <Cake className="h-4 w-4 text-pink-400" />;
        }
        if (msg.includes('📢') || msg.includes('[announcement]') || msg.includes('announcement')) {
            return <Megaphone className="h-4 w-4 text-indigo-400" />;
        }
        if (msg.includes('🚨') || msg.includes('[urgent') || msg.includes('urgent')) {
            return <AlertTriangle className="h-4 w-4 text-red-400" />;
        }
        if (msg.includes('📌') || msg.includes('[notice]') || msg.includes('notice')) {
            return <Pin className="h-4 w-4 text-amber-400" />;
        }
        if (msg.includes('🎉') || msg.includes('celebration') || msg.includes('event')) {
            return <Sparkles className="h-4 w-4 text-pink-400" />;
        }
        if (msg.includes('ℹ️') || msg.includes('[information]')) {
            return <Info className="h-4 w-4 text-blue-400" />;
        }
        if (msg.includes('unsubmit')) {
            return <RotateCcw className="h-4 w-4 text-amber-500" />;
        }
        if (msg.includes('comment') || msg.includes('tagged') || msg.includes('discussion')) {
            return <MessageSquare className="h-4 w-4 text-sky-500" />;
        }
        if (msg.includes('queue')) {
            return <Inbox className="h-4 w-4 text-purple-500" />;
        }
        if (msg.includes('status') || msg.includes('approved')) {
            return <CheckCircle2 className="h-4 w-4 text-emerald-500" />;
        }
        if (msg.includes('timesheet') || msg.includes('submitted') || msg.includes('hours')) {
            return <Clock4 className="h-4 w-4 text-amber-500" />;
        }
        return <ClipboardList className="h-4 w-4 text-emerald-500" />;
    };

    return (
        <div className="relative inline-block text-left" ref={dropdownRef}>
            <button
                type="button"
                onClick={handleOpenToggle}
                className="relative p-2 rounded-full hover:bg-muted text-muted hover:text-foreground transition-colors focus:outline-none cursor-pointer"
                title="Notifications"
            >
                <Bell className="h-4.5 w-4.5" />
                {unreadCount > 0 && (
                    <span className="absolute top-1 right-1 inline-flex items-center justify-center min-w-4 h-4 px-1 text-[9px] font-bold leading-none text-white bg-red-500 rounded-full">
                        {unreadCount > 99 ? "99+" : unreadCount}
                    </span>
                )}
            </button>

            {isOpen && (
                <div className="absolute left-0 sm:left-auto sm:right-0 mt-2 w-80 max-h-96 overflow-y-auto origin-top-right bg-card border border-border rounded-xl shadow-2xl z-[100] focus:outline-none flex flex-col animate-in fade-in zoom-in-95 duration-150">
                    <div className="px-4 py-3 border-b border-border bg-muted/40 rounded-t-xl shrink-0 flex items-center justify-between">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-foreground">Notifications</h3>
                        {notifications.length > 0 && (
                            <span className="text-[11px] text-muted">{notifications.length} total</span>
                        )}
                    </div>
                    <div className="p-1.5 space-y-1 flex-1 overflow-y-auto">
                        {isLoading && notifications.length === 0 ? (
                            <p className="text-center text-xs text-muted py-6">Loading notifications...</p>
                        ) : notifications.length === 0 ? (
                            <p className="text-center text-xs text-muted py-6">No notifications yet.</p>
                        ) : (
                            notifications.map((notif) => {
                                const cleanMsg = notif.message.replace(/\s*\[bday-[^\]]+\]/, "").trim();
                                return (
                                <div
                                    key={notif.id}
                                    onClick={() => handleNotificationClick(notif)}
                                    className={`flex items-start gap-2.5 p-2.5 rounded-lg text-xs transition-colors cursor-pointer ${
                                        notif.isRead 
                                            ? "bg-transparent text-muted hover:bg-muted/60 hover:text-foreground" 
                                            : "bg-emerald-500/10 text-foreground font-medium border border-emerald-500/20 hover:bg-emerald-500/15"
                                    }`}
                                >
                                    <div className="shrink-0 mt-0.5">
                                        {getIcon(notif.message)}
                                    </div>
                                    <div className="flex-1 space-y-0.5 min-w-0">
                                        <p className="leading-snug text-[12px] break-words">{cleanMsg}</p>
                                        <p className="text-[10px] text-muted opacity-80">
                                            {new Date(notif.createdAt).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                                        </p>
                                    </div>
                                </div>
                                );
                            })
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}

