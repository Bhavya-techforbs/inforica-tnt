"use client";

import React, { useEffect, useState, useRef, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Calendar,
  Clock,
  User,
  Users,
  MessageSquare,
  Send,
  Paperclip,
  X,
  FileText,
  BadgeAlert,
  Loader2,
  Pencil,
  Check,
  CheckCheck,
} from "lucide-react";
import { toast } from "react-hot-toast";
import {
  fetchTaskDetailAction,
  fetchTaskCommentsAction,
  addTaskCommentAction,
  editTaskCommentAction,
  getCurrentUserAction,
  updateTaskStatusAction,
  markCommentsAsSeenAction,
  toggleCommentReactionAction,
  updateTaskAction,
  recordTaskViewAction,
} from "@/app/actions";
import type { TaskComment, Task, Project } from "@/types";
import TaskModal from "@/components/TaskModal";

type TaskDetailsViewProps = {
  taskId: number;
  role: "admin" | "coordinator" | "employee";
};

// Local status badge component
function StatusBadge({ status }: { status: string }) {
  const base = "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium border";
  if (status === "Completed") {
    return <span className={`${base} bg-emerald-500/10 text-emerald-500 border-emerald-500/40`}>Completed</span>;
  }
  if (status === "In Progress") {
    return <span className={`${base} bg-sky-500/10 text-sky-500 border-sky-500/40`}>In Progress</span>;
  }
  if (status === "On Hold") {
    return <span className={`${base} bg-amber-500/10 text-amber-600 border-amber-500/40`}>On Hold</span>;
  }
  return <span className={`${base} bg-slate-500/10 text-slate-500 border-slate-500/40`}>Not Started</span>;
}

// Local priority badge component
function PriorityBadge({ priority }: { priority?: string }) {
  const base = "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium border";
  const p = priority || "Medium";
  if (p === "Critical") {
    return <span className={`${base} bg-rose-500/10 text-rose-500 border-rose-500/40`}>Critical</span>;
  }
  if (p === "High") {
    return <span className={`${base} bg-red-500/10 text-red-500 border-red-500/40`}>High</span>;
  }
  if (p === "Medium") {
    return <span className={`${base} bg-amber-500/10 text-amber-600 border-amber-500/40`}>Medium</span>;
  }
  return <span className={`${base} bg-slate-500/10 text-slate-500 border-slate-500/40`}>Low</span>;
}

// Local billing badge component
function BillingBadge({ billingType }: { billingType: string }) {
  const base = "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium border";
  if (billingType === "billable") {
    return <span className={`${base} bg-emerald-500/10 text-emerald-500 border-emerald-500/40`}>Billable</span>;
  }
  return <span className={`${base} bg-zinc-200 text-black border-zinc-300`}>Non-billable</span>;
}

