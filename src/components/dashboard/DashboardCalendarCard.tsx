// src/components/dashboard/DashboardCalendarCard.tsx
"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Cake,
  PartyPopper,
  Sparkles,
  Users,
} from "lucide-react";
import { fetchBirthdaysAction, type BirthdayMember } from "@/app/actions";

interface DashboardCalendarCardProps {
  className?: string;
}

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function DashboardCalendarCard({
  className = "",
}: DashboardCalendarCardProps) {
  const today = useMemo(() => new Date(), []);
  const todayYear = today.getFullYear();
  const todayMonth = today.getMonth(); // 0-11
  const todayDate = today.getDate();

  const [currentYear, setCurrentYear] = useState(todayYear);
  const [currentMonth, setCurrentMonth] = useState(todayMonth);
  const [selectedDay, setSelectedDay] = useState<number | null>(todayDate);
  const [members, setMembers] = useState<BirthdayMember[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function loadBirthdays() {
      try {
        const data = await fetchBirthdaysAction();
        setMembers(data || []);
      } catch (err) {
        console.error("Failed to load birthday data:", err);
      } finally {
        setIsLoading(false);
      }
    }
    loadBirthdays();
  }, []);

  const handlePrevMonth = () => {
    if (currentMonth === 0) {
      setCurrentMonth(11);
      setCurrentYear((prev) => prev - 1);
    } else {
      setCurrentMonth((prev) => prev - 1);
    }
    setSelectedDay(null);
  };

  const handleNextMonth = () => {
    if (currentMonth === 11) {
      setCurrentMonth(0);
      setCurrentYear((prev) => prev + 1);
    } else {
      setCurrentMonth((prev) => prev + 1);
    }
    setSelectedDay(null);
  };

  const handleGoToday = () => {
    setCurrentYear(todayYear);
    setCurrentMonth(todayMonth);
    setSelectedDay(todayDate);
  };

  // Days calculation for current view month
  const firstDayOfWeek = new Date(currentYear, currentMonth, 1).getDay();
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();

  // Map of dayOfMonth -> BirthdayMember[] for current view month (1-indexed month)
  const birthdaysInViewMonth = useMemo(() => {
    const map = new Map<number, BirthdayMember[]>();
    const vMonth = currentMonth + 1; // 1-12
    for (const m of members) {
      if (m.birthMonth === vMonth) {
        if (!map.has(m.birthDay)) {
          map.set(m.birthDay, []);
        }
        map.get(m.birthDay)!.push(m);
      }
    }
    return map;
  }, [members, currentMonth]);

  // Today's birthdays
  const todaysBirthdays = useMemo(() => {
    const vMonth = todayMonth + 1;
    return members.filter((m) => m.birthMonth === vMonth && m.birthDay === todayDate);
  }, [members, todayMonth, todayDate]);

  // Upcoming birthdays (within next 45 days)
  const upcomingBirthdays = useMemo(() => {
    const now = new Date(todayYear, todayMonth, todayDate);
    const list: { member: BirthdayMember; daysLeft: number; dateStr: string }[] = [];

    for (const m of members) {
      let bdayDate = new Date(todayYear, m.birthMonth - 1, m.birthDay);
      if (bdayDate < now) {
        bdayDate = new Date(todayYear + 1, m.birthMonth - 1, m.birthDay);
      }
      const diffTime = bdayDate.getTime() - now.getTime();
      const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));

      if (diffDays >= 0 && diffDays <= 45) {
        list.push({
          member: m,
          daysLeft: diffDays,
          dateStr: `${MONTH_NAMES[m.birthMonth - 1].slice(0, 3)} ${m.birthDay}`,
        });
      }
    }

    return list.sort((a, b) => a.daysLeft - b.daysLeft).slice(0, 5);
  }, [members, todayYear, todayMonth, todayDate]);

  // Selected day birthday info
  const selectedDayBirthdays = selectedDay ? birthdaysInViewMonth.get(selectedDay) : null;

  return (
    <div
      className={`rounded-2xl border border-border bg-card p-4 sm:p-5 flex flex-col justify-between h-[390px] shadow-sm relative overflow-hidden ${className}`}
    >
      {/* Top Header */}
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-border/70 shrink-0 min-w-0">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <div className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-purple-500/10 text-purple-400 border border-purple-500/20 shadow-xs shrink-0">
            <CalendarIcon className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-semibold tracking-tight text-foreground truncate">
              Calendar & Birthdays
            </h3>
            <p className="text-[11px] text-muted truncate">
              Team schedule & birthdays
            </p>
          </div>
        </div>

        {/* Month Navigation & Today Button */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={handleGoToday}
            className="text-[11px] font-medium px-2 py-1 rounded-lg bg-background hover:bg-muted/60 border border-border text-foreground transition cursor-pointer"
            title="Jump to Current Month & Day"
          >
            Today
          </button>
          <div className="inline-flex items-center rounded-lg bg-background border border-border p-0.5">
            <button
              type="button"
              onClick={handlePrevMonth}
              className="p-1 rounded hover:bg-muted text-muted hover:text-foreground transition cursor-pointer"
              title="Previous Month"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <span className="text-[11px] font-semibold text-foreground px-1.5 min-w-[70px] text-center">
              {MONTH_NAMES[currentMonth].slice(0, 3)} {currentYear}
            </span>
            <button
              type="button"
              onClick={handleNextMonth}
              className="p-1 rounded hover:bg-muted text-muted hover:text-foreground transition cursor-pointer"
              title="Next Month"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Calendar Grid & Days */}
      <div className="mt-2 flex-1 flex flex-col justify-center min-h-0">
        {/* Days of Week Header */}
        <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-muted mb-1.5">
          {DAY_NAMES.map((d) => (
            <div key={d} className="py-1">
              {d}
            </div>
          ))}
        </div>

        {/* Calendar Day Cells */}
        <div className="grid grid-cols-7 gap-1 text-center text-xs">
          {/* Empty cells before month start */}
          {Array.from({ length: firstDayOfWeek }).map((_, i) => (
            <div key={`empty-${i}`} className="h-7 w-full" />
          ))}

          {/* Month Day numbers */}
          {Array.from({ length: daysInMonth }).map((_, i) => {
            const dayNum = i + 1;
            const isToday =
              currentYear === todayYear &&
              currentMonth === todayMonth &&
              dayNum === todayDate;
            const hasBirthdays = birthdaysInViewMonth.has(dayNum);
            const isSelected = selectedDay === dayNum;

            return (
              <button
                key={`day-${dayNum}`}
                type="button"
                onClick={() => setSelectedDay(dayNum)}
                className={`relative h-7 w-full rounded-lg flex items-center justify-center text-xs font-medium transition-all cursor-pointer ${
                  isToday
                    ? "bg-emerald-500 text-white font-bold shadow-md ring-2 ring-emerald-400/40"
                    : isSelected
                    ? "bg-purple-500/20 text-purple-300 font-semibold ring-1 ring-purple-500/40"
                    : hasBirthdays
                    ? "bg-pink-500/10 text-pink-400 font-semibold hover:bg-pink-500/20"
                    : "text-foreground/80 hover:bg-muted/70"
                }`}
                title={
                  hasBirthdays
                    ? `🎂 Birthday: ${birthdaysInViewMonth
                        .get(dayNum)!
                        .map((m) => `${m.name} (${m.role || "Member"})`)
                        .join(", ")}`
                    : `${MONTH_NAMES[currentMonth]} ${dayNum}, ${currentYear}`
                }
              >
                <span>{dayNum}</span>
                {hasBirthdays && (
                  <span
                    className={`absolute -top-0.5 -right-0.5 flex h-2.5 w-2.5 items-center justify-center rounded-full ${
                      isToday ? "bg-amber-300 ring-1 ring-emerald-600" : "bg-pink-500"
                    }`}
                    title="Birthday"
                  >
                    <span className="sr-only">Birthday</span>
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom Birthday Highlights & Celebrations Strip */}
      <div className="mt-3 pt-3 border-t border-border/50">
        {todaysBirthdays.length > 0 ? (
          /* Today's Celebration Banner */
          <div className="p-2.5 rounded-xl bg-pink-500/15 border border-pink-500/30 text-pink-300 flex items-center gap-3 animate-in fade-in duration-200">
            <div className="p-1.5 rounded-lg bg-pink-500/20 text-pink-400 shrink-0">
              <PartyPopper className="h-5 w-5 animate-bounce" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-pink-200 truncate">
                🎉 Today's Birthday: {todaysBirthdays.map((m) => m.name).join(", ")}
              </p>
              <p className="text-[11px] text-pink-300/80 truncate mt-0.5">
                {todaysBirthdays.map((m) => m.role || "Team Member").join(" • ")} — Wish them a wonderful birthday! 🎂
              </p>
            </div>
          </div>
        ) : selectedDay && selectedDayBirthdays && selectedDayBirthdays.length > 0 ? (
          /* Selected Day Birthdays */
          <div className="p-2.5 rounded-xl bg-purple-500/15 border border-purple-500/30 text-purple-200 flex items-center gap-3 animate-in fade-in duration-200">
            <div className="p-1.5 rounded-lg bg-purple-500/20 text-purple-400 shrink-0">
              <Cake className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-purple-100 truncate">
                {MONTH_NAMES[currentMonth]} {selectedDay} Birthday:{" "}
                {selectedDayBirthdays.map((m) => m.name).join(", ")}
              </p>
              <p className="text-[11px] text-purple-300/80 truncate mt-0.5">
                {selectedDayBirthdays.map((m) => m.role || "Member").join(" • ")}
              </p>
            </div>
          </div>
        ) : upcomingBirthdays.length > 0 ? (
          /* Upcoming Birthdays Strip */
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-muted">
              <span className="flex items-center gap-1.5 font-medium text-foreground">
                <Cake className="h-3.5 w-3.5 text-pink-400" />
                Upcoming Birthdays
              </span>
              <span className="text-[11px] text-muted">Next 45 days</span>
            </div>
            <div className="flex items-center gap-2 overflow-x-auto py-0.5 custom-scrollbar">
              {upcomingBirthdays.map((item) => (
                <div
                  key={item.member.id}
                  className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-background/80 hover:bg-background border border-border/80 text-xs shrink-0 transition"
                  title={`${item.member.name} (${item.member.role || "Member"}) - ${item.dateStr}`}
                >
                  <span className="h-2 w-2 rounded-full bg-pink-400 shrink-0" />
                  <span className="font-semibold text-foreground truncate max-w-[95px]">
                    {item.member.firstName || item.member.name}
                  </span>
                  <span className="text-muted text-[10px] bg-muted/60 px-1.5 py-0.5 rounded">
                    {item.daysLeft === 0
                      ? "Today"
                      : item.daysLeft === 1
                      ? "Tomorrow"
                      : `In ${item.daysLeft}d`}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ) : (
          /* Empty State */
          <div className="flex items-center justify-between text-xs text-muted">
            <span className="flex items-center gap-1.5">
              <Cake className="h-4 w-4 text-muted/80" />
              No birthdays in the next 45 days
            </span>
            <span className="text-[11px]">All members up to date</span>
          </div>
        )}
      </div>
    </div>
  );
}
