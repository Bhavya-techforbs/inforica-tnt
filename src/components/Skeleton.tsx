import React from "react";

// Individual small skeleton line
export const SkeletonText = ({ className = "h-4 w-full" }: { className?: string }) => (
  <div className={`animate-pulse bg-border/60 dark:bg-border/30 rounded ${className}`}></div>
);

// Table Body Skeleton (replaces the tbody content while loading)
export const SkeletonTableBody = ({ cols, rows = 5 }: { cols: number; rows?: number }) => {
  const widths = ["w-3/4", "w-5/6", "w-2/3", "w-1/2", "w-4/5"];
  return (
    <>
      {Array.from({ length: rows }).map((_, r) => (
        <tr key={r} className="animate-pulse border-b border-border/40">
          {Array.from({ length: cols }).map((_, c) => (
            <td key={c} className="px-4 py-4 align-middle">
              <div className={`h-4 bg-border/60 dark:bg-border/30 rounded ${widths[(r + c) % widths.length]}`}></div>
            </td>
          ))}
        </tr>
      ))}
    </>
  );
};

// Summary Cards Skeleton (e.g. for homepage metrics)
export const SkeletonSummaryCards = ({ count = 4 }: { count?: number }) => (
  <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 md:grid-cols-4 w-full mb-6">
    {Array.from({ length: count }).map((_, i) => (
      <div key={i} className="animate-pulse rounded-xl border border-border bg-card p-4 flex items-center justify-between">
        <div className="space-y-3 w-2/3">
          <div className="h-3 bg-border/60 dark:bg-border/30 rounded w-1/2"></div>
          <div className="h-7 bg-border/60 dark:bg-border/30 rounded w-1/3"></div>
          <div className="h-2 bg-border/60 dark:bg-border/30 rounded w-5/6"></div>
        </div>
        <div className="h-9 w-9 rounded-full bg-border/60 dark:bg-border/30"></div>
      </div>
    ))}
  </div>
);

// Dashboard Charts / Content Skeleton
export const SkeletonCharts = () => (
  <div className="grid gap-6 md:grid-cols-2 w-full animate-pulse">
    <div className="rounded-xl border border-border bg-card p-6 space-y-4">
      <div className="h-4 bg-border/60 dark:bg-border/30 rounded w-1/4"></div>
      <div className="h-64 bg-border/40 dark:bg-border/20 rounded w-full flex items-end justify-between p-4">
        <div className="w-8 bg-border/60 dark:bg-border/30 rounded-t h-1/3"></div>
        <div className="w-8 bg-border/60 dark:bg-border/30 rounded-t h-2/3"></div>
        <div className="w-8 bg-border/60 dark:bg-border/30 rounded-t h-1/2"></div>
        <div className="w-8 bg-border/60 dark:bg-border/30 rounded-t h-4/5"></div>
        <div className="w-8 bg-border/60 dark:bg-border/30 rounded-t h-3/5"></div>
      </div>
    </div>
    <div className="rounded-xl border border-border bg-card p-6 space-y-4">
      <div className="h-4 bg-border/60 dark:bg-border/30 rounded w-1/3"></div>
      <div className="h-64 bg-border/40 dark:bg-border/20 rounded w-full flex items-center justify-center">
        <div className="h-32 w-32 rounded-full border-8 border-border/60 dark:border-border/30 border-t-transparent"></div>
      </div>
    </div>
  </div>
);

// Timesheet / Week Grid Skeleton
export const SkeletonTimesheet = () => (
  <div className="animate-pulse space-y-6 w-full">
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="h-6 bg-border/60 dark:bg-border/30 rounded w-1/4"></div>
      <div className="flex gap-2">
        <div className="h-9 w-24 bg-border/60 dark:bg-border/30 rounded-lg"></div>
        <div className="h-9 w-32 bg-border/60 dark:bg-border/30 rounded-lg"></div>
      </div>
    </div>
    <div className="border border-border bg-card rounded-xl overflow-hidden">
      <div className="grid grid-cols-8 border-b border-border bg-muted/20 p-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="h-4 bg-border/60 dark:bg-border/30 rounded w-2/3 mx-auto"></div>
        ))}
      </div>
      <div className="divide-y divide-border">
        {Array.from({ length: 4 }).map((_, r) => (
          <div key={r} className="grid grid-cols-8 p-4 gap-4 items-center">
            {Array.from({ length: 8 }).map((_, c) => (
              <div key={c} className="h-8 bg-border/40 dark:bg-border/20 rounded w-5/6 mx-auto"></div>
            ))}
          </div>
        ))}
      </div>
    </div>
  </div>
);

// Page Header / Filter Area Skeleton
export const SkeletonPageHeader = () => (
  <div className="animate-pulse flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-6">
    <div className="space-y-2 w-1/3">
      <div className="h-7 bg-border/60 dark:bg-border/30 rounded w-3/4"></div>
      <div className="h-3 bg-border/60 dark:bg-border/30 rounded w-1/2"></div>
    </div>
    <div className="flex flex-wrap gap-2">
      <div className="h-9 w-32 bg-border/60 dark:bg-border/30 rounded-lg"></div>
      <div className="h-9 w-36 bg-border/60 dark:bg-border/30 rounded-lg"></div>
      <div className="h-9 w-24 bg-border/60 dark:bg-border/30 rounded-lg"></div>
    </div>
  </div>
);

// Full Dashboard Loader (combines headers, cards, and charts)
export const SkeletonDashboard = () => (
  <div className="space-y-6 w-full">
    <SkeletonPageHeader />
    <SkeletonSummaryCards />
    <SkeletonCharts />
  </div>
);

// Approvals List Loader
export const SkeletonApprovals = () => (
  <div className="space-y-4 animate-pulse w-full">
    {Array.from({ length: 4 }).map((_, i) => (
      <div key={i} className="flex items-center justify-between p-4 border border-border bg-card/50 rounded-xl">
        <div className="space-y-2 w-1/3">
          <div className="h-4 bg-border/60 dark:bg-border/30 rounded w-3/4"></div>
          <div className="h-3 bg-border/60 dark:bg-border/30 rounded w-1/2"></div>
        </div>
        <div className="flex gap-2">
          <div className="h-9 w-20 bg-border/60 dark:bg-border/30 rounded-lg animate-none"></div>
          <div className="h-9 w-20 bg-border/60 dark:bg-border/30 rounded-lg animate-none"></div>
        </div>
      </div>
    ))}
  </div>
);