export default function TaskDetailsView({ taskId, role }: TaskDetailsViewProps) {
  const router = useRouter();
  const [task, setTask] = useState<any>(null);
  const [comments, setComments] = useState<TaskComment[]>([]);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Form states
  const [commentText, setCommentText] = useState("");
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isTagDropdownOpen, setIsTagDropdownOpen] = useState(false);
  const [mentionSearchQuery, setMentionSearchQuery] = useState("");
  const [mentionTriggerIndex, setMentionTriggerIndex] = useState(-1);

  const [replyToComment, setReplyToComment] = useState<TaskComment | null>(null);

  const [editingCommentId, setEditingCommentId] = useState<number | null>(null);
  const [editingCommentText, setEditingCommentText] = useState("");
  const [isEditingSubmitting, setIsEditingSubmitting] = useState(false);

  // Status edit states
  const [isStatusDropdownOpen, setIsStatusDropdownOpen] = useState(false);
  const [tempStatus, setTempStatus] = useState<string>("");
  const [isSavingStatus, setIsSavingStatus] = useState(false);

  // Edit task modal states
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  const projectFilter = useMemo(() => {
    if (!currentUser) return undefined;
    if (role === "admin") return undefined;
    if (role === "coordinator") {
      return (p: Project) => p.coordinatorId === currentUser.id;
    }
    if (role === "employee") {
      return (p: Project) =>
        p.teamMemberIds?.includes(currentUser.id) ||
        p.teamLeadId === currentUser.id ||
        p.managerId === currentUser.id ||
        p.coordinatorId === currentUser.id;
    }
    return undefined;
  }, [role, currentUser]);

  const handleSaveTask = async (updatedTask: Task) => {
    try {
      if (updatedTask.status === "Completed") {
        const estHours = updatedTask.estimatedHours ?? 0;
        const workedHours = task?.workedHours ?? updatedTask.workedHours ?? 0;
        if (estHours > 0 && workedHours <= 0) {
          toast.error("Cannot mark task as Completed when worked hours is 0 and estimated hours is greater than 0.");
          return;
        }
      }
      const { id, workedHours: _wh, ...data } = updatedTask;
      const updated = await updateTaskAction(id, data);
      if (updated) {
        setTask(updated);
        const updatedComments = await fetchTaskCommentsAction(taskId);
        setComments(updatedComments);
        toast.success("Task updated successfully");
        router.refresh();
      }
    } catch (err: any) {
      console.error("Failed to update task:", err);
      toast.error(err.message || "Failed to update task. Please try again.");
    }
  };

  // Worked hours modal edit states
  const [isEditHoursModalOpen, setIsEditHoursModalOpen] = useState(false);
  const [tempWorkedHours, setTempWorkedHours] = useState<string>("0");
  const [tempWorkDescription, setTempWorkDescription] = useState<string>("");
  const [tempDate, setTempDate] = useState<string>("");
  const [isSavingHours, setIsSavingHours] = useState(false);

  const getTodayISO = () => {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };

  const handleSaveWorkedHours = async (e: React.FormEvent) => {
    e.preventDefault();
    if (task.status === "Completed") {
      toast.error("Cannot add or update hours for a completed task.");
      return;
    }
    const taskStartDate = task.startDate || task.date;
    if (taskStartDate && tempDate && tempDate < taskStartDate) {
      toast.error(`Cannot log hours for days prior to task start date (${taskStartDate}).`);
      return;
    }
    const hoursNum = parseFloat(tempWorkedHours);
    if (isNaN(hoursNum) || hoursNum < 0) {
      toast.error("Please enter a valid non-negative number for worked hours.");
      return;
    }
    if (!tempDate) {
      toast.error("Please select a date.");
      return;
    }
    setIsSavingHours(true);
    try {
      const updated = await updateTaskAction(task.id, {
        workedHours: hoursNum,
        workDescription: tempWorkDescription.trim() || undefined,
        date: tempDate
      });
      if (updated) {
        setTask(updated);
        const updatedComments = await fetchTaskCommentsAction(taskId);
        setComments(updatedComments);
        setIsEditHoursModalOpen(false);
        toast.success("Worked hours updated successfully");
        router.refresh();
      }
    } catch (err: any) {
      console.error("Failed to update worked hours:", err);
      toast.error(err.message || "Failed to update worked hours.");
    } finally {
      setIsSavingHours(false);
    }
  };

  const handleClaimTask = async () => {
    if (!currentUser || !task) return;
    try {
      const updated = await updateTaskAction(task.id, {
        assigneeIds: [currentUser.id]
      });
      if (updated) {
        setTask(updated);
        toast.success("Task claimed successfully");
        router.refresh();
      }
    } catch (err: any) {
      console.error("Failed to claim task:", err);
      toast.error(err.message || "Failed to claim task");
    }
  };

  const chatEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const tagDropdownRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const statusDropdownRef = useRef<HTMLDivElement>(null);

  // Load initial data
  useEffect(() => {
    Promise.all([
      fetchTaskDetailAction(taskId),
      fetchTaskCommentsAction(taskId),
      getCurrentUserAction(),
    ])
      .then(([taskData, commentsData, userData]) => {
        if (!taskData) {
          toast.error("Task not found");
          router.push(`/${role}/tasks`);
          return;
        }

        // Security check for regular employees: must be assigned or task must be unassigned
        if (role === "employee" && userData) {
          const roles = userData.role ? userData.role.split(",") : [];
          const hasAdminAccess = roles.includes("admin") || roles.includes("super_admin") || roles.includes("superadmin") || roles.includes("teamLead"); // || roles.includes("coordinator");
          if (!hasAdminAccess) {
            const isAssigned = taskData.assigneeIds.includes(userData.id);
            const isUnassigned = !taskData.assigneeIds || taskData.assigneeIds.length === 0;
            if (!isAssigned && !isUnassigned) {
              toast.error("Unauthorized: You do not have permission to view this task");
              router.push("/employee/tasks");
              return;
            }
          }
        }

        setTask(taskData);
        setComments(commentsData);
        setCurrentUser(userData);

        // Record that this user has viewed the task
        recordTaskViewAction(taskId);
        setIsLoading(false);
      })
      .catch((err) => {
        console.error("Failed to load task details:", err);
        toast.error("Failed to load details");
        router.push(`/${role}/tasks`);
      });
  }, [taskId, role, router]);

  // Mark unseen comments as seen by current user
  useEffect(() => {
    if (currentUser && comments.length > 0) {
      const unseenCommentIds = comments
        .filter((c) => !c.seenBy?.includes(currentUser.id))
        .map((c) => c.id);

      if (unseenCommentIds.length > 0) {
        markCommentsAsSeenAction(taskId, unseenCommentIds)
          .then((res) => {
            if (res.success) {
              setComments((prev) =>
                prev.map((c) =>
                  unseenCommentIds.includes(c.id)
                    ? { ...c, seenBy: [...(c.seenBy || []), currentUser.id] }
                    : c
                )
              );
            }
          })
          .catch((err) => {
            console.error("Failed to mark comments as seen:", err);
          });
      }
    }
  }, [comments, currentUser, taskId]);

  // Auto-scroll chat on new comments
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [comments]);

  // Close tag & status dropdowns on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (tagDropdownRef.current && !tagDropdownRef.current.contains(e.target as Node)) {
        setIsTagDropdownOpen(false);
      }
      if (statusDropdownRef.current && !statusDropdownRef.current.contains(e.target as Node)) {
        setIsStatusDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Format date helper
  const formatDate = (iso: string) => {
    if (!iso) return "-";
    const [y, m, d] = iso.split("-").map(Number);
    const date = new Date(y, m - 1, d);
    return date.toLocaleDateString(undefined, {
      month: "short",
      day: "2-digit",
      year: "numeric",
    });
  };

  const formatCommentTime = (isoString: string) => {
    return new Date(isoString).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  // Handle Tag option click
  const handleTagUser = (name: string) => {
    if (mentionTriggerIndex !== -1) {
      const beforeAt = commentText.slice(0, mentionTriggerIndex);
      const afterCursor = commentText.slice(mentionTriggerIndex + mentionSearchQuery.length + 1);
      const insertedMention = `@${name} `;
      
      setCommentText(beforeAt + insertedMention + afterCursor);
      
      // Refocus textarea and place cursor at correct position
      setTimeout(() => {
        if (textareaRef.current) {
          textareaRef.current.focus();
          const newCursorPos = mentionTriggerIndex + insertedMention.length;
          textareaRef.current.setSelectionRange(newCursorPos, newCursorPos);
        }
      }, 0);
    } else {
      setCommentText((prev) => prev + `@${name} `);
    }
    setIsTagDropdownOpen(false);
    setMentionTriggerIndex(-1);
    setMentionSearchQuery("");
  };

  const handleTextareaChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    let val = e.target.value;
    if (val.length > 1000) {
      toast.error("Max characters limit reached");
      val = val.substring(0, 1000);
    }
    setCommentText(val);

    const selectionStart = e.target.selectionStart;
    const textBeforeCursor = val.slice(0, selectionStart);
    const lastAtIndex = textBeforeCursor.lastIndexOf("@");

    if (lastAtIndex !== -1) {
      const textAfterAt = textBeforeCursor.slice(lastAtIndex + 1);
      const hasSpace = textAfterAt.includes(" ") || textAfterAt.includes("\n");

      const charBeforeAt = lastAtIndex > 0 ? textBeforeCursor[lastAtIndex - 1] : " ";
      const isValidPredecessor = /\s/.test(charBeforeAt);

      if (!hasSpace && isValidPredecessor) {
        setIsTagDropdownOpen(true);
        setMentionSearchQuery(textAfterAt);
        setMentionTriggerIndex(lastAtIndex);
        return;
      }
    }

    setIsTagDropdownOpen(false);
    setMentionSearchQuery("");
    setMentionTriggerIndex(-1);
  };

  const filteredMembers = useMemo(() => {
    if (!task?.project?.members) return [];
    if (!mentionSearchQuery) return task.project.members;
    return task.project.members.filter((m: { id: number; name: string }) =>
      m.name.toLowerCase().includes(mentionSearchQuery.toLowerCase())
    );
  }, [task, mentionSearchQuery]);

  const canEditComment = (comment: TaskComment) => {
    if (!currentUser) return false;
    if (comment.authorId !== currentUser.id) return false;
    const elapsed = Date.now() - new Date(comment.createdAt).getTime();
    return elapsed < 60 * 60 * 1000;
  };

  const isCommentEdited = (comment: TaskComment) => {
    if (!comment.updatedAt) return false;
    return Math.abs(new Date(comment.updatedAt).getTime() - new Date(comment.createdAt).getTime()) > 1000;
  };

  const handleStartEdit = (comment: TaskComment) => {
    setEditingCommentId(comment.id);
    setEditingCommentText(comment.content);
  };

  const handleSaveEdit = async (commentId: number) => {
    if (!editingCommentText.trim()) return;
    setIsEditingSubmitting(true);
    try {
      await editTaskCommentAction(commentId, editingCommentText);
      const updatedComments = await fetchTaskCommentsAction(taskId);
      setComments(updatedComments);
      setEditingCommentId(null);
      setEditingCommentText("");
      toast.success("Comment updated");
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "Failed to edit comment");
    } finally {
      setIsEditingSubmitting(false);
    }
  };

  const handleSaveStatus = async () => {
    if (!tempStatus || tempStatus === task.status) {
      setIsStatusDropdownOpen(false);
      return;
    }
    if (tempStatus === "Completed") {
      const estHours = task.estimatedHours ?? 0;
      const workedHours = task.workedHours ?? 0;
      if (estHours > 0 && workedHours <= 0) {
        toast.error("Cannot mark task as Completed when worked hours is 0 and estimated hours is greater than 0.");
        setIsStatusDropdownOpen(false);
        return;
      }
    }
    setIsSavingStatus(true);
    try {
      const updated = await updateTaskStatusAction(task.id, tempStatus as any);
      setTask(updated);
      const updatedComments = await fetchTaskCommentsAction(taskId);
      setComments(updatedComments);
      setIsStatusDropdownOpen(false);
      toast.success("Task status updated");
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "Failed to update status");
    } finally {
      setIsSavingStatus(false);
    }
  };

  // File selection
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setSelectedFiles((prev) => [...prev, ...Array.from(e.target.files!)]);
    }
  };

  const removeSelectedFile = (idx: number) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== idx));
  };

  const EMOJIS = ["👍", "❤️", "😂", "😮", "😢", "🙏"];

  const handleToggleReaction = async (commentId: number, emoji: string) => {
    try {
      if (!currentUser) return;
      // Optimistic local update
      setComments((prev) =>
        prev.map((c) => {
          if (c.id !== commentId) return c;
          const reactions = [...(c.reactions || [])];
          const existingIdx = reactions.findIndex((r) => r.userId === currentUser.id);
          if (existingIdx > -1) {
            if (reactions[existingIdx].emoji === emoji) {
              reactions.splice(existingIdx, 1);
            } else {
              reactions[existingIdx] = {
                userId: currentUser.id,
                userName: currentUser.name || "User",
                emoji,
              };
            }
          } else {
            reactions.push({
              userId: currentUser.id,
              userName: currentUser.name || "User",
              emoji,
            });
          }
          return { ...c, reactions };
        })
      );

      await toggleCommentReactionAction(commentId, emoji);
    } catch (err: any) {
      console.error(err);
      toast.error("Failed to toggle reaction");
    }
  };

  // Submit comment
  const handleSubmitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim() && selectedFiles.length === 0) return;

    setIsSubmitting(true);
    try {
      let attachmentFileNames: string[] = [];

      // 1. Upload files if any
      if (selectedFiles.length > 0) {
        const formData = new FormData();
        selectedFiles.forEach((file) => formData.append("files", file));

        const res = await fetch("/api/upload", {
          method: "POST",
          body: formData,
        });

        if (!res.ok) {
          throw new Error("Failed to upload files");
        }

        const data = await res.json();
        attachmentFileNames = data.filenames;
      }

      // 2. Add comment
      const newComment = await addTaskCommentAction(taskId, commentText, attachmentFileNames, replyToComment?.id);

      // 3. Refresh comments list
      const updatedComments = await fetchTaskCommentsAction(taskId);
      setComments(updatedComments);

      // 4. Reset form
      setCommentText("");
      setSelectedFiles([]);
      setReplyToComment(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      toast.success("Comment added");
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "Failed to post comment");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Safe HTML content rendering for mentions highlight
  const renderContent = (content: string) => {
    if (!task?.project?.members) return <p className="whitespace-pre-wrap break-words">{content}</p>;

    let escaped = content
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");

    task.project.members.forEach((m: { id: number; name: string }) => {
      const mention = `@${m.name}`;
      const escapedMention = mention.replace(/[-\/\\^$*+?.()|[\]{}]/g, "\\$&");
      const regex = new RegExp(escapedMention, "gi");
      escaped = escaped.replace(
        regex,
        `<span class="text-emerald-500 font-semibold bg-emerald-500/10 px-1.5 py-0.5 rounded transition-all">${mention}</span>`
      );
    });

    return (
      <div
        className="whitespace-pre-wrap break-words leading-relaxed text-foreground/90"
        dangerouslySetInnerHTML={{ __html: escaped }}
      />
    );
  };

  if (isLoading) {
    return (
      <div className="flex h-[60vh] flex-col items-center justify-center gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-emerald-500" />
        <p className="text-sm text-muted">Loading task details...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Back button & Title */}
      <div className="flex items-center gap-4">
        <Link
          href={`/${role}/tasks`}
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-card text-foreground hover:bg-background transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div>
          <div className="flex items-center gap-2 text-xs text-muted">
            <span>Tasks</span>
            <span>/</span>
            <span className="text-emerald-500 font-medium">{task.projectName}</span>
          </div>
          <div className="flex items-center gap-2 mt-0.5">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">{task.name}</h1>
            <button
              onClick={() => setIsEditModalOpen(true)}
              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-border bg-card text-muted hover:text-foreground hover:bg-background transition-colors focus:outline-none cursor-pointer"
              title="Edit Task"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Metadata & Descriptions */}
        <div className="lg:col-span-1 space-y-6">
          {/* Metadata Card */}
          <div className="rounded-xl border border-border bg-card p-5 space-y-4 shadow-sm">
            <h2 className="text-sm font-semibold text-foreground border-b border-border/80 pb-2">
              Task Properties
            </h2>

            <div className="grid grid-cols-2 gap-4 text-xs">
              <div className="space-y-1 relative" ref={statusDropdownRef}>
                <div className="flex items-center gap-1.5">
                  <span className="text-muted">Status</span>
                  <button
                    type="button"
                    onClick={() => {
                      setTempStatus(task.status);
                      setIsStatusDropdownOpen(!isStatusDropdownOpen);
                    }}
                    className="text-muted hover:text-foreground transition-colors cursor-pointer focus:outline-none p-0 bg-transparent border-none inline-flex items-center"
                    title="Change status"
                  >
                    <Pencil className="h-3 w-3 shrink-0" />
                  </button>
                </div>
                <div>
                  <button
                    type="button"
                    onClick={() => {
                      setTempStatus(task.status);
                      setIsStatusDropdownOpen(!isStatusDropdownOpen);
                    }}
                    className="hover:opacity-80 transition-opacity cursor-pointer focus:outline-none text-left p-0 bg-transparent border-none"
                  >
                    <StatusBadge status={task.status} />
                  </button>
                </div>

                {isStatusDropdownOpen && (
                  <div className="absolute left-0 mt-1.5 z-50 w-44 rounded-lg border border-border bg-card shadow-2xl p-2.5 space-y-2">
                    <div className="text-[10px] font-semibold text-muted">Update Task Status</div>
                    <div className="space-y-1.5">
                      {(["Not Started", "In Progress", "Completed", "On Hold"] as const).map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            setTempStatus(s);
                          }}
                          className={`w-full text-left px-2 py-1 rounded text-xs transition-colors flex items-center justify-between cursor-pointer ${
                            tempStatus === s
                              ? "bg-emerald-500/10 text-emerald-500 font-semibold"
                              : "text-foreground/80 hover:bg-background/80"
                          }`}
                        >
                          <span>{s}</span>
                          {tempStatus === s && (
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                          )}
                        </button>
                      ))}
                    </div>
                    <div className="flex gap-1.5 pt-1 border-t border-border/60 text-[10px]">
                      <button
                        type="button"
                        onClick={() => setIsStatusDropdownOpen(false)}
                        className="flex-1 py-1 rounded bg-muted hover:bg-muted/80 text-muted-foreground font-medium transition-colors cursor-pointer"
                        disabled={isSavingStatus}
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={handleSaveStatus}
                        className="flex-1 py-1 rounded bg-emerald-500 hover:bg-emerald-400 text-white font-bold transition-colors flex items-center justify-center gap-1 shadow-sm shadow-emerald-500/25 cursor-pointer"
                        disabled={isSavingStatus}
                      >
                        {isSavingStatus ? (
                          <Loader2 className="h-2.5 w-2.5 animate-spin" />
                        ) : (
                          "Save"
                        )}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-1">
                <span className="text-muted">Billing Type</span>
                <div>
                  <BillingBadge billingType={task.billingType} />
                </div>
              </div>

              <div className="space-y-1">
                <span className="text-muted">Priority</span>
                <div>
                  <PriorityBadge priority={task.priority} />
                </div>
              </div>

              <div className="space-y-1">
                <span className="text-muted">Start Date</span>
                <div className="flex items-center gap-1.5 text-foreground font-medium">
                  <Calendar className="h-3.5 w-3.5 text-muted" />
                  {formatDate(task.startDate)}
                </div>
              </div>

              <div className="space-y-1">
                <span className="text-muted">Due Date</span>
                <div className="flex items-center gap-1.5 text-foreground font-medium">
                  <Calendar className="h-3.5 w-3.5 text-muted" />
                  {task.dueDate ? formatDate(task.dueDate) : "No due date"}
                </div>
              </div>

              <div className="space-y-1">
                <span className="text-muted">Estimated Hours</span>
                <div className="flex items-center gap-1.5 text-foreground font-medium">
                  <Clock className="h-3.5 w-3.5 text-muted" />
                  {task.estimatedHours !== undefined ? `${task.estimatedHours}h` : "N/A"}
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex items-center gap-1.5">
                  <span className="text-muted">Worked Hours</span>
                </div>
                <div className="flex items-center gap-1.5 text-emerald-500 font-bold">
                  <Clock className="h-3.5 w-3.5 text-emerald-500/80" />
                  {task.workedHours.toFixed(2)}h
                </div>
              </div>
            </div>

            <div className="space-y-1 text-xs pt-2 border-t border-border/60">
              <span className="text-muted">Assigned Employees</span>
              <div className="flex flex-wrap gap-1 mt-1">
                {task.assignees.length === 0 ? (
                  <div className="flex items-center gap-2">
                    <span className="text-muted italic">Unassigned</span>
                    {role === "employee" && currentUser && (
                      <button
                        type="button"
                        onClick={handleClaimTask}
                        className="inline-flex items-center gap-1 rounded bg-emerald-500 px-2 py-0.5 text-[11px] font-semibold text-white shadow-sm hover:bg-emerald-400 transition cursor-pointer"
                      >
                        <Check className="h-3 w-3" />
                        Claim Task
                      </button>
                    )}
                  </div>
                ) : (
                  task.assignees.map((a: any) => (
                    <span
                      key={a.id}
                      className="inline-flex items-center gap-1 rounded bg-background px-2 py-1 border border-border text-[11px] font-medium text-foreground"
                    >
                      <User className="h-3 w-3 text-muted" />
                      {a.name}
                    </span>
                  ))
                )}
              </div>
            </div>

            <div className="space-y-1 text-xs">
              <span className="text-muted">Reported To</span>
              <div className="text-foreground font-medium">{task.reportedTo || "-"}</div>
            </div>
          </div>

          {/* Descriptions Card */}
          <div className="rounded-xl border border-border bg-card p-5 space-y-4 shadow-sm">
            <h2 className="text-sm font-semibold text-foreground border-b border-border/80 pb-2">
              Descriptions
            </h2>

            <div className="space-y-3 text-xs">
              <div>
                <span className="text-muted font-medium">Task Description</span>
                <p className="mt-1 text-foreground/80 leading-relaxed whitespace-pre-wrap bg-background/50 border border-border/60 p-2.5 rounded-lg">
                  {task.description || "No task description provided."}
                </p>
              </div>

              <div>
                <span className="text-muted font-medium">Work / Logs Description</span>
                <p className="mt-1 text-foreground/80 leading-relaxed whitespace-pre-wrap bg-background/50 border border-border/60 p-2.5 rounded-lg">
                  {task.workDescription || "No work description logged."}
                </p>
              </div>

              {task.attachmentFileNames && task.attachmentFileNames.length > 0 && (
                <div className="pt-1">
                  <span className="text-muted font-medium block mb-1.5">Task Attachments</span>
                  <div className="flex flex-wrap gap-2">
                    {task.attachmentFileNames.map((name: string, idx: number) => (
                      <a
                        key={idx}
                        href={`/api/uploads/${name}?taskId=${task.id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        download
                        className="inline-flex items-center gap-2 rounded-lg bg-background/50 px-3 py-2 border border-border/80 text-[11px] font-medium text-emerald-500 hover:text-emerald-400 hover:bg-background/80 transition-all shadow-sm max-w-[200px]"
                      >
                        <Paperclip className="h-3.5 w-3.5 text-muted flex-shrink-0" />
                        <span className="truncate">
                          {(() => {
                            const base = name.split("/").pop() || name;
                            return base.includes("-") ? base.substring(base.indexOf("-") + 1) : base;
                          })()}
                        </span>
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right: Comments Section */}
        <div className="lg:col-span-2 rounded-xl border border-border bg-card shadow-sm flex flex-col h-[70vh] overflow-hidden">
          {/* Header */}
          <div className="px-5 py-4 border-b border-border flex items-center justify-between bg-background/40">
            <div className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-emerald-500" />
              <h2 className="text-sm font-semibold text-foreground">Task Discussion</h2>
            </div>
            <span className="rounded-full bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 text-[11px] font-medium text-emerald-500">
              {comments.length} comments
            </span>
          </div>

          {/* Comments List */}
          <div className="flex-1 overflow-y-auto p-5 space-y-4 min-h-0 bg-background/10">
            {comments.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center p-6 space-y-2">
                <MessageSquare className="h-8 w-8 text-muted/60" />
                <h3 className="text-sm font-medium text-foreground">No discussions yet</h3>
                <p className="text-xs text-muted max-w-xs">
                  Ask a question, share files, or tag teammates to start collaborating on this task.
                </p>
              </div>
            ) : (
              comments.map((comment) => (
                <div key={comment.id} id={`comment-${comment.id}`} className="group relative flex items-start gap-3 text-xs">
                  {/* Hover Reaction Bar */}
                  <div className="absolute -top-3 right-3 bg-card border border-border rounded-full py-0.5 px-2 shadow-md flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity duration-200 z-10">
                    {EMOJIS.map(emoji => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => handleToggleReaction(comment.id, emoji)}
                        className="hover:scale-125 transition-transform text-sm p-0.5"
                      >
                        {emoji}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => {
                        setReplyToComment(comment);
                        textareaRef.current?.focus();
                      }}
                      className="text-[10px] text-muted hover:text-emerald-500 font-medium px-1.5 border-l border-border transition-colors"
                      title="Reply to message"
                    >
                      Reply
                    </button>
                  </div>

                  {/* Avatar bubble */}
                  <div className="flex-shrink-0 h-8 w-8 rounded-full bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center font-bold text-emerald-500">
                    {comment.authorName.split(" ").map((n) => n[0]).join("")}
                  </div>

                  {/* Comment bubble */}
                  <div className="flex-1 space-y-1 min-w-0 bg-background/60 border border-border/60 rounded-xl p-3 shadow-sm">
                    <div className="flex items-center justify-between gap-2 border-b border-border/20 pb-1.5 mb-1.5">
                      <span className="font-semibold text-foreground">{comment.authorName}</span>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] text-muted">{formatCommentTime(comment.createdAt)}</span>
                        {isCommentEdited(comment) && (
                          <span className="text-[9px] text-muted/80 italic" title={`Edited on ${formatCommentTime(comment.updatedAt)}`}>(edited)</span>
                        )}
                        {canEditComment(comment) && editingCommentId !== comment.id && (
                          <button
                            type="button"
                            onClick={() => handleStartEdit(comment)}
                            className="text-muted hover:text-emerald-500 transition-colors p-0.5 rounded hover:bg-background/80"
                            title="Edit comment"
                          >
                            <Pencil className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Replied Message Quote Block */}
                    {comment.replyToId && (() => {
                      const parentComment = comments.find(c => c.id === comment.replyToId);
                      if (!parentComment) return null;
                      return (
                        <div
                          onClick={() => {
                            const el = document.getElementById(`comment-${parentComment.id}`);
                            if (el) {
                              el.scrollIntoView({ behavior: "smooth", block: "center" });
                              el.classList.add("bg-emerald-500/10");
                              setTimeout(() => {
                                el.classList.remove("bg-emerald-500/10");
                              }, 1500);
                            }
                          }}
                          className="bg-background/80 border-l-2 border-emerald-500/60 p-2 rounded text-[11px] mb-2 cursor-pointer hover:bg-muted/50 transition-colors"
                        >
                          <span className="font-semibold text-emerald-500 block">{parentComment.authorName}</span>
                          <span className="text-muted truncate block">{parentComment.content}</span>
                        </div>
                      );
                    })()}

                    {editingCommentId === comment.id ? (
                      <div className="space-y-2 mt-1 w-full">
                        <textarea
                          value={editingCommentText}
                          onChange={(e) => setEditingCommentText(e.target.value)}
                          className="w-full rounded-lg border border-border bg-background/80 p-2 text-xs text-foreground outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40"
                          rows={3}
                          disabled={isEditingSubmitting}
                        />
                        <div className="flex justify-end gap-1.5 text-[10px]">
                          <button
                            type="button"
                            onClick={() => setEditingCommentId(null)}
                            className="px-2 py-1 rounded bg-muted hover:bg-muted/80 text-muted-foreground font-medium transition-colors"
                            disabled={isEditingSubmitting}
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSaveEdit(comment.id)}
                            className="px-2.5 py-1 rounded bg-emerald-500 hover:bg-emerald-400 text-white font-bold transition-colors flex items-center gap-1 shadow-sm shadow-emerald-500/25"
                            disabled={isEditingSubmitting || !editingCommentText.trim()}
                          >
                            {isEditingSubmitting ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              "Save"
                            )}
                          </button>
                        </div>
                      </div>
                    ) : (
                      renderContent(comment.content)
                    )}

                    {/* Shared Files */}
                    {comment.attachmentFileNames && comment.attachmentFileNames.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-2 mt-1 border-t border-border/40">
                        {comment.attachmentFileNames.map((name, idx) => (
                          <a
                            key={idx}
                            href={`/api/uploads/${name}?taskId=${task.id}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            download
                            className="inline-flex items-center gap-1.5 rounded bg-background px-2 py-1 border border-border text-[10px] font-medium text-emerald-500 hover:text-emerald-400 hover:bg-card transition-all"
                          >
                            <Paperclip className="h-3 w-3 text-muted" />
                            <span className="truncate max-w-[150px]">
                              {(() => {
                                const base = name.split("/").pop() || name;
                                return base.includes("-") ? base.substring(base.indexOf("-") + 1) : base;
                              })()}
                            </span>
                          </a>
                        ))}
                      </div>
                    )}

                    {/* Reactions Pill Display */}
                    {(() => {
                      const reactionsList = comment.reactions || [];
                      if (reactionsList.length === 0) return null;

                      const grouped: Record<string, { emoji: string; count: number; users: string[] }> = {};
                      reactionsList.forEach(r => {
                        if (!grouped[r.emoji]) {
                          grouped[r.emoji] = { emoji: r.emoji, count: 0, users: [] };
                        }
                        grouped[r.emoji].count++;
                        grouped[r.emoji].users.push(r.userName);
                      });

                      return (
                        <div className="flex flex-wrap gap-1 mt-2 pt-1 border-t border-border/10">
                          {Object.values(grouped).map(rg => (
                            <button
                              key={rg.emoji}
                              type="button"
                              title={`Reacted by: ${rg.users.join(", ")}`}
                              onClick={() => handleToggleReaction(comment.id, rg.emoji)}
                              className="inline-flex items-center gap-1 rounded-full bg-background border border-border px-1.5 py-0.5 text-[10px] hover:bg-card transition-colors shadow-sm"
                            >
                              <span>{rg.emoji}</span>
                              <span className="text-muted-foreground font-semibold">{rg.count}</span>
                            </button>
                          ))}
                        </div>
                      );
                    })()}

                    {/* Seen/Unseen Ticks */}
                    <div className="flex items-center justify-end gap-1 text-[10px] text-muted select-none mt-1">
                      {(() => {
                        if (comment.authorId !== currentUser?.id) return null;
                        const othersSeen = (comment.seenBy || []).filter(id => id !== comment.authorId);
                        const isSeenByOthers = othersSeen.length > 0;
                        const seenNamesList: string[] = [];
                        if (task?.project?.members) {
                          othersSeen.forEach(seenId => {
                            const member = task.project.members.find((m: any) => m.id === seenId);
                            if (member) seenNamesList.push(member.name);
                          });
                        }
                        
                        const tooltipText = seenNamesList.length > 0 
                          ? `Seen by: ${seenNamesList.join(", ")}` 
                          : "Sent";

                        if (isSeenByOthers) {
                          return (
                            <span title={tooltipText} className="inline-flex items-center text-sky-500">
                              <CheckCheck className="h-3 w-3" />
                            </span>
                          );
                        } else {
                          return (
                            <span title={tooltipText} className="inline-flex items-center text-muted-foreground/60">
                              <Check className="h-3 w-3" />
                            </span>
                          );
                        }
                      })()}
                    </div>
                  </div>
                </div>
              ))
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Form */}
          <div className="p-4 border-t border-border bg-background/30">
            <form onSubmit={handleSubmitComment} className="space-y-3">
              {/* Reply Preview Banner */}
              {replyToComment && (
                <div className="flex items-center justify-between bg-muted/65 border-l-4 border-emerald-500 p-2 rounded-lg text-xs animate-slide-up">
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-emerald-500">Replying to {replyToComment.authorName}</p>
                    <p className="text-muted-foreground truncate text-[11px]">{replyToComment.content}</p>
                  </div>
                  <button type="button" onClick={() => setReplyToComment(null)} className="text-muted hover:text-foreground p-1 transition-colors">
                    <X className="h-4 w-4" />
                  </button>
                </div>
              )}

              {/* Selected Files Preview */}
              {selectedFiles.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pb-2">
                  {selectedFiles.map((file, idx) => (
                    <div
                      key={idx}
                      className="inline-flex items-center gap-1.5 rounded bg-background px-2 py-1 border border-border text-[11px] font-medium text-foreground"
                    >
                      <FileText className="h-3 w-3 text-muted" />
                      <span className="truncate max-w-[150px]">{file.name}</span>
                      <button
                        type="button"
                        onClick={() => removeSelectedFile(idx)}
                        className="text-muted hover:text-red-500 p-0.5 rounded transition-colors"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Text Input area */}
              <div className="relative rounded-lg border border-border bg-background focus-within:border-emerald-500 focus-within:ring-1 focus-within:ring-emerald-500/40 transition-all">
                
                {/* Floating Mention Autocomplete list above the input area */}
                {isTagDropdownOpen && (
                  <div className="absolute bottom-full left-3 mb-2 z-50 w-56 rounded-lg border border-border bg-card shadow-2xl py-1 max-h-48 overflow-y-auto">
                    <div className="px-2.5 py-1.5 text-[10px] font-semibold text-muted border-b border-border/60">
                      Project Members {mentionSearchQuery ? `Matching "${mentionSearchQuery}"` : ""}
                    </div>
                    {filteredMembers.length === 0 ? (
                      <div className="px-2.5 py-2 text-[11px] text-muted italic">
                        No matching members
                      </div>
                    ) : (
                      filteredMembers.map((m: any) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => handleTagUser(m.name)}
                          className="w-full text-left px-2.5 py-1.5 text-[11px] text-foreground hover:bg-background/80 transition-colors truncate"
                        >
                          {m.name}
                        </button>
                      ))
                    )}
                  </div>
                )}

                <textarea
                  ref={textareaRef}
                  placeholder="Ask a question or comment... Use @ to mention members"
                  value={commentText}
                  onChange={handleTextareaChange}
                  className="w-full min-h-[60px] max-h-[120px] resize-y bg-transparent p-3 text-xs text-foreground outline-none border-none"
                  onKeyDown={(e) => {
                    if (e.key === "Escape" && isTagDropdownOpen) {
                      e.preventDefault();
                      setIsTagDropdownOpen(false);
                    } else if (e.key === "Enter" && !e.shiftKey && !isTagDropdownOpen) {
                      e.preventDefault();
                      handleSubmitComment(e);
                    }
                  }}
                />

                {/* Toolbar inside input */}
                <div className="flex items-center justify-between border-t border-border/60 bg-background/40 px-3 py-1.5 rounded-b-lg">
                  <div className="flex items-center gap-2">
                    {/* File Attachment button */}
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex h-7 w-7 items-center justify-center rounded hover:bg-card text-muted-foreground hover:text-foreground transition-colors"
                      title="Attach files"
                    >
                      <Paperclip className="h-4 w-4" />
                    </button>
                    <input
                      type="file"
                      ref={fileInputRef}
                      onChange={handleFileChange}
                      className="hidden"
                      multiple
                    />

                    {/* Mentions Tag helper button */}
                    <button
                      type="button"
                      onClick={() => {
                        setIsTagDropdownOpen(!isTagDropdownOpen);
                        if (!isTagDropdownOpen) {
                          setMentionTriggerIndex(commentText.length);
                          setCommentText((prev) => prev + "@");
                          setTimeout(() => textareaRef.current?.focus(), 0);
                        }
                      }}
                      className="inline-flex h-7 w-7 items-center justify-center rounded hover:bg-card text-muted-foreground hover:text-foreground font-bold text-xs transition-colors"
                      title="Tag project member"
                    >
                      @
                    </button>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <span className="text-[10px] text-muted">
                      {commentText.length} / 1000
                    </span>
                    {/* Send button */}
                    <button
                      type="submit"
                      disabled={isSubmitting || (!commentText.trim() && selectedFiles.length === 0)}
                      className="inline-flex h-7 px-3 items-center gap-1.5 rounded bg-emerald-500 hover:bg-emerald-400 disabled:bg-muted text-white disabled:text-muted-foreground text-xs font-semibold transition-all shadow-sm shadow-emerald-500/10 cursor-pointer"
                    >
                      {isSubmitting ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <>
                          <span>Send</span>
                          <Send className="h-3 w-3" />
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </form>
          </div>
        </div>
      </div>
      
      {isEditModalOpen && task && (
        <TaskModal
          open={isEditModalOpen}
          mode="edit"
          onClose={() => setIsEditModalOpen(false)}
          onSave={handleSaveTask}
          nextId={task.id}
          task={task}
          projectFilter={projectFilter}
        />
      )}

      {isEditHoursModalOpen && task && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-background/80 backdrop-blur-sm px-4">
          <div className="w-full max-w-md rounded-2xl bg-card text-foreground shadow-2xl border border-border overflow-hidden">
            <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
              <h2 className="text-sm font-semibold flex items-center gap-2">
                <Clock className="h-4 w-4 text-emerald-500" />
                Edit hours
              </h2>
              <button
                onClick={() => setIsEditHoursModalOpen(false)}
                className="h-7 w-7 rounded-full border border-border text-muted hover:bg-background flex items-center justify-center cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form
              onSubmit={handleSaveWorkedHours}
              className="px-5 py-4 space-y-4 text-sm bg-background"
            >
              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">
                  Date
                </label>
                <input
                  type="date"
                  value={tempDate}
                  onChange={(e) => setTempDate(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground">
                  Worked hours
                </label>
                <input
                  type="number"
                  min={0}
                  step={0.01}
                  value={tempWorkedHours}
                  onChange={(e) => setTempWorkedHours(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-foreground flex items-center gap-1">
                  <FileText className="h-3.5 w-3.5 text-emerald-500" />
                  Description of work
                </label>
                <textarea
                  value={tempWorkDescription}
                  onChange={(e) => {
                    let val = e.target.value;
                    if (val.length > 250) {
                      toast.error("Max characters limit reached");
                      val = val.substring(0, 250);
                    }
                    setTempWorkDescription(val);
                  }}
                  rows={3}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40 resize-y"
                  placeholder="Briefly describe what was done in this time."
                />
                <div className="flex justify-end text-[10px] text-muted-foreground">
                  {tempWorkDescription.length} / 250 characters
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-border mt-2">
                <button
                  type="button"
                  onClick={() => setIsEditHoursModalOpen(false)}
                  className="rounded-lg border border-border bg-background px-4 py-1.5 text-xs text-foreground hover:bg-card cursor-pointer font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingHours}
                  className="rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:bg-muted text-white disabled:text-muted-foreground px-4 py-1.5 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  {isSavingHours ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <>
                      <Clock className="h-3.5 w-3.5" />
                      <span>Save</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
