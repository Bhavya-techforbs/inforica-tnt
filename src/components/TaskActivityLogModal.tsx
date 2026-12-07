"use client";
import React, { useEffect, useState } from "react";
import {
  X,
  PlusCircle,
  CheckCircle2,
  MessageSquare,
  Pencil,
  UserPlus,
  UserCheck,
  ClipboardList,
  Loader2,
  FileDown,
  Clock,
  XCircle,
  Eye
} from "lucide-react";
import { fetchTaskActivitiesAction } from "@/app/actions";

interface ActivityLog {
  id: number;
  taskId: number;
  userName: string;
  action: string;
  details: string;
  createdAt: string;
}

interface TaskActivityLogModalProps {
  isOpen: boolean;
  onClose: () => void;
  projectId: number;
  projectName: string;
  taskName: string;
}

function formatActivityTime(isoString: string) {
  const d = new Date(isoString);
  return d.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true
  });
}

export default function TaskActivityLogModal({
  isOpen,
  onClose,
  projectId,
  projectName,
  taskName
}: TaskActivityLogModalProps) {
  const [activities, setActivities] = useState<ActivityLog[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!isOpen) return;
    setIsLoading(true);
    fetchTaskActivitiesAction(projectId, taskName)
      .then((data) => {
        setActivities(data);
        setIsLoading(false);
      })
      .catch((err) => {
        console.error(err);
        setIsLoading(false);
      });
  }, [isOpen, projectId, taskName]);

  if (!isOpen) return null;

  const getActionIcon = (action: string) => {
    switch (action) {
      case "CREATED":
        return <PlusCircle className="h-5 w-5 text-emerald-500" />;
      case "HOURS_LOGGED":
      case "TIMESHEET_UPDATED":
        return <Clock className="h-5 w-5 text-emerald-500" />;
      case "STATUS_CHANGED":
        return <CheckCircle2 className="h-5 w-5 text-sky-500" />;
      case "COMMENT_ADDED":
        return <MessageSquare className="h-5 w-5 text-indigo-500" />;
      case "ASSIGNED":
        return <UserPlus className="h-5 w-5 text-purple-500" />;
      case "CLAIMED":
        return <UserCheck className="h-5 w-5 text-amber-500" />;
      case "REJECTED":
        return <XCircle className="h-5 w-5 text-rose-500" />;
      case "SEEN":
        return <Eye className="h-5 w-5 text-sky-400" />;
      case "DOWNLOADED":
        return <FileDown className="h-5 w-5 text-teal-500" />;
      default:
        return <Pencil className="h-5 w-5 text-muted" />;
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4 animate-in fade-in duration-250">
      <div 
        className="w-full max-w-lg rounded-2xl border border-border bg-card shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-foreground">Task Activity Log</h2>
            <p className="text-xs text-muted mt-0.5">
              {projectName} &bull; {taskName}
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-muted hover:bg-background/80 hover:text-foreground transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-5 py-6">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-12 gap-3 text-muted">
              <Loader2 className="h-6 w-6 animate-spin text-emerald-500" />
              <span className="text-xs">Loading activity logs...</span>
            </div>
          ) : activities.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 gap-2 text-muted text-center">
              <ClipboardList className="h-8 w-8 opacity-30" />
              <p className="text-sm font-semibold">No activity logs found</p>
              <p className="text-xs max-w-xs">
                No changes or actions have been logged for this task yet.
              </p>
            </div>
          ) : (
            <div className="relative border-l border-border pl-6 ml-3 space-y-8">
              {activities.map((act) => (
                <div key={act.id} className="relative group">
                  {/* Timeline point */}
                  <span className="absolute -left-[37px] top-0 flex h-7 w-7 items-center justify-center rounded-full bg-card border border-border group-hover:border-emerald-500/40 transition-colors shadow-sm">
                    {getActionIcon(act.action)}
                  </span>

                  {/* Log Details */}
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="text-xs font-bold text-foreground">
                        {act.userName}
                      </span>
                      <span className="text-[10px] text-muted-foreground uppercase tracking-wider bg-background border border-border px-1.5 py-0.5 rounded font-medium">
                        {act.action.replace("_", " ")}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-muted font-medium break-words">
                      {act.details}
                    </p>
                    <p className="text-[10px] text-muted">
                      {formatActivityTime(act.createdAt)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-border px-5 py-3.5 flex justify-end bg-background/40">
          <button
            onClick={onClose}
            className="rounded-lg border border-border bg-background px-4 py-2 text-xs font-semibold text-foreground hover:bg-card transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
