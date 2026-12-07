import { useEffect, FormEvent, useState, ChangeEvent } from "react";
import { NotificationPayload } from "@/lib/settings";
import { updateAdminNotificationsAction } from "@/app/actions";
import { useUser } from "@/components/UserProvider";
import { toast } from "react-hot-toast";
import { Mail, CheckSquare, FileText, ShieldAlert, BellRing } from "lucide-react";

export default function NotificationForm() {
  const { user, refreshUser } = useUser();
  const [form, setForm] = useState<NotificationPayload>({
    email: user?.emailNotifications ?? true,
    taskAssignment: user?.taskAssignmentNotifications ?? true,
    taskUpdate: user?.taskUpdateNotifications ?? true,
    taskStatus: user?.taskStatusNotifications ?? true,
    taskMention: user?.taskMentionNotifications ?? true,
    weeklyReport: user?.weeklyReport ?? false,
    securityAlerts: user?.securityAlerts ?? true,
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (user) {
      setForm({
        email: user.emailNotifications ?? true,
        taskAssignment: user.taskAssignmentNotifications ?? true,
        taskUpdate: user.taskUpdateNotifications ?? true,
        taskStatus: user.taskStatusNotifications ?? true,
        taskMention: user.taskMentionNotifications ?? true,
        weeklyReport: user.weeklyReport ?? false,
        securityAlerts: user.securityAlerts ?? true,
      });
    }
  }, [user]);

  function handleChange(e: ChangeEvent<HTMLInputElement>) {
    const { name, checked } = e.target;
    setForm((prev) => ({ ...prev, [name]: checked }));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!user) return;

    setSaving(true);
    try {
      await updateAdminNotificationsAction(user.id, {
        emailNotifications: form.email,
        taskAssignmentNotifications: form.taskAssignment,
        taskUpdateNotifications: form.taskUpdate,
        taskStatusNotifications: form.taskStatus,
        taskMentionNotifications: form.taskMention,
        weeklyReport: form.weeklyReport,
        securityAlerts: form.securityAlerts,
      });
      await refreshUser();
      toast.success("Notification preferences saved.");
    } catch (err: any) {
      toast.error(err.message || "Failed to update notifications");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3.5 flex items-start gap-3">
        <BellRing className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
        <p className="text-xs text-muted leading-relaxed">
          <strong className="text-foreground font-semibold">In-app notifications</strong> are always delivered in real-time to your topbar notification bell. The settings below control your <strong className="text-foreground font-semibold">email notifications</strong>.
        </p>
      </div>

      {/* Master Toggle */}
      <div className="rounded-2xl border border-border/80 bg-background/50 p-4 sm:p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-xl bg-purple-500/10 text-purple-400 mt-0.5">
              <Mail className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm sm:text-base font-semibold text-foreground">
                Email Notifications
              </p>
              <p className="text-xs sm:text-sm text-muted">
                Master switch for receiving notifications and updates via email.
              </p>
            </div>
          </div>

          <ToggleSwitch
            name="email"
            checked={form.email}
            onChange={handleChange}
            label="Master email notifications toggle"
          />
        </div>
      </div>

      {/* Task & Activity Notifications */}
      <div className={`space-y-3 transition-opacity duration-200 ${!form.email ? "opacity-50 pointer-events-none" : ""}`}>
        <div className="flex items-center gap-2 px-1">
          <CheckSquare className="w-4 h-4 text-emerald-400" />
          <h3 className="text-xs sm:text-sm font-semibold tracking-wide uppercase text-muted">
            Task & Activity Notifications
          </h3>
        </div>

        <div className="space-y-2.5">
          <ToggleRow
            label="Task Assignments"
            description="Receive an email when a new task is assigned to you."
            name="taskAssignment"
            checked={form.taskAssignment}
            disabled={!form.email}
            onChange={handleChange}
          />
          <ToggleRow
            label="Task Updates"
            description="Receive an email when details or descriptions of your assigned tasks change."
            name="taskUpdate"
            checked={form.taskUpdate}
            disabled={!form.email}
            onChange={handleChange}
          />
          <ToggleRow
            label="Task Status Changes"
            description="Receive an email when a task's status is changed (e.g. In Progress, Completed)."
            name="taskStatus"
            checked={form.taskStatus}
            disabled={!form.email}
            onChange={handleChange}
          />
          <ToggleRow
            label="Comments & Mentions"
            description="Receive an email when someone mentions or tags you in a task discussion."
            name="taskMention"
            checked={form.taskMention}
            disabled={!form.email}
            onChange={handleChange}
          />
        </div>
      </div>

      {/* Reports & Activity */}
      <div className={`space-y-3 transition-opacity duration-200 ${!form.email ? "opacity-50 pointer-events-none" : ""}`}>
        <div className="flex items-center gap-2 px-1">
          <FileText className="w-4 h-4 text-blue-400" />
          <h3 className="text-xs sm:text-sm font-semibold tracking-wide uppercase text-muted">
            Reports & Summaries
          </h3>
        </div>

        <div className="space-y-2.5">
          <ToggleRow
            label="Weekly Report"
            description="Get a weekly summary of your tracked time and completed tasks."
            name="weeklyReport"
            checked={form.weeklyReport}
            disabled={!form.email}
            onChange={handleChange}
          />
        </div>
      </div>

      {/* Security Alerts */}
      <div className={`space-y-3 transition-opacity duration-200 ${!form.email ? "opacity-50 pointer-events-none" : ""}`}>
        <div className="flex items-center gap-2 px-1">
          <ShieldAlert className="w-4 h-4 text-amber-400" />
          <h3 className="text-xs sm:text-sm font-semibold tracking-wide uppercase text-muted">
            Security & System
          </h3>
        </div>

        <div className="space-y-2.5">
          <ToggleRow
            label="Security Alerts"
            description="Be notified about sign-ins, security events, and account changes."
            name="securityAlerts"
            checked={form.securityAlerts}
            disabled={!form.email}
            onChange={handleChange}
          />
        </div>
      </div>

      <div className="flex items-center gap-3 pt-2">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center justify-center rounded-lg bg-emerald-500 px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-emerald-400 disabled:opacity-60 transition-colors"
        >
          {saving ? "Saving..." : "Save changes"}
        </button>
      </div>
    </form>
  );
}

