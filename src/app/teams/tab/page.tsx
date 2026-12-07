"use client";

import { useEffect, useState } from "react";
import { 
  getCurrentUserAction, 
  loginAction, 
  getDailyTimeAction, 
  clockInAction, 
  pauseTimeAction, 
  clockOutAction,
  fetchTasksAction,
  updateTaskAction,
  fetchTimesheetsAction,
  upsertTimesheetAction
} from "@/app/actions";
import { Task, Timesheet } from "@/types";
import toast, { Toaster } from "react-hot-toast";
import { Clock, Play, Pause, Square, Plus, CheckCircle2, AlertCircle, ExternalLink, Calendar, CheckSquare } from "lucide-react";

export default function TeamsTabPage() {
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Login form state
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState("");

  // Tracker state
  const [dailyTime, setDailyTime] = useState<any>(null);
  const [liveSeconds, setLiveSeconds] = useState(0);
  const [trackerLoading, setTrackerLoading] = useState(false);

  // Tasks state
  const [tasks, setTasks] = useState<Task[]>([]);
  const [logTimeTaskId, setLogTimeTaskId] = useState<number | null>(null);
  const [logHours, setLogHours] = useState("");
  const [logNote, setLogNote] = useState("");

  // Timesheet state
  const [timesheet, setTimesheet] = useState<Timesheet | null>(null);

  const todayStr = new Date().toISOString().split("T")[0];

  // Helper for current week Monday
  const getWeekStart = () => {
    const d = new Date();
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1);
    const monday = new Date(d.setDate(diff));
    return monday.toISOString().split("T")[0];
  };

  const weekStartStr = getWeekStart();

  const loadData = async (user: any) => {
    try {
      // Load daily time
      const dt = await getDailyTimeAction(user.id, todayStr);
      if (dt && !("error" in dt)) {
        setDailyTime(dt);
        let secs = dt.totalSeconds || 0;
        if (dt.status === "Clocked In" && dt.lastClockInTime) {
          const diff = Math.floor((Date.now() - new Date(dt.lastClockInTime).getTime()) / 1000);
          secs += Math.max(0, diff);
        }
        setLiveSeconds(secs);
      }

      // Load tasks
      const allTasks = await fetchTasksAction();
      if (Array.isArray(allTasks)) {
        const userTasks = allTasks.filter(t => t.assigneeIds?.includes(user.id));
        const groups: Record<string, Task> = {};
        const hoursMap: Record<string, number> = {};
        userTasks.forEach((t) => {
          const key = `${t.projectId}-${t.name}`;
          if (!groups[key]) {
            groups[key] = { ...t };
            hoursMap[key] = 0;
          }
          hoursMap[key] += t.workedHours || 0;
        });
        const uniqueUserTasks = Object.keys(groups).map((key) => ({
          ...groups[key],
          workedHours: hoursMap[key],
        }));
        setTasks(uniqueUserTasks);
      }

      // Load timesheet
      const allTs = await fetchTimesheetsAction();
      if (Array.isArray(allTs)) {
        const current = allTs.find(ts => ts.employeeId === user.id && ts.weekStart === weekStartStr);
        if (current) setTimesheet(current);
      }
    } catch (err) {
      console.error("Error loading Teams Tab data:", err);
    }
  };

  useEffect(() => {
    (async () => {
      try {
        const user = await getCurrentUserAction();
        if (user) {
          setCurrentUser(user);
          await loadData(user);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  // Live timer tick
  useEffect(() => {
    let interval: any;
    if (dailyTime?.status === "Clocked In") {
      interval = setInterval(() => {
        setLiveSeconds(prev => prev + 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [dailyTime?.status]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginLoading(true);
    setLoginError("");

    try {
      const res = await loginAction(email, password);
      if (res.success) {
        const user = await getCurrentUserAction();
        setCurrentUser(user);
        if (user) await loadData(user);
        toast.success("Logged in successfully!");
      } else {
        setLoginError(res.message || "Invalid web app credentials.");
      }
    } catch (err: any) {
      setLoginError(err.message || "Failed to log in.");
    } finally {
      setLoginLoading(false);
    }
  };

  const handleClockIn = async () => {
    if (!currentUser) return;
    setTrackerLoading(true);
    try {
      const res = await clockInAction(currentUser.id, todayStr);
      setDailyTime(res);
      toast.success("Clocked in successfully!");
    } catch (err: any) {
      toast.error(err.message || "Error clocking in");
    } finally {
      setTrackerLoading(false);
    }
  };

  const handlePause = async () => {
    if (!currentUser) return;
    setTrackerLoading(true);
    try {
      const res = await pauseTimeAction(currentUser.id, todayStr);
      setDailyTime(res);
      toast.success("Timer paused");
    } catch (err: any) {
      toast.error(err.message || "Error pausing timer");
    } finally {
      setTrackerLoading(false);
    }
  };

  const handleClockOut = async () => {
    if (!currentUser) return;
    setTrackerLoading(true);
    try {
      const res = await clockOutAction(currentUser.id, todayStr);
      setDailyTime(res);
      toast.success("Clocked out successfully!");
    } catch (err: any) {
      toast.error(err.message || "Error clocking out");
    } finally {
      setTrackerLoading(false);
    }
  };

  const handleStatusChange = async (task: Task, newStatus: string) => {
    try {
      await updateTaskAction(task.id, { status: newStatus as any });
      setTasks(prev => prev.map(t => t.id === task.id ? { ...t, status: newStatus as any } : t));
      toast.success(`Task #${task.id} set to ${newStatus}`);
    } catch (err: any) {
      toast.error("Failed to update status");
    }
  };

  const handleLogTaskTime = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!logTimeTaskId || !logHours) return;
    const task = tasks.find(t => t.id === logTimeTaskId);
    if (!task) return;

    try {
      const additional = parseFloat(logHours);
      const newTotal = (task.workedHours || 0) + additional;
      await updateTaskAction(task.id, { workedHours: newTotal });
      setTasks(prev => prev.map(t => t.id === task.id ? { ...t, workedHours: newTotal } : t));
      toast.success(`Logged ${additional} hrs to task #${task.id}`);
      setLogTimeTaskId(null);
      setLogHours("");
      setLogNote("");
    } catch (err: any) {
      toast.error("Failed to log time");
    }
  };

  const handleSubmitTimesheet = async () => {
    if (!currentUser) return;
    try {
      const res = await upsertTimesheetAction({
        employeeId: currentUser.id,
        weekStart: weekStartStr,
        status: "Submitted"
      });
      setTimesheet(res);
      toast.success("Timesheet submitted for review!");
    } catch (err: any) {
      toast.error("Failed to submit timesheet");
    }
  };

  const formatSeconds = (sec: number) => {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background text-foreground flex items-center justify-center p-6">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-emerald-500"></div>
      </div>
    );
  }

  // Not logged in -> Show Timeaura Web App Credentials Login
  if (!currentUser) {
    return (
      <div className="min-h-screen bg-background text-foreground flex items-center justify-center p-4">
        <Toaster position="top-center" />
        <div className="max-w-md w-full bg-card border border-border rounded-2xl p-8 shadow-xl">
          <div className="text-center mb-6">
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 mb-3">
              <Clock className="w-7 h-7" />
            </div>
            <h2 className="text-2xl font-bold text-foreground tracking-tight">Timeaura for Teams</h2>
            <p className="text-sm text-muted mt-1">Sign in with your Timeaura web app credentials</p>
          </div>

          {loginError && (
            <div className="mb-4 p-3 bg-red-500/10 border border-red-500/30 text-red-400 text-sm rounded-xl">
              {loginError}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-muted uppercase tracking-wider mb-1.5">
                Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="name@company.com"
                className="w-full bg-background border border-border rounded-xl px-4 py-2.5 text-foreground placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-emerald-500/60 transition"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-muted uppercase tracking-wider mb-1.5">
                Password
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full bg-background border border-border rounded-xl px-4 py-2.5 text-foreground placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-emerald-500/60 transition"
              />
            </div>

            <button
              type="submit"
              disabled={loginLoading}
              className="w-full mt-2 bg-emerald-500 hover:bg-emerald-400 text-white font-semibold py-3 px-4 rounded-xl shadow transition disabled:opacity-50 cursor-pointer"
            >
              {loginLoading ? "Authenticating..." : "Sign In to Timeaura"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // Logged in Teams Tab Dashboard
  return (
    <div className="min-h-screen bg-background text-foreground p-4 sm:p-6 font-sans">
      <Toaster position="top-right" />
      
      {/* Top Header */}
      <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-border">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 flex items-center justify-center font-bold">
            TA
          </div>
          <div>
            <h1 className="text-xl font-bold text-foreground flex items-center gap-2">
              Timeaura Hub
              <span className="text-xs bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 px-2.5 py-0.5 rounded-full font-semibold">MS Teams Tab</span>
            </h1>
            <p className="text-xs text-muted">
              Welcome, <strong className="text-foreground">{currentUser.name}</strong> ({currentUser.email})
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <a
            href="/"
            target="_blank"
            rel="noreferrer"
            className="text-xs bg-card hover:bg-background border border-border text-foreground px-3.5 py-2 rounded-xl transition flex items-center gap-1.5"
          >
            <span>Open Web App</span>
            <ExternalLink className="w-3.5 h-3.5 text-muted" />
          </a>
        </div>
      </div>

      <div className="max-w-6xl mx-auto mt-6 grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left Column: Time Tracking & Timesheets */}
        <div className="space-y-6">
          {/* Clock In / Out Widget */}
          <div className="bg-card border border-border rounded-2xl p-5 shadow-sm">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-muted mb-4 flex items-center justify-between">
              <span>Time Tracker</span>
              <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                dailyTime?.status === "Clocked In" 
                  ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/30" 
                  : dailyTime?.status === "Paused"
                  ? "bg-amber-500/10 text-amber-400 border border-amber-500/30"
                  : "bg-background border border-border text-muted"
              }`}>
                <span className={`w-2 h-2 rounded-full ${dailyTime?.status === "Clocked In" ? "bg-emerald-400 animate-pulse" : "bg-muted"}`}></span>
                {dailyTime?.status || "Not Started"}
              </span>
            </h2>

            <div className="text-center my-6">
              <div className="text-4xl font-mono font-extrabold text-foreground tracking-wider">
                {formatSeconds(liveSeconds)}
              </div>
              <p className="text-xs text-muted mt-1">Today ({todayStr})</p>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {dailyTime?.status === "Clocked In" ? (
                <>
                  <button
                    onClick={handlePause}
                    disabled={trackerLoading}
                    className="col-span-1 bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 font-semibold py-2.5 rounded-xl text-xs border border-amber-500/30 transition cursor-pointer flex items-center justify-center gap-1"
                  >
                    <Pause className="w-3.5 h-3.5" /> Pause
                  </button>
                  <button
                    onClick={handleClockOut}
                    disabled={trackerLoading}
                    className="col-span-2 bg-red-500/10 hover:bg-red-500/20 text-red-400 font-semibold py-2.5 rounded-xl text-xs border border-red-500/30 transition cursor-pointer flex items-center justify-center gap-1"
                  >
                    <Square className="w-3.5 h-3.5" /> Clock Out
                  </button>
                </>
              ) : dailyTime?.status === "Paused" ? (
                <>
                  <button
                    onClick={handleClockIn}
                    disabled={trackerLoading}
                    className="col-span-2 bg-emerald-500 hover:bg-emerald-400 text-white font-semibold py-2.5 rounded-xl text-xs shadow transition cursor-pointer flex items-center justify-center gap-1"
                  >
                    <Play className="w-3.5 h-3.5" /> Resume
                  </button>
                  <button
                    onClick={handleClockOut}
                    disabled={trackerLoading}
                    className="col-span-1 bg-red-500/10 hover:bg-red-500/20 text-red-400 font-semibold py-2.5 rounded-xl text-xs border border-red-500/30 transition cursor-pointer flex items-center justify-center gap-1"
                  >
                    <Square className="w-3.5 h-3.5" /> Out
                  </button>
                </>
              ) : (
                <button
                  onClick={handleClockIn}
                  disabled={trackerLoading}
                  className="col-span-3 bg-emerald-500 hover:bg-emerald-400 text-white font-semibold py-3 rounded-xl text-sm shadow transition cursor-pointer flex items-center justify-center gap-2"
                >
                  <Play className="w-4 h-4" /> Clock In for Today
                </button>
              )}
            </div>
          </div>

          {/* Weekly Timesheet Card */}
          <div className="bg-card border border-border rounded-2xl p-5 shadow-sm">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-muted mb-3 flex items-center justify-between">
              <span className="flex items-center gap-1.5"><Calendar className="w-4 h-4 text-emerald-500" /> Weekly Timesheet</span>
              <span className="text-xs text-muted">Week of {weekStartStr}</span>
            </h2>

            <div className="p-3.5 bg-background rounded-xl border border-border mb-4 flex items-center justify-between">
              <div>
                <p className="text-xs text-muted">Current Status</p>
                <p className="text-sm font-bold text-foreground mt-0.5">{timesheet?.status || "Draft / Not Submitted"}</p>
              </div>
              <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                timesheet?.status === "Approved" ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/30" :
                timesheet?.status === "Submitted" ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/40" :
                "bg-amber-500/10 text-amber-400 border border-amber-500/30"
              }`}>
                {timesheet?.status || "Draft"}
              </span>
            </div>

            <button
              onClick={handleSubmitTimesheet}
              disabled={timesheet?.status === "Submitted" || timesheet?.status === "Approved"}
              className="w-full bg-emerald-500 hover:bg-emerald-400 text-white font-semibold py-2.5 rounded-xl text-xs transition disabled:opacity-40 cursor-pointer"
            >
              {timesheet?.status === "Submitted" ? "Submitted for Review" : "Submit Timesheet for Review"}
            </button>
          </div>
        </div>

        {/* Right Column: Assigned Tasks List & Quick Logger */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-card border border-border rounded-2xl p-5 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-bold text-foreground flex items-center gap-1.5">
                  <CheckSquare className="w-4 h-4 text-emerald-500" /> Your Assigned Tasks
                </h2>
                <p className="text-xs text-muted">Manage tasks and log hours directly from Teams</p>
              </div>
              <span className="bg-background border border-border text-foreground text-xs px-2.5 py-1 rounded-full font-semibold">
                {tasks.length} tasks
              </span>
            </div>

            {tasks.length === 0 ? (
              <div className="text-center py-10 text-muted text-sm">
                🎉 No active tasks assigned to you right now.
              </div>
            ) : (
              <div className="space-y-3">
                {tasks.map(task => (
                  <div 
                    key={task.id}
                    className="p-4 bg-background/60 hover:bg-background border border-border rounded-xl transition flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono font-bold text-emerald-400">#{task.id}</span>
                        <h3 className="text-sm font-semibold text-foreground">{task.name}</h3>
                      </div>
                      <p className="text-xs text-muted">
                        Project: <strong className="text-foreground">{task.projectName}</strong> • Worked: <strong className="text-emerald-400">{task.workedHours || 0} hrs</strong>
                      </p>
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-center">
                      <select
                        value={task.status}
                        onChange={e => handleStatusChange(task, e.target.value)}
                        className="bg-card border border-border text-foreground text-xs rounded-lg px-2.5 py-1.5 focus:outline-none"
                      >
                        <option value="Not Started">Not Started</option>
                        <option value="In Progress">In Progress</option>
                        <option value="Testing">Testing</option>
                        <option value="Completed">Completed</option>
                      </select>

                      <button
                        onClick={() => setLogTimeTaskId(task.id)}
                        className="bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-xs font-semibold px-3 py-1.5 rounded-lg transition cursor-pointer"
                      >
                        + Log Time
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Quick Log Time Modal / Form */}
          {logTimeTaskId && (
            <div className="bg-card border border-emerald-500/40 rounded-2xl p-5 shadow-lg">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                  <Clock className="w-4 h-4 text-emerald-500" /> Log Time on Task #{logTimeTaskId}
                </h3>
                <button 
                  onClick={() => setLogTimeTaskId(null)}
                  className="text-xs text-muted hover:text-foreground cursor-pointer"
                >
                  Cancel
                </button>
              </div>

              <form onSubmit={handleLogTaskTime} className="flex flex-wrap gap-3 items-end">
                <div className="w-32">
                  <label className="block text-xs text-muted mb-1">Hours</label>
                  <input
                    type="number"
                    step="0.25"
                    min="0.25"
                    required
                    placeholder="e.g. 1.5"
                    value={logHours}
                    onChange={e => setLogHours(e.target.value)}
                    className="w-full bg-background border border-border rounded-xl px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-emerald-500/60"
                  />
                </div>
                <div className="flex-1 min-w-[200px]">
                  <label className="block text-xs text-muted mb-1">Work Description (Optional)</label>
                  <input
                    type="text"
                    placeholder="What did you work on?"
                    value={logNote}
                    onChange={e => setLogNote(e.target.value)}
                    className="w-full bg-background border border-border rounded-xl px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-emerald-500/60"
                  />
                </div>
                <button
                  type="submit"
                  className="bg-emerald-500 hover:bg-emerald-400 text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow transition cursor-pointer"
                >
                  Save Work Time
                </button>
              </form>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