type ToggleRowProps = {
  label: string;
  description: string;
  name: keyof NotificationPayload;
  checked: boolean;
  disabled?: boolean;
  onChange: (e: ChangeEvent<HTMLInputElement>) => void;
};

function ToggleRow({
  label,
  description,
  name,
  checked,
  disabled = false,
  onChange,
}: ToggleRowProps) {
  return (
    <div className="flex items-start justify-between gap-4 rounded-xl border border-border bg-background/60 px-4 py-3 hover:bg-background/80 transition-colors">
      <div>
        <p className="text-sm font-medium text-foreground">{label}</p>
        <p className="text-xs text-muted mt-0.5">{description}</p>
      </div>

      <ToggleSwitch
        name={name}
        checked={checked}
        disabled={disabled}
        onChange={onChange}
        label={label}
      />
    </div>
  );
}

type ToggleSwitchProps = {
  name: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (e: ChangeEvent<HTMLInputElement>) => void;
  label: string;
};

function ToggleSwitch({
  name,
  checked,
  disabled = false,
  onChange,
  label,
}: ToggleSwitchProps) {
  return (
    <label className={`relative inline-flex items-center ${disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer"}`}>
      <span className="sr-only">{label}</span>

      <input
        type="checkbox"
        name={name}
        checked={checked}
        disabled={disabled}
        onChange={onChange}
        className="sr-only peer"
      />

      <div
        className="
          w-9 h-5
          bg-muted
          rounded-full
          transition-colors
          peer-checked:bg-emerald-500
          relative
          after:content-['']
          after:absolute
          after:top-[2px]
          after:left-[2px]
          after:h-4
          after:w-4
          after:rounded-full
          after:bg-background
          after:shadow
          after:transition-all
          peer-checked:after:translate-x-4
        "
      />
    </label>
  );
}
